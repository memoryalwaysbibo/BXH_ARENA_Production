'use strict';

// Offline diagnostics for already-confirmed synthetic source documents.
// No database client, points computation, settlement command or authorization.
const {verify}=require('../../modules/scoring/four-court-archive.cjs');
const fail=reason=>({ok:false,reason});
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>typeof x==='string'&&x.length>0;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// Existing group-stages/settlement.cjs writes one event ledger per credited
// account plus the plan receipt atomically. Input must be a complete readback
// from the same confirmed source snapshot, not a client-selected subset.
function inspectGroup({code,roomId,room,publicDocument,plan,ledgers}={}){
 try{
  const s=JSON.parse(room.data),p=JSON.parse(publicDocument.bracketView),r=plan.settlement;
  if(!id(code)||!id(roomId)||s.id!==roomId||plan.parentRoomId!==roomId||room.scoreStorage||s.startedAt||s.matches?.length||plan.rehearsal===true)return fail('group-binding-conflict');
  if(room.eventAuthority!=='official'||room.ladderMode!=='ranked'||room.testMode||s.testMode)return fail('group-route-conflict');
  if(!r||!id(r.seasonId)||!integer(r.effectiveCount)||!integer(r.creditedCount)||r.creditedCount<2||r.creditedCount>r.effectiveCount)return fail('group-receipt-missing');
  if(room.ladderPointsAwarded!==true||s.ladderPointsAwarded!==true||p.ladderPointsAwarded!==true||
     [room,s,publicDocument,p].some(x=>x.archiveStatus!=='completed')||
     room.tournamentPhase!=='done'||publicDocument.tournamentPhase!=='done'||s.settlementPhase!=='completed'||
     room.ladderSeasonId!==r.seasonId||s.ladderSeasonId!==r.seasonId)return fail('group-receipt-conflict');
  if(!Array.isArray(ledgers)||!Array.isArray(s.ladderResults)||ledgers.length!==r.creditedCount||s.ladderResults.length!==r.creditedCount)return fail('ledger-count-conflict');
  const summary=rows=>rows.map(x=>[x.playerId,x.placement,x.pointsEarned]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
  if(!Array.isArray(room.ladderResults)||!same(summary(room.ladderResults),summary(s.ladderResults)))return fail('result-conflict');
  const results=new Map(s.ladderResults.map(x=>[x.playerId,x]));
  const seen=new Set();
  for(const {documentId,data:d} of ledgers){
   const result=results.get(d.playerUid);
   if(!id(d.playerUid)||seen.has(d.playerUid)||!result||documentId!==code+'_'+d.playerUid||d.type!=='event'||d.eventCode!==code||d.seasonId!==r.seasonId)return fail('ledger-identity-conflict');
   seen.add(d.playerUid);
   if(!integer(d.pointsEarned)||d.pointsEarned!==d.delta||d.pointsEarned!==result.pointsEarned||
      !integer(d.placement)||d.placement<1||d.placement!==result.placement||
      ![d.beforeSeasonPoints,d.afterSeasonPoints,d.beforeCareerPoints,d.afterCareerPoints].every(integer)||
      typeof d.countsTowardCareer!=='boolean'||d.afterSeasonPoints-d.beforeSeasonPoints!==d.delta||
      d.afterCareerPoints-d.beforeCareerPoints!==(d.countsTowardCareer?d.delta:0))return fail('ledger-value-conflict');
  }
  return {ok:true,kind:'group-ledger-readback',seasonId:r.seasonId,creditedCount:r.creditedCount,effectiveCount:r.effectiveCount};
 }catch{return fail('invalid-group-readback');}
}
function inspectBucket(input){
 try{
  const state=verify(input);
  return {ok:true,kind:'bucket-archive-readback',archiveStatus:state.archiveStatus,archivedAt:state.archivedAt,
    ladderPointsAwarded:state.ladderPointsAwarded===true,epoch:state.scoreStorage.epoch};
 }catch{return fail('bucket-archive-unconfirmed');}
}
module.exports={inspectGroup,inspectBucket};
