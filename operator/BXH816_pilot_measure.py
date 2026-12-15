#!/usr/bin/env python3
"""Read-only live diagnostic summary for the authorized S2 pilot; no PII or raw log payloads."""
import collections
import json
import math
import subprocess
import urllib.parse
import urllib.request

PROJECT='bxh-arena'; ROOM='BXH-49K6XB'; EPOCH='s2-pilot-20261129-49ffc21e-53dc-4ba0-aa95-a088971ec8d6'
BASE=f'https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/'


def get(path,token):
    req=urllib.request.Request(BASE+path,headers={'Authorization':'Bearer '+token})
    with urllib.request.urlopen(req,timeout=30) as response:return json.load(response)


def docs(path,token):
    result=[];next_page=None
    while True:
        q={'pageSize':100}
        if next_page:q['pageToken']=next_page
        value=get(path+'?'+urllib.parse.urlencode(q),token);result.extend(value.get('documents',[]));next_page=value.get('nextPageToken')
        if not next_page:return result
        if len(result)>5000:raise ValueError('Pilot document count limit')


def val(fields,key,kind,default=None):return fields.get(key,{}).get(kind,default)
def stats(values):
    v=sorted(values)
    return {'count':len(v),'p50Ms':v[math.ceil(len(v)*.50)-1],'p95Ms':v[math.ceil(len(v)*.95)-1],'maxMs':v[-1]} if v else {'count':0}


def diagnostic_summary(entries):
    records=[]
    for entry in entries:
        r=entry.get('jsonPayload')
        if not isinstance(r,dict):
            try:r=json.loads(entry.get('textPayload',''))
            except (ValueError,TypeError):continue
        if isinstance(r,dict) and r.get('component')=='referee-score' and r.get('room')==ROOM and r.get('storage')=='bucket':records.append(r)
    complete=[r for r in records if r.get('event')=='complete' and isinstance(r.get('elapsedMs'),(int,float))]
    failed=[r for r in records if r.get('event')=='failed']; actions=sorted({r.get('action','unknown') for r in complete})
    return {'completedHandlerCalls':len(complete),'failedHandlerCalls':len(failed),'transactionRetries':sum(r.get('event')=='retry' for r in records),'distinctCompletedOperations':len({r.get('operation') for r in complete}),'byAction':{a:stats([r['elapsedMs'] for r in complete if r.get('action')==a]) for a in actions},'byStation':{str(i):stats([r['elapsedMs'] for r in complete if r.get('station')==i]) for i in range(1,7)},'failureReasons':dict(collections.Counter(r.get('errorReason','unknown') for r in failed)),'measurement':'server handler elapsed, not device tap-to-confirm latency'}


def run():
    token=subprocess.check_output(['gcloud','auth','print-access-token','--quiet'],text=True).strip()
    room=get('tournaments/'+ROOM,token)['fields'];storage=val(room,'scoreStorage','mapValue',{}).get('fields',{})
    if val(storage,'schema','stringValue')!='bxh-court-buckets-v2' or val(storage,'epoch','stringValue')!=EPOCH or int(val(storage,'bucketCount','integerValue',0))!=6:raise ValueError('Unexpected pilot manifest')
    root='tournaments/'+ROOM; buckets=docs(root+'/matchBuckets',token);receipt=docs(root+'/bucketScoreOperations',token);audit=docs(root+'/bucketScoreAudit',token)
    if len(buckets)!=6:raise ValueError('Unexpected bucket count')
    rows=[];court_stats={}
    for d in buckets:
        f=d['fields'];name=val(f,'bucketId','stringValue');matches=json.loads(val(f,'matches','stringValue','[]'))
        if val(f,'epoch','stringValue')!=EPOCH or val(f,'schema','stringValue')!='bxh-court-buckets-v2':raise ValueError('Bucket identity drift')
        rows.extend(matches);court_stats[name]={'revision':int(val(f,'revision','integerValue',0)),'matches':len(matches),'scoreEvents':sum(len(x.get('log') or []) for x in matches)}
    public=json.loads(get('publicTournaments/'+ROOM,token)['fields']['bracketView']['stringValue']); pub={m['id']:m for m in public.get('matches',[])}
    mismatch=sum(1 for m in rows if m['id'] not in pub or any(m.get(k)!=pub[m['id']].get(k) for k in ('scoreA','scoreB','completed','status')))
    receipt_ids={d['name'].split('/')[-1] for d in receipt if val(d['fields'],'epoch','stringValue')==EPOCH};audit_ids={d['name'].split('/')[-1] for d in audit}
    filt='resource.type="cloud_run_revision" AND resource.labels.service_name="commitbucketrefereecommand" AND (jsonPayload.room="'+ROOM+'" OR textPayload:"'+ROOM+'")'
    raw=subprocess.check_output(['gcloud','logging','read',filt,'--project='+PROJECT,'--freshness=24h','--limit=5000','--format=json'],text=True)
    return {'room':ROOM,'schema':'bxh-court-buckets-v2','buckets':len(buckets),'courtStats':court_stats,'receipts':len(receipt_ids),'auditRecords':len(audit_ids),'receiptAuditIdsMatch':receipt_ids==audit_ids,'publicMismatchingMatches':mismatch,'diagnostics':diagnostic_summary(json.loads(raw)),'productionWrites':0}

if __name__=='__main__':
    try:print(json.dumps(run(),indent=2))
    except Exception:raise SystemExit('Pilot measurement stopped; no cloud changes. Check read access and log availability.') from None
