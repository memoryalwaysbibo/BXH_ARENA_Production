'use strict';
// P0-08 candidate: legacy official online registration exchange. The existing
// roster writer supplies its authority and audited QR transition; no new ledger.
const {createHash}=require('node:crypto');
const digest=x=>createHash('sha256').update(x).digest('hex');
const fail=x=>{throw Error(x);};
const parse=x=>{try{return JSON.parse(x);}catch{fail('corrupt-state');}};
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const safeRevision=x=>Number.isSafeInteger(x)&&x>=0&&x<Number.MAX_SAFE_INTEGER;
const publicPlayers=s=>s.players.map(p=>({id:p.id,name:p.name,checkedIn:p.checkedIn===true}));
function createExchangeHandler(db,{authorized,qrTransition,clock=Date.now,timestamp=()=>clock(),auditTimestamp,enabled=async()=>false}){
 if(typeof authorized!=='function'||typeof qrTransition!=='function'||typeof auditTimestamp!=='function')throw Error('exchange-dependencies-required');
 return async req=>{
  const uid=req.auth?.uid,d=req.data||{};
  if(!uid)fail('unauthenticated');
  if(d.action!=='exchange'||!/^BXH-[A-Z0-9]{4,16}$/.test(d.code||'')||!/^[-A-Za-z0-9]{16,80}$/.test(d.operationId||'')||!validId(d.roomId)||!validId(d.fromRegistrationId)||!validId(d.toRegistrationId)||d.fromRegistrationId===d.toRegistrationId||typeof d.checkIn!=='boolean'||!safeRevision(d.expectedRosterRevision)||!safeRevision(d.expectedQrRevision)||Object.keys(d).some(k=>!['action','code','roomId','operationId','fromRegistrationId','toRegistrationId','checkIn','expectedRosterRevision','expectedQrRevision'].includes(k)))fail('invalid-request');
  const tr=db.doc('tournaments/'+d.code),pr=db.doc('publicTournaments/'+d.code),from=tr.collection('registrations').doc(d.fromRegistrationId),to=tr.collection('registrations').doc(d.toRegistrationId),key=digest(uid+':'+d.operationId),op=tr.collection('rosterPromotionOperations').doc(key);
  const hash=digest(JSON.stringify([d.code,d.roomId,d.fromRegistrationId,d.toRegistrationId,d.checkIn,d.expectedRosterRevision,d.expectedQrRevision,'exchange']));
  return db.runTransaction(async tx=>{
   const [ts,ps,fs,ns,us,os]=await Promise.all([tx.get(tr),tx.get(pr),tx.get(from),tx.get(to),tx.get(db.doc('users/'+uid)),tx.get(op)]);
   if(!ts.exists||!ps.exists||!fs.exists||!ns.exists)fail('not-found');
   const t=ts.data(),p=ps.data(),user=us.data(),a=fs.data(),b=ns.data(),s=parse(t.data),mirror=parse(p.bracketView);
   if(!authorized(user,uid,t))fail('permission-denied');
   if(s.id!==d.roomId)fail('room-changed');
   if(!await enabled(d.code,d.roomId,tx))fail('exchange-feature-unavailable');
   if([t,p].some(x=>x.eventAuthority!=='official'||x.registrationQueueVersion===2||x.registrationFlowVersion===3||x.onsiteWaitlistServerOwned||x.registrationSelection||x.createdByRole==='partner_organizer'||x.partnerOrganizationCode||x.partnerContractOrderCode||x.testMode||Object.hasOwn(x,'scoreStorage')||Object.hasOwn(x,'scoreBucketProjection')||x.systemClosed||x.eventCancelled||x.deletionStatus||x.tournamentPhase!=='waiting'||['completed','archived'].includes(x.archiveStatus))||t.refereeSeatsV1?.version!==1||s.meta?.battleMode==='team'||s.startedAt||['completed','archived'].includes(s.archiveStatus)||s.bracketSize||(s.matches||[]).length||s.rosterLocked||s.ladderPointsAwarded||s.meta?.eventCancelled||s.onsiteWaitlistServerOwned||s.entrySelection?.mode==='registration'||mirror.startedAt||mirror.bracketSize||(mirror.matches||[]).length||Object.values(s.courtAssignments||{}).some(c=>c.currentMatchId||c.nextMatchId||c.lockedAt||c.lockedBy))fail('exchange-route-not-supported');
   if(!Array.isArray(s.players)||!Array.isArray(s.waitlistPlayers)||!Array.isArray(mirror.players))fail('corrupt-state');
   const byRegistration=(rows,id)=>rows.filter(x=>x?.source==='online'&&x.registrationId===id);
   if(os.exists){if(os.data().hash!==hash)fail('operation-conflict');if(s.registrationRosterRevision!==os.data().result.registrationRosterRevision||a.status!=='waitlist'||b.status!=='confirmed'||byRegistration(s.waitlistPlayers,d.fromRegistrationId).length!==1||byRegistration(s.players,d.toRegistrationId).length!==1)fail('operation-outdated');return {...os.data().result,state:s,replayed:true};}
   if(a.status!=='confirmed'||b.status!=='waitlist')fail('registration-state-conflict');
   if(!safeRevision(s.registrationRosterRevision)||s.registrationRosterRevision!==d.expectedRosterRevision||Number(mirror.registrationRosterRevision||0)!==d.expectedRosterRevision)fail('registration-roster-stale');
   const qr=t.qrCheckinManaged===true;
   if(qr!== (p.qrCheckinManaged===true)||qr!== (s.qrCheckinManaged===true)||qr&&(!safeRevision(t.qrCheckinRevision)||t.qrCheckinRevision<1||t.qrCheckinRevision!==d.expectedQrRevision||p.qrCheckinRevision!==d.expectedQrRevision||s.qrCheckinRevision!==d.expectedQrRevision)||!qr&&d.expectedQrRevision!==0)fail('qr-checkin-stale');
   if(d.checkIn&&(!qr||s.meta?.checkinRequired!==true))fail('checkin-integration-required');
   const confirmed=t.confirmedCount,waiting=t.waitlistCount,capacity=t.capacity;
   if(!Number.isSafeInteger(confirmed)||confirmed<1||!Number.isSafeInteger(waiting)||waiting<1||!Number.isSafeInteger(capacity)||capacity<confirmed||p.confirmedCount!==confirmed||p.waitlistCount!==waiting||p.capacity!==capacity||p.registrationStatus!==t.registrationStatus||!['scheduled','open','full','closed'].includes(t.registrationStatus)||s.players.length!==confirmed||s.waitlistPlayers.length!==waiting||s.players.some(x=>x.source!=='online')||s.waitlistPlayers.some(x=>x.source!=='online'))fail('registration-state-conflict');
   if(new Set([...s.players,...s.waitlistPlayers].map(x=>x.id)).size!==confirmed+waiting||new Set([...s.players,...s.waitlistPlayers].map(x=>x.registrationId)).size!==confirmed+waiting)fail('duplicate-participant');
   const rows=(await tx.get(tr.collection('registrations'))).docs;
   const registrations=(list,status)=>list.filter(x=>x.data().status===status).map(x=>x.id).sort();
   for(const [list,status] of [[s.players,'confirmed'],[s.waitlistPlayers,'waitlist']])if(JSON.stringify(list.map(x=>x.registrationId).sort())!==JSON.stringify(registrations(rows,status)))fail('registration-state-conflict');
   const [out]=byRegistration(s.players,d.fromRegistrationId),[incoming]=byRegistration(s.waitlistPlayers,d.toRegistrationId);
   if(!out||!incoming||out.checkedIn===true||incoming.checkedIn===true||!Number.isSafeInteger(b.waitRank??incoming.waitRank)||(b.waitRank??incoming.waitRank)<1)fail('exchange-roster-conflict');
   const normalized=z=>z.map(x=>[x.id,x.checkedIn===true]).sort((x,y)=>String(x[0]).localeCompare(String(y[0])));
   if(JSON.stringify(normalized(s.players))!==JSON.stringify(normalized(mirror.players)))fail('registration-state-conflict');
   const now=Math.max(clock(),Number(t.updatedAt||0)+1,Number(s.updatedAt||0)+1),rank=b.waitRank??incoming.waitRank;
   const promoted={...incoming,status:'confirmed',checkedIn:false};delete promoted.waitRank;delete promoted.waitlistedAt;
   const demoted={...out,status:'waitlist',waitRank:rank,waitlistedAt:now};
   s.players=s.players.map(x=>x.id===out.id?promoted:x);s.waitlistPlayers=s.waitlistPlayers.map(x=>x.id===incoming.id?demoted:x);
   let attendance=null;
   if(qr){
    // Canonical receipts, not mutable roster flags, determine attendance history.
    const outReceipt=tr.collection('checkinReceipts').doc(digest(out.id)),inReceipt=tr.collection('checkinReceipts').doc(digest(promoted.id));
    const [or,ir,config]=await Promise.all([tx.get(outReceipt),tx.get(inReceipt),d.checkIn?tx.get(db.doc('systemConfig/qrCheckin')):null]);
    if(or.data()?.checkedIn===true||ir.data()?.checkedIn===true)fail('checkin-state-stale');
    if(ir.exists){const r=ir.data();Object.assign(promoted,{checkedIn:false,checkinFirstAt:r.firstAt??null,checkinAt:r.currentAt??null,checkinMethod:r.method??null});}
    if(d.checkIn){
     const operationId=digest('exchange:'+key),operationRef=tr.collection('checkinOperations').doc(digest(uid+':'+operationId));
     const operation=await tx.get(operationRef);
     if(operation.exists)fail('operation-conflict');
     const result=qrTransition({code:d.code,uid,user,room:t,state:s,registration:{...b,status:'confirmed'},receipt:ir.data(),config:config.data(),d:{action:'manual',playerId:promoted.id,operationId},now});
     if(!result.receipt||!result.audit||!result.operation)fail('checkin-integration-required');
     Object.assign(promoted,{checkedIn:result.receipt.checkedIn,checkinFirstAt:result.receipt.firstAt,checkinAt:result.receipt.currentAt,checkinMethod:result.receipt.method});
     attendance={inReceipt,operationRef,result};
    }
   }
   s.registrationRosterRevision++;s.updatedAt=now;mirror.players=publicPlayers(s);mirror.registrationRosterRevision=s.registrationRosterRevision;mirror.updatedAt=now;
   const fence={},publicFence={};
   if(qr){s.qrCheckinRevision++;mirror.qrCheckinRevision=s.qrCheckinRevision;fence.qrCheckinRevision=publicFence.qrCheckinRevision=s.qrCheckinRevision;}
   if(Number(t.courtLifecycleEpoch||0)>0){if(!safeRevision(t.courtLifecycleWriteSeq)||s.courtLifecycleEpoch!==t.courtLifecycleEpoch)fail('court-lifecycle-stale');fence.courtLifecycleWriteSeq=t.courtLifecycleWriteSeq+1;}
   const data=JSON.stringify(s),bracketView=JSON.stringify(mirror);if(Buffer.byteLength(data)>900000||Buffer.byteLength(bracketView)>900000)fail('roster-too-large');
   const result={ok:true,verified:true,confirmedCount:confirmed,waitlistCount:waiting,checkedInCount:s.players.filter(x=>x.checkedIn===true).length,pendingCheckinCount:s.players.filter(x=>x.checkedIn!==true).length,registrationRosterRevision:s.registrationRosterRevision,registrationChanges:[{registrationId:d.fromRegistrationId,status:'waitlist'},{registrationId:d.toRegistrationId,status:'confirmed'}]};
   const common={updatedAt:now,lastRegistrationMutationType:'exchange',lastRegistrationMutationUid:d.toRegistrationId,lastRegistrationMutationBy:uid};
   tx.update(from,{status:'waitlist',waitRank:rank,updatedAt:timestamp()});tx.update(to,{status:'confirmed',promotedBy:uid,promotedAt:timestamp(),updatedAt:timestamp()});
   tx.update(tr,{...common,...fence,data});tx.update(pr,{...common,...publicFence,bracketView});
   if(attendance){const {inReceipt,operationRef,result:r}=attendance;tx.set(inReceipt,r.receipt);tx.create(tr.collection('checkinAudit').doc('exchange-'+key),{...r.audit,actorName:user.realName||user.displayName||user.gameId||null,actorRole:user.role||null,previousCheckedIn:false,operationId:d.operationId,registrationRosterRevision:s.registrationRosterRevision,qrCheckinRevision:s.qrCheckinRevision,code:d.code,eventName:s.meta?.name||'',at:auditTimestamp(now)});tx.create(operationRef,r.operation);}
   tx.create(op,{actorUid:uid,hash,result,createdAt:now,action:'exchange',before:{from:'confirmed',to:'waitlist',checkedInCount:result.checkedInCount-(d.checkIn?1:0)},after:{from:'waitlist',to:'confirmed',checkedInCount:result.checkedInCount}});
   return {...result,state:s};
  });
 };
}
module.exports={createExchangeHandler};
