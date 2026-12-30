'use strict';

// Offline comparison of synthetic current roster and a separately obtained,
// complete same-source receipt set. Never retrieves receipts or writes state.
// Missing receipts (including legacy check-ins) are not invented or treated
// as a revocation. The output is diagnostic, not a draw pool or authorization.
const {digest}=require('../../qr-checkin/backend/core.cjs');
const id=x=>typeof x==='string'&&x.length>0;
function inspectAttendance({room,players,receipts}={}){
 const counts={participants:0,matched:0,divergent:0,withoutReceipt:0,legacyCheckedIn:0,removedReceipt:0};
 const report=(status,reason)=>({status,...(reason?{reason}:{}),counts:{...counts}});
 if(!id(room)||!Array.isArray(players)||!Array.isArray(receipts))return report('unavailable','incomplete-source');
 const byId=new Map();
 for(const p of players){
  if(!id(p?.id)||byId.has(p.id)||typeof p.checkedIn!=='boolean')return report('unavailable','invalid-roster');
  byId.set(p.id,p.checkedIn);counts.participants++;
 }
 const seen=new Set();
 for(const entry of receipts){
  const r=entry?.data;
  if(!id(r?.playerId)||seen.has(r.playerId)||typeof r.checkedIn!=='boolean'||
      r.code!==room||entry.documentId!==digest(r.playerId))return report('unavailable','invalid-receipt');
  seen.add(r.playerId);
  if(!byId.has(r.playerId)){counts.removedReceipt++;continue;}
  if(byId.get(r.playerId)===r.checkedIn)counts.matched++;
  else counts.divergent++;
 }
 for(const [player,checkedIn] of byId)if(!seen.has(player)){
  counts.withoutReceipt++;if(checkedIn)counts.legacyCheckedIn++;
 }
 if(counts.divergent)return report('divergent','attendance-mismatch');
 if(counts.withoutReceipt)return report('partial','receipt-coverage-incomplete');
 return report('matched');
}
// A minimal read-only view for the lab, not a new authoritative roster.
// A partial match does not produce a complete draw pool. Mismatches cannot
// be consumed as a usable view; existing source remains unchanged.
function attendanceProjection(input){
 const diagnostic=inspectAttendance(input);
 if(!['matched','partial'].includes(diagnostic.status))return {diagnostic,rows:null};
 const receipts=new Map(input.receipts.map(e=>[e.data.playerId,e.data]));
 return {diagnostic,rows:input.players.map(p=>({
  id:p.id,checkedIn:receipts.has(p.id)?receipts.get(p.id).checkedIn:null,
  coverage:receipts.has(p.id)?'receipt':'unconfirmed'
 }))};
}
module.exports={inspectAttendance,attendanceProjection};
