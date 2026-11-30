'use strict';
const {canReview}=require('./permissions.cjs');
const {summary}=require('./hold-core.cjs');
function createPublishHandler({db,clock=Date.now}){
 return async request=>{
  const uid=request.auth?.uid,d=request.data||{};
  if(typeof uid!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(uid))throw Error('auth-required');
  if(!request.app)throw Error('app-check-required');
  if(typeof d.code!=='string'||!/^BXH-[A-Z0-9]{4,16}$/.test(d.code))throw Error('invalid-code');
  const room=db.doc('tournaments/'+d.code),pub=db.doc('publicTournaments/'+d.code),ledger=room.collection('registrationV3State').doc('ledger');
  return db.runTransaction(async tx=>{
   const [rs,ps,ls,us]=await tx.getAll(room,pub,ledger,db.doc('users/'+uid));
   const r=rs.data(),p=ps.data(),l=ls.data(),now=clock();
   if(r?.registrationFlowVersion!==3||p?.registrationFlowVersion!==3||!ls.exists)throw Error('registration-v3-required');
   if(!canReview({room:r,user:us.data(),uid,now,allowDrawn:d.action==='setVisibility'}))throw Error('permission-denied');
   if(d.action==='updateSchedule'){
    // Existing published room only: reopen a closed registration window without
    // rewriting the ledger, holds, registrations, visibility or match runtime.
    if(!r.publishedAt||!p.publishedAt||r.registrationEnabled!==true||p.registrationEnabled!==true)throw Error('invalid-room-settings');
    if(p.systemClosed||p.eventCancelled||p.deletionStatus||p.tournamentPhase!=='waiting')throw Error('permission-denied');
    const {eventDate,startAt,checkin,registrationOpenAt,registrationCloseAt}=d;
    const time=value=>typeof value==='string'&&(value===''||/^([01]\d|2[0-3]):[0-5]\d$/.test(value));
    const eventDay=typeof eventDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(eventDate)?Date.parse(eventDate+'T00:00:00Z'):NaN;
    if(!Number.isFinite(eventDay)||new Date(eventDay).toISOString().slice(0,10)!==eventDate||!time(startAt)||!time(checkin)||
       ![registrationOpenAt,registrationCloseAt].every(v=>Number.isSafeInteger(v)&&v>0)||registrationOpenAt>=registrationCloseAt||registrationCloseAt<=now)throw Error('invalid-room-settings');
    const cancellationDeadline=registrationCloseAt+10800000;
    if(!Number.isSafeInteger(cancellationDeadline))throw Error('invalid-room-settings');
    const counts=summary(l);
    if(r.capacity!==l.capacity||p.capacity!==l.capacity)throw Error('registration-state-conflict');
    const registrationStatus=registrationOpenAt>now?'scheduled':counts.availableCount===0?'full':'open';
    const fields={eventDate,startAt,checkin,checkInAt:checkin,registrationOpenAt,registrationCloseAt,cancellationDeadline,registrationStatus,updatedAt:now};
    const project=raw=>{const s=JSON.parse(raw);if(!s?.meta||s.startedAt||s.bracketSize||s.matches?.length)throw Error('permission-denied');return JSON.stringify({...s,updatedAt:now,meta:{...s.meta,date:eventDate,startTime:startAt,checkin,registrationOpenAt,registrationCloseAt,cancellationDeadline,registrationStatus}});};
    tx.update(room,{...fields,data:project(r.data)});
    tx.update(pub,{...fields,bracketView:project(p.bracketView)});
    return {ok:true,code:d.code,...fields};
   }
   if(d.action==='setVisibility'){
    if(!r.publishedAt||!p.publishedAt||!r.registrationEnabled||!p.registrationEnabled||!['public','private'].includes(d.registrationVisibility))throw Error('invalid-room-settings');
    const visibility=d.registrationVisibility,fields={visibility,registrationVisibility:visibility,updatedAt:now};
    const project=raw=>{const s=JSON.parse(raw);return JSON.stringify({...s,updatedAt:now,meta:{...s.meta,...fields}});};
    tx.update(room,{...fields,registrationV3PublishVisibility:visibility,data:project(r.data)});
    tx.update(pub,{...fields,bracketView:project(p.bracketView)});
    return {ok:true,code:d.code,registrationVisibility:visibility};
   }
   if(r.publishedAt&&p.publishedAt&&r.registrationEnabled&&p.registrationEnabled)return {ok:true,code:d.code,replayed:true};
   const counts=summary(l);
   if(l.revision!==0||counts.occupiedCount!==0||r.capacity!==l.capacity||p.capacity!==l.capacity||r.registrationStatus!=='draft'||p.registrationStatus!=='draft')throw Error('registration-state-conflict');
   if(!r.name||!r.location||!/^\d{4}-\d{2}-\d{2}$/.test(r.eventDate||'')||
     (r.startAt!==''&&!/^\d{2}:\d{2}$/.test(r.startAt||''))||
     ![r.registrationOpenAt,r.registrationCloseAt,r.cancellationDeadline].every(Number.isSafeInteger)||
     r.registrationOpenAt>=r.registrationCloseAt||r.registrationCloseAt<=now)throw Error('invalid-room-settings');
   const starts=Date.parse(r.eventDate+'T'+(r.startAt||'00:00')+'+08:00');
   // The scheduled start is informational; the actual start/bracket lock
   // prevents late admissions. Preserve V1's editable cutoff schedule.
   if(!Number.isFinite(starts))throw Error('invalid-room-settings');
   const registrationStatus=r.registrationOpenAt<=now?'open':'scheduled';
   const visibility=r.registrationV3PublishVisibility??'public';
   if(!['public','private'].includes(visibility))throw Error('invalid-room-settings');
   const fields={visibility,registrationVisibility:visibility,registrationEnabled:true,publishedAt:now,registrationStatus,updatedAt:now};
   const project=(raw)=>{const s=JSON.parse(raw);return JSON.stringify({...s,updatedAt:now,meta:{...s.meta,...fields}});};
   tx.update(room,{...fields,data:project(r.data)});
   tx.update(pub,{...fields,bracketView:project(p.bracketView)});
   return {ok:true,code:d.code,registrationStatus};
  });
 };
}
module.exports={createPublishHandler};
