'use strict';
// Administrative imports are distinct from live scoring. Never route these
// through a referee session or count their synthetic rounds as ability data.
const {createHash}=require('node:crypto');
const {activeAccount}=require('./event-staff-core.cjs');
const {createEngine}=require('./engine/index.cjs');
const {publicProjection}=require('./scoring-core.cjs');
const {assertLegacyScoringWritable}=require('./bucket-legacy-fence.cjs');
const digest=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex');
const fail=code=>{throw Error(code);};
const check=(ok,code)=>{if(!ok)fail(code);};
const str=(x,max=160)=>typeof x==='string'&&x.length>0&&x.length<=max;
const decision=m=>!m.isBye&&(m.completed||m.winnerId||m.loserId||m.completedAt||m.confirmedAt||Number(m.scoreA||0)!==0||Number(m.scoreB||0)!==0||(m.log||[]).length||(m.faultActions||[]).length||Number(m.refereeSeatScoreRevision||0)!==0||m.forceDetached||m.callPass||m.skippedAt||m.offlinePendingSync);
function validateRequest(d){
 check(d?.type==='bxh-historical-results-v1'&&/^BXH-[A-Z0-9]{4,16}$/.test(d.code)&&str(d.roomId)&&str(d.drawId)&&Number.isSafeInteger(d.drawRevision)&&d.drawRevision>0&&/^[0-9a-f]{64}$/.test(d.sourceHash)&&d.scoring==='4-2-spin-synthetic'&&d.settle===false,'historical-invalid-request');
 check(Array.isArray(d.operations)&&d.operations.length>=2&&d.operations.length<=256&&JSON.stringify(d).length<=180000,'historical-invalid-request');
 for(const o of d.operations)check(o&&str(o.matchId)&&str(o.playerAId)&&str(o.playerBId)&&o.playerAId!==o.playerBId&&[o.playerAId,o.playerBId].includes(o.winnerId)&&['verified-zero-zero','organizer-approved-unknown'].includes(o.scoreEvidence),'historical-invalid-operation');
}
function prepare({room,state,user,uid,plan,now}){
 check(activeAccount(user)&&user.role==='super_admin'&&str(uid),'permission-denied');
 validateRequest(plan);assertLegacyScoringWritable(room);
 check(room.eventAuthority==='official'&&room.createdByRole!=='partner_organizer'&&room.refereeSeatsV1?.version===1&&state.meta?.refereeSeatsV1?.version===1&&room.refereeSeatsV1.revision===state.meta.refereeSeatsV1.revision,'historical-unsupported-room');
 check(!room.eventCancelled&&!room.systemClosed&&!room.deletionStatus&&(!room.archiveStatus||room.archiveStatus==='ongoing')&&state.archiveStatus==='ongoing'&&state.startedAt&&state.settlementPhase==='idle'&&!state.ladderPointsAwarded&&!room.ladderPointsAwarded&&!state.championId&&!state.runnerUpId&&!state.thirdId&&!state.fourthId,'historical-room-not-open');
 // Version 1 imports the main single-elimination bracket only. A required
 // unplayed bronze match keeps the existing automatic settlement gate closed.
 check(state.meta.eventAuthority==='official'&&state.meta.formatType==='single'&&state.meta.battleMode==='individual'&&state.meta.playMode==='standard'&&state.meta.bronzeMatch===true,'historical-unsupported-format');
 check(state.cloudCode===plan.code&&state.id===plan.roomId&&state.bracketDraw?.id===plan.drawId&&state.bracketDraw?.revision===plan.drawRevision,'historical-draw-stale');
 check(Array.isArray(state.matches)&&state.matches.every(m=>m.bracket==='SE')&&state.matches.every(m=>!decision(m))&&!Object.keys(state.forcedCourtExits||{}).length,'historical-existing-play');
 check(!state.courtRetirementPlan||state.courtRetirementPlan.status==='completed','historical-active-retirement');
 check(Object.values(state.courtAssignments||{}).every(c=>!c.lockedBy&&!c.lockedAt),'historical-active-court');
 const all=state.matches.filter(m=>!m.isBye).sort((a,b)=>a.round-b.round||a.indexInRound-b.indexInRound),byId=new Map(plan.operations.map(o=>[o.matchId,o]));
 check(all.length===plan.operations.length&&byId.size===all.length&&all.every(m=>byId.has(m.id)),'historical-incomplete-plan');
 const next=JSON.parse(JSON.stringify(state)),engine=createEngine(next,{uid,name:String(user.realName||user.gameId||'管理員').slice(0,80)},now,'historical:'+digest(plan));
 for(const s of all){
  const m=next.matches.find(x=>x.id===s.id),o=byId.get(s.id);
  check(m.a?.playerId===o.playerAId&&m.b?.playerId===o.playerBId,'historical-participant-mismatch');
  const ev=engine.evaluateQuickDecision(m,o.winnerId);check(ev.ok,'historical-outcome-mismatch');
  engine.applyQuickDecisionFields(m,ev,'行政歷史補登');
  const win=ev.winnerId===o.playerAId?'A':'B',lose=win==='A'?'B':'A';
  m.scoreA=win==='A'?4:2;m.scoreB=win==='B'?4:2;
  m.log=[lose,lose,win,win,win,win].map((side,i)=>({v:1,eventId:m.id+':historical:'+i,seq:i+1,side,type:'spin',points:1,t:now,synthetic:true}));
  m.scoreBackfill={version:1,source:'admin-backfill-user-instructed-4-2',sourceHash:plan.sourceHash,scoreEvidence:o.scoreEvidence,actorUid:uid,at:now,originalScoreA:o.scoreEvidence==='verified-zero-zero'?0:null,originalScoreB:o.scoreEvidence==='verified-zero-zero'?0:null,originalResultMethod:'external-outcome',excludeFromRoundAbilityStatistics:true};
  m.resultMethod='administrative_backfill';m.hunterData={analyzable:false,reason:'administrative_backfill',roundCount:0,scoreA:null,scoreB:null};
  m.refereeSeatScoreRevision=Number(m.refereeSeatScoreRevision||0)+1;
  engine.rebuildPropagationForState(next);
 }
 const bronze=next.matches.find(m=>m.id===next.bronzeMatchId&&m.bracket==='BZ');
 check(next.championId&&next.runnerUpId&&bronze?.a?.playerId&&bronze?.b?.playerId&&!bronze.completed&&!next.thirdId&&!next.fourthId&&next.settlementPhase==='idle'&&!next.ladderPointsAwarded&&next.archiveStatus==='ongoing','historical-settlement-fence');
 const players=new Map(next.players.map(p=>[p.id,p.name]));
 return {state:next,summary:{count:all.length,syntheticEvents:all.length*6,champion:players.get(next.championId)||'',runnerUp:players.get(next.runnerUpId)||'',bronzePending:true,settled:false}};
}
function createHistoricalResultsHandler(db,{clock=Date.now}={}){return async request=>{
 const uid=request.auth?.uid,d=request.data||{},plan=d.plan;
 if(!uid)fail('unauthenticated');validateRequest(plan);check(['preview','apply'].includes(d.action),'historical-invalid-request');
 const ref=db.doc('tournaments/'+plan.code),pub=db.doc('publicTournaments/'+plan.code),receipt=ref.collection('historicalResultImports').doc(digest(plan));
 return db.runTransaction(async tx=>{
  const [r,p,u,release,prior]=await Promise.all([tx.get(ref),tx.get(pub),tx.get(db.doc('users/'+uid)),tx.get(db.doc('systemConfig/refereeSeatsV1')),tx.get(receipt)]);
  const user=u.data();check(activeAccount(user)&&user.role==='super_admin','permission-denied');
  check(r.exists&&p.exists,'not-found');check(release.data()?.enabled===true&&release.data()?.perCourtScoringVerified===true,'release-not-ready');
  const room=r.data(),mirror=p.data();assertLegacyScoringWritable(room);
  let state,previous;try{state=JSON.parse(room.data);previous=JSON.parse(mirror.bracketView);}catch{fail('corrupt-data');}
  if(prior.exists){
   check(prior.data().actorUid===uid&&state.id===plan.roomId&&state.bracketDraw?.id===plan.drawId&&plan.operations.every(o=>{const m=state.matches.find(x=>x.id===o.matchId);return m?.completed&&m.winnerId===o.winnerId&&m.scoreBackfill?.sourceHash===plan.sourceHash&&m.scoreA===(o.winnerId===o.playerAId?4:2)&&m.scoreB===(o.winnerId===o.playerBId?4:2);}), 'historical-already-imported');
   return {ok:true,alreadyApplied:true,...prior.data().summary,settled:state.ladderPointsAwarded===true||state.archiveStatus==='completed'};
  }
  const fingerprint=digest([uid,room.data,room.updatedAt,room.refereeSeatsV1,mirror.bracketView,plan]);
  const now=clock(),prepared=prepare({room,state,user,uid,plan,now});
  if(d.action==='preview')return {ok:true,previewToken:fingerprint,...prepared.summary};
  check(d.previewToken===fingerprint,'historical-preview-stale');
  const next=prepared.state;next.updatedAt=Math.max(now,Number(room.updatedAt||0)+1,Number(state.updatedAt||0)+1);
  const privateData=JSON.stringify(next),publicData=JSON.stringify(publicProjection(next,previous));
  check(Buffer.byteLength(privateData)<900000&&Buffer.byteLength(publicData)<900000,'historical-document-too-large');
  tx.update(ref,{data:privateData,updatedAt:next.updatedAt});tx.update(pub,{bracketView:publicData,updatedAt:next.updatedAt});
  tx.create(receipt,{actorUid:uid,at:now,drawId:plan.drawId,drawRevision:plan.drawRevision,sourceHash:plan.sourceHash,previewToken:fingerprint,plan,summary:prepared.summary});
  return {ok:true,...prepared.summary};
 });
};}
module.exports={prepare,createHistoricalResultsHandler};
