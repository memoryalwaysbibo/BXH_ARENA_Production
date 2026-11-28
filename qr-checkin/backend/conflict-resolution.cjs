'use strict';
// P0-04: apply a reviewed attendance-only conflict resolution atomically.
// Reuse the canonical QR transition, receipts, audits and operation collection.
const {transition,manager,digest,CheckinError}=require('./core.cjs');
const fail=code=>{throw new CheckinError(code);};
const validId=x=>typeof x==='string'&&x.length>0&&x.length<=200&&!x.includes('/');
const validRev=x=>Number.isSafeInteger(x)&&x>=0&&x<Number.MAX_SAFE_INTEGER;
function createAttendanceResolver(db,{now=Date.now,timestamp}={}){
 if(typeof timestamp!=='function')throw Error('timestamp-required');
 return async request=>{
  const uid=request.auth?.uid,d=request.data||{},code=String(d.code||'').trim().toUpperCase();
  if(!uid)fail('auth-required');
  if(d.action!=='resolveAttendance'||!/^BXH-[A-Z0-9]{4,16}$/.test(code)||!validId(d.roomId)||!/^[-A-Za-z0-9]{16,80}$/.test(d.operationId||'')||!validRev(d.expectedRosterRevision)||!validRev(d.expectedQrRevision)||!(d.expectedDrawId===null||validId(d.expectedDrawId))||!Array.isArray(d.changes)||!d.changes.length||d.changes.length>150||Object.keys(d).some(k=>!['action','code','roomId','operationId','expectedRosterRevision','expectedQrRevision','expectedDrawId','changes'].includes(k)))fail('invalid-operation');
  const choices=d.changes.map(x=>{if(!x||Object.keys(x).some(k=>!['playerId','expectedCheckedIn','checkedIn'].includes(k))||!validId(x.playerId)||typeof x.expectedCheckedIn!=='boolean'||typeof x.checkedIn!=='boolean'||x.expectedCheckedIn===x.checkedIn)fail('invalid-operation');return {playerId:x.playerId,expectedCheckedIn:x.expectedCheckedIn,checkedIn:x.checkedIn};});
  if(new Set(choices.map(x=>x.playerId)).size!==choices.length)fail('invalid-operation');
  choices.sort((a,b)=>a.playerId.localeCompare(b.playerId));
  const tr=db.doc('tournaments/'+code),pr=db.doc('publicTournaments/'+code),opKey=digest(uid+':'+d.operationId),op=tr.collection('checkinOperations').doc(opKey);
  const hash=digest(JSON.stringify([code,d.roomId,d.expectedRosterRevision,d.expectedQrRevision,d.expectedDrawId,choices])),at=now();
  return db.runTransaction(async tx=>{
   const [ts,ps,us,cs,os]=await Promise.all([tx.get(tr),tx.get(pr),tx.get(db.doc('users/'+uid)),tx.get(db.doc('systemConfig/qrCheckin')),tx.get(op)]);
   if(!ts.exists||!ps.exists)fail('room-missing');
   const room=ts.data(),pub=ps.data(),user=us.data(),config=cs.data();
   let state,mirror;try{state=JSON.parse(room.data);mirror=JSON.parse(pub.bracketView);}catch{fail('corrupt-state');}
   if(state.id!==d.roomId)fail('room-changed');
   if(!manager(user,uid,room,state))fail('permission-denied');
   // A new operation does not claim authority over V2/V3, onsite draws or
   // bucketed scoring. Each must integrate through its own existing writer.
   if(config?.conflictResolutionVerified!==true||config?.enabled!==true||config?.writerGuardsVerified!==true||!Array.isArray(config.roomCodes)||!config.roomCodes.includes(code))fail('feature-unavailable');
   if([room,pub].some(x=>x.eventAuthority!=='official'||x.registrationQueueVersion===2||x.registrationFlowVersion===3||x.onsiteWaitlistServerOwned||x.registrationSelection||x.createdByRole==='partner_organizer'||x.partnerOrganizationCode||x.partnerContractOrderCode||Object.hasOwn(x,'scoreStorage')||Object.hasOwn(x,'scoreBucketProjection')||x.testMode||x.systemClosed||x.eventCancelled||x.startedAt||x.deletionStatus||x.tournamentPhase!=='waiting'||['completed','archived'].includes(x.archiveStatus))||state.startedAt||mirror.startedAt||['completed','archived'].includes(state.archiveStatus)||state.ladderPointsAwarded||state.meta?.eventCancelled||state.meta?.battleMode==='team'||state.meta?.checkinRequired!==true||state.meta?.checkinClosedEarly||state.onsiteWaitlistServerOwned||state.entrySelection?.mode==='registration'||(state.matches||[]).some(m=>!m.isBye&&(m.completed||m.startedAt||m.scoreA||m.scoreB||m.log?.length||m.confirmedAt)))fail('resolution-route-not-supported');
   if(os.exists){const old=os.data();if(old.action!=='resolveAttendance'||old.hash!==hash||old.actorUid!==uid)fail('operation-conflict');if(state.qrCheckinRevision!==old.result.qrCheckinRevision||state.registrationRosterRevision!==old.result.registrationRosterRevision)fail('operation-outdated');return {...old.result,replayed:true};}
   if((state.bracketDraw?.id??null)!==d.expectedDrawId)fail('bracket-version-conflict');
   if(!validRev(state.registrationRosterRevision)||state.registrationRosterRevision!==d.expectedRosterRevision||mirror.registrationRosterRevision!==d.expectedRosterRevision)fail('registration-roster-stale');
   if(room.qrCheckinManaged!==true||pub.qrCheckinManaged!==true||state.qrCheckinManaged!==true||room.qrCheckinRevision!==d.expectedQrRevision||pub.qrCheckinRevision!==d.expectedQrRevision||state.qrCheckinRevision!==d.expectedQrRevision||d.expectedQrRevision<1)fail('checkin-state-stale');
   if(!Array.isArray(state.players)||!Array.isArray(mirror.players)||new Set(state.players.map(p=>p.id)).size!==state.players.length)fail('corrupt-state');
   const view=rows=>JSON.stringify(rows.map(p=>[p.id,p.checkedIn===true]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
   const pairing=x=>JSON.stringify((x.matches||[]).map(m=>[m.id,m.a?.playerId??null,m.b?.playerId??null,m.station??null,m.scoreA??0,m.scoreB??0,!!m.completed,m.winnerId??null]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
   if(view(state.players)!==view(mirror.players)||pairing(state)!==pairing(mirror))fail('public-mirror-stale');
   const players=new Map(state.players.map(p=>[p.id,p]));
   const refs=choices.map(c=>({receipt:tr.collection('checkinReceipts').doc(digest(c.playerId)),operationId:digest('resolve:'+opKey+':'+c.playerId)}));
   refs.forEach(r=>r.operation=tr.collection('checkinOperations').doc(digest(uid+':'+r.operationId)));
   const rows=await Promise.all(refs.map(async r=>({receipt:await tx.get(r.receipt),operation:await tx.get(r.operation)})));
   const outputs=[];
   for(let i=0;i<choices.length;i++){
    const choice=choices[i],player=players.get(choice.playerId),stored=rows[i].receipt.data();
    if(!player||(player.checkedIn===true)!==choice.expectedCheckedIn||stored&&stored.checkedIn!==choice.expectedCheckedIn||rows[i].operation.exists)fail('checkin-state-stale');
    const q=transition({code,uid,user,room,state,receipt:stored,config,d:{action:choice.checkedIn?'manual':'revoke',playerId:choice.playerId,operationId:refs[i].operationId},now:at});
    if(!q.receipt||!q.audit||!q.operation)fail('checkin-state-stale');
    Object.assign(player,{checkedIn:q.receipt.checkedIn,checkinFirstAt:q.receipt.firstAt,checkinAt:q.receipt.currentAt,checkinMethod:q.receipt.method});outputs.push(q);
   }
   state.registrationRosterRevision++;state.qrCheckinRevision++;state.updatedAt=Math.max(at,Number(state.updatedAt||0)+1);
   mirror.players=state.players.map(p=>({id:p.id,name:p.name,checkedIn:p.checkedIn===true}));mirror.registrationRosterRevision=state.registrationRosterRevision;mirror.qrCheckinRevision=state.qrCheckinRevision;mirror.updatedAt=state.updatedAt;
   const data=JSON.stringify(state),bracketView=JSON.stringify(mirror);if(Buffer.byteLength(data)>900000||Buffer.byteLength(bracketView)>900000)fail('roster-too-large');
   const result={ok:true,changed:choices.length,registrationRosterRevision:state.registrationRosterRevision,qrCheckinRevision:state.qrCheckinRevision,checkedInCount:state.players.filter(p=>p.checkedIn===true).length,pendingCheckinCount:state.players.filter(p=>p.checkedIn!==true).length};
   const actorName=user.realName||user.displayName||user.gameId||null,actorRole=user.role||null;
   for(let i=0;i<outputs.length;i++){
    const q=outputs[i],r=refs[i],choice=choices[i];tx.set(r.receipt,q.receipt);tx.create(r.operation,q.operation);
    tx.create(tr.collection('checkinAudit').doc('resolve-'+digest(opKey+':'+choice.playerId)),{...q.audit,actorName,actorRole,previousCheckedIn:choice.expectedCheckedIn,operationId:d.operationId,registrationRosterRevision:state.registrationRosterRevision,qrCheckinRevision:state.qrCheckinRevision,code,eventName:state.meta?.name||'',at:timestamp(at)});
   }
   const fields={qrCheckinRevision:state.qrCheckinRevision,updatedAt:state.updatedAt};tx.update(tr,{...fields,data});tx.update(pr,{...fields,bracketView});
   tx.create(op,{actorUid:uid,actorName,actorRole,action:'resolveAttendance',hash,result,changes:choices,at:timestamp(at)});return result;
  });
 };
}
module.exports={createAttendanceResolver};
