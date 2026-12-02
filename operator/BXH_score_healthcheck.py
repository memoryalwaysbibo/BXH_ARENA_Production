#!/usr/bin/env python3
"""Read-only BXH scoring health check by room; output aggregate metrics only."""
import argparse
import collections
import datetime as dt
import json
import math
import re
import subprocess
import urllib.error
import urllib.parse
import urllib.request

PROJECT='bxh-arena'
BASE=f'https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/'
ROOM_PATTERN=re.compile(r'BXH-[A-Z0-9]{4,16}')
LIMIT=5000
TZ=dt.timezone(dt.timedelta(hours=8))


def get(path,token,missing=False):
    request=urllib.request.Request(BASE+path,headers={'Authorization':'Bearer '+token})
    try:
        with urllib.request.urlopen(request,timeout=30) as response:return json.load(response)
    except urllib.error.HTTPError as e:
        if missing and e.code==404:return None
        raise


def docs(path,token):
    result=[];page=None
    while True:
        query={'pageSize':100}
        if page:query['pageToken']=page
        data=get(path+'?'+urllib.parse.urlencode(query),token);result.extend(data.get('documents',[]));page=data.get('nextPageToken')
        if len(result)>LIMIT:raise ValueError('document-limit-exceeded')
        if not page:return result


def val(fields,key,kind,default=None):return fields.get(key,{}).get(kind,default)
def stats(values):
    v=sorted(x for x in values if isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x) and x>=0)
    return {'count':len(v),'p50Ms':v[math.ceil(len(v)*.50)-1],'p95Ms':v[math.ceil(len(v)*.95)-1],'maxMs':v[-1]} if v else {'count':0}


def time_window(date,hours,now=None):
    now=now or dt.datetime.now(dt.timezone.utc)
    if date:
        start=dt.datetime.combine(dt.date.fromisoformat(date),dt.time.min,TZ);end=start+dt.timedelta(days=1)
    else:start=now-dt.timedelta(hours=hours);end=now
    return start.astimezone(dt.timezone.utc),end.astimezone(dt.timezone.utc)


def diagnostics(entries,room):
    rows=[]
    for entry in entries:
        p=entry.get('jsonPayload')
        if not isinstance(p,dict):
            try:p=json.loads(entry.get('textPayload',''))
            except (ValueError,TypeError):continue
        if isinstance(p,dict) and p.get('component')=='referee-score' and p.get('room')==room:rows.append(p)
    completed=[p for p in rows if p.get('event')=='complete'];failed=[p for p in rows if p.get('event')=='failed'];actions=sorted({str(p.get('action','unknown')) for p in completed});stations=sorted({p['station'] for p in completed if isinstance(p.get('station'),int)})
    phases=collections.defaultdict(list)
    for p in rows:
        if p.get('event') in ('phase','attempt','retry') and isinstance(p.get('previousPhase'),str):phases[p['previousPhase']].append(p.get('previousPhaseMs'))
    return {'status':'available' if rows else 'no-records-in-window','logRecords':len(rows),'completedHandlerCalls':len(completed),'failedHandlerCalls':len(failed),'transactionRetries':sum(p.get('event')=='retry' for p in rows),'distinctCompletedOperations':len({p['operation'] for p in completed if isinstance(p.get('operation'),str)}),'byAction':{a:stats([p.get('elapsedMs') for p in completed if p.get('action')==a]) for a in actions},'byStation':{str(i):stats([p.get('elapsedMs') for p in completed if p.get('station')==i]) for i in stations},'phaseIntervals':{k:stats(v) for k,v in sorted(phases.items())},'failureReasons':dict(collections.Counter(str(p.get('errorReason','unclassified')) for p in failed)),'measurement':'server handler elapsed, not device tap-to-confirm latency','possiblyTruncated':len(entries)>=LIMIT}


def ledger(records,start,end,epoch=None):
    lo,hi=int(start.timestamp()*1000),int(end.timestamp()*1000);ids=set();unknown=0
    for d in records:
        f=d.get('fields',{})
        if epoch is not None and val(f,'epoch','stringValue')!=epoch:continue
        try:at=int(val(f,'at','integerValue'))
        except (ValueError,TypeError):unknown+=1;continue
        if lo<=at<hi:ids.add(d['name'].rsplit('/',1)[-1])
    return ids,unknown


def snapshot(room,token,start,end):
    root='tournaments/'+room;doc=get(root,token,missing=True)
    if doc is None:return {'status':'room-not-found','note':'historical logs may still be available'}
    fields=doc.get('fields',{});state=json.loads(val(fields,'data','stringValue','{}'));storage=val(fields,'scoreStorage','mapValue',{}).get('fields',{});schema=val(storage,'schema','stringValue');epoch=val(storage,'epoch','stringValue');expected=int(val(storage,'bucketCount','integerValue',0));rows=[];bucket_stats={}
    if schema:
        if schema not in ('bxh-match-buckets-v1','bxh-court-buckets-v2') or not epoch or expected<1:raise ValueError('unknown-storage-manifest')
        for d in docs(root+'/matchBuckets',token):
            f=d['fields'];name=val(f,'bucketId','stringValue')
            if val(f,'epoch','stringValue')!=epoch or val(f,'schema','stringValue')!=schema:raise ValueError('bucket-identity-drift')
            matches=json.loads(val(f,'matches','stringValue','[]'));rows.extend(matches);bucket_stats[name]={'revision':int(val(f,'revision','integerValue',0)),'matches':len(matches),'scoreEvents':sum(len(x.get('log') or []) for x in matches)}
        if len(bucket_stats)!=expected:raise ValueError('bucket-count-mismatch')
        # Include unassigned matches from root; assigned scores are authoritative in buckets.
        indexed={m['id']:m for m in rows};rows=[indexed.get(m['id'],m) for m in state.get('matches',[])]
        prefix='bucketScore'
    else:rows=state.get('matches',[]);prefix='refereeScore';schema='legacy-unpartitioned'
    public=get('publicTournaments/'+room,token,missing=True);mismatch=None
    if public is not None:
        view=json.loads(val(public.get('fields',{}),'bracketView','stringValue','{}'));pub={m['id']:m for m in view.get('matches',[])}
        private={m['id']:m for m in rows};mismatch=len(set(private)^set(pub))+sum(any(m.get(k)!=pub[i].get(k) for k in ('scoreA','scoreB','completed','status')) for i,m in private.items() if i in pub)
    receipt,ru=ledger(docs(root+'/'+prefix+'Operations',token),start,end,epoch if storage else None);audit,au=ledger(docs(root+'/'+prefix+'Audit',token),start,end)
    return {'status':'available','schema':schema,'courts':state.get('meta',{}).get('stations'),'buckets':expected if storage else None,'bucketStats':bucket_stats,'matches':len(rows),'receiptsInWindow':len(receipt),'auditRecordsInWindow':len(audit),'receiptAuditIdsMatch':receipt==audit if receipt or audit else None,'unclassifiedLedgerTimestamps':ru+au,'publicMismatchingMatches':mismatch,'snapshotNote':'current state, not a historical snapshot; transient publication lag is possible during active scoring'}


def run(room,start,end):
    token=subprocess.check_output(['gcloud','auth','print-access-token','--quiet'],text=True).strip()
    iso=lambda t:t.isoformat().replace('+00:00','Z')
    filt=f'resource.type="cloud_run_revision" AND (resource.labels.service_name="commitbucketrefereecommand" OR resource.labels.service_name="commitrefereecommand") AND (jsonPayload.room="{room}" OR textPayload:"{room}") AND timestamp>="{iso(start)}" AND timestamp<"{iso(end)}"'
    raw=subprocess.check_output(['gcloud','logging','read',filt,'--project='+PROJECT,'--limit='+str(LIMIT),'--format=json'],text=True)
    report={'room':room,'windowTaiwan':{'start':start.astimezone(TZ).isoformat(),'endExclusive':end.astimezone(TZ).isoformat()},'diagnostics':diagnostics(json.loads(raw),room),'productionWrites':0}
    try:report['state']=snapshot(room,token,start,end)
    except (ValueError,KeyError,urllib.error.HTTPError):report['state']={'status':'unavailable','note':'room or ledger could not be fully verified; no consistency conclusion'}
    return report


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('room');g=p.add_mutually_exclusive_group();g.add_argument('--hours',type=int,default=24);g.add_argument('--date',help='Taiwan date YYYY-MM-DD');a=p.parse_args();room=a.room.strip().upper()
    if not ROOM_PATTERN.fullmatch(room) or not 1<=a.hours<=168:p.error('Invalid room or hours (1–168)')
    try:print(json.dumps(run(room,*time_window(a.date,a.hours)),indent=2))
    except Exception:raise SystemExit('Health check stopped; verify GCP read access, room and time window. No production changes.') from None
