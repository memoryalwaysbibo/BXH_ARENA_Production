'use strict';
const {createHash}=require('node:crypto'),C=require('./core.cjs'),S=require('./scoring-core.cjs'),D=require('./dispatch-core.cjs');
const {assertLegacyScoringWritable}=require('./bucket-legacy-fence.cjs');
const {createScoreDiagnostics}=require('./score-diagnostics.cjs');
function createScoringHandler(db,{clock=Date.now}={}){return async request=>{
 const uid=request.auth?.uid,d=request.data||{},code=String(d.code||'').trim().toUpperCase();
 if(!uid)throw Error('unauthenticated');
 if(!/^BXH-[A-Z0-9]{4,16}$/.test(code)||!/^[-a-zA-Z0-9]{16,80}$/.test(d.operationId||'')||JSON.stringify(d).length>10000)throw Error('invalid-request');
 const ref=db.doc('tournaments/'+code),pub=db.doc('publicTournaments/'+code);
 const hash=createHash('sha256').update(JSON.stringify(d)).digest('hex'),opKey=createHash('sha256').update(uid+':'+d.operationId).digest('hex'),receiptRef=ref.collection('refereeScoreOperations').doc(opKey);
 const diagnostic=createScoreDiagnostics({...request,data:{...d,code}});
 try{
 const committed=await db.runTransaction(async tx=>{
  diagnostic.beginAttempt();
  const now=clock();
  // Fetch the same five mandatory snapshots together when supported by the
  // transaction SDK; all authorization, receipt and mirror checks remain.
  const refs=[ref,pub,db.doc('users/'+uid),db.doc('systemConfig/refereeSeatsV1'),receiptRef];
  const [roomSnap,pubSnap,userSnap,releaseSnap,receipt]=typeof tx.getAll==='function'
   ?await tx.getAll(...refs):await Promise.all(refs.map(r=>tx.get(r)));
  diagnostic.phase('authorization');
  if(!roomSnap.exists||!pubSnap.exists)throw Error('not-found');
  if(releaseSnap.data()?.enabled!==true||releaseSnap.data()?.perCourtScoringVerified!==true)throw Error('release-not-ready');
  const room=roomSnap.data(),user=userSnap.data();
  assertLegacyScoringWritable(room);
  const authority={now,communitySeatsEnabled:releaseSnap.data()?.communitySeatsEnabled===true,partnerEnabled:releaseSnap.data()?.partnerSeatsEnabled===true};
  if(C.partnerRoom(room)){
   if(!authority.partnerEnabled)throw Error('partner-release-not-ready');
   diagnostic.phase('read-parent');
   const parent=await tx.get(db.doc('users/'+room.createdBy));
   diagnostic.phase('authorization');
   authority.parentUser=parent.data();
  }
  let state,previous;
  try{state=JSON.parse(room.data);previous=JSON.parse(pubSnap.data().bracketView);}catch{throw Error('corrupt-data');}
  const dispatch=D.ACTIONS.has(d.action),authorizationStation=dispatch?D.authorizationStation(d):Number(d.station);
  if(!(dispatch&&d.action==='resize'?C.manager(room,user,uid,authority):S.allowed(room,user,uid,authorizationStation,authority)))throw Error('station-not-assigned');
  // Deduplicate before score-version validation; retries return current authoritative state.
  if(receipt.exists){if(receipt.data().hash!==hash)throw Error('operation-conflict');diagnostic.phase('commit-replay');return {...receipt.data().result,state};}
  diagnostic.phase('transition');
  const previousStations=state.meta.stations;
  const result=(dispatch?D:S).transition({room,state,user,uid,d,now,authority});
  state.updatedAt=Math.max(now,Number(room.updatedAt||0)+1,Number(state.updatedAt||0)+1);
  const seats=C.reconcileSeatCount(room.refereeSeatsV1,state.meta.stations,now,previousStations);
  const projection=C.project(seats.model,room.createdBy,state.meta.stations);
  state.meta={...state.meta,refereeSeatsV1:seats.model,...projection,assignedStaffUids:room.assignedStaffUids||[]};
  const response={ok:true,matchId:result.matchId,scoreRevision:result.scoreRevision};
  const changed=state.matches.find(m=>m.id===result.matchId);
  diagnostic.phase('queue-writes');
  const lifecycle=dispatch?{courtLifecycleWriteSeq:Number(room.courtLifecycleWriteSeq||0)+1}:{};
  tx.update(ref,{...lifecycle,...projection,...(seats.changed?{refereeSeatsV1:seats.model}:{}),data:JSON.stringify(state),updatedAt:state.updatedAt});
  tx.update(pub,{bracketView:JSON.stringify(S.publicProjection(state,previous)),updatedAt:state.updatedAt});
  tx.create(receiptRef,{uid,hash,at:now,result:response});
  tx.create(ref.collection('refereeScoreAudit').doc(opKey),{uid,at:now,action:d.action,station:result.station,matchId:result.matchId,scoreRevision:result.scoreRevision,scoreA:changed?.scoreA??null,scoreB:changed?.scoreB??null});
  if(room.eventAuthority==='official'&&['confirm','quick'].includes(d.action))tx.set(db.doc('staffActivityLogs/'+uid+'/matches/'+code+'_'+result.matchId),{uid,tournamentCode:code,tournamentName:state.meta.name||'',matchId:result.matchId,station:result.station,confirmedAt:now,resultMethod:d.action==='quick'?'quick_decision':'score',eventAuthority:'official'},{merge:true});
  diagnostic.phase('commit');
  return {...response,state};
 });
 diagnostic.complete();
 return committed;
 }catch(error){diagnostic.failed(error);throw error;}finally{diagnostic.close();}
};}
module.exports={createScoringHandler};
