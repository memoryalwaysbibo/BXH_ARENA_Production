'use strict';

// Offline-only comparison of two independently obtained coherent source
// snapshots. The result is a diagnostic summary, never a draw/start receipt.
const {adaptReadback}=require('./source-adapter.cjs');
const {inspectAttendance}=require('./attendance-readback.cjs');
const id=x=>typeof x==='string'&&x.length>0;
function snapshot(input){
 if(!input?.source||!id(input.source.room)||!id(input.source.roomId))return {ok:false,reason:'source-unavailable'};
 const r=adaptReadback(input.source);
 if(!r.ok)return r;
 const state=JSON.parse(input.source.privateDoc.data);
 const attendance=inspectAttendance({room:input.source.room,players:state.players,receipts:input.receipts});
 if(['divergent','unavailable'].includes(attendance.status))return {ok:false,reason:'attendance-'+attendance.status};
 const root=input.source.privateDoc,pub=input.source.publicDoc,mirror=JSON.parse(pub.bracketView);
 const key='onsiteWaitlistRuntimeRevision',waitlist=root[key]??state[key]??0,other=pub[key]??mirror[key]??0;
 if(!Number.isSafeInteger(waitlist)||waitlist<0||waitlist!==other||[state[key],mirror[key]].some(x=>x!=null&&x!==waitlist))return {ok:false,reason:'waitlist-version-conflict'};
 return {ok:true,phase:root.tournamentPhase===pub.tournamentPhase?root.tournamentPhase:null,
  versions:{registration:r.snapshot.registrationVersion,roster:r.snapshot.revision,qr:r.checkinRevision,formal:r.formalRevision??0,waitlist},
  rows:r.snapshot.rows.slice().sort((a,b)=>a.id.localeCompare(b.id)),eligible:r.snapshot.eligible.length,
  checkinRequired:r.snapshot.checkinRequired,coverage:attendance.status,missingReceipts:attendance.counts.withoutReceipt};
}
function inspectReview(before,after){
 try{
  if(before?.source?.room!==after?.source?.room||before?.source?.roomId!==after?.source?.roomId)return {classification:'room-changed'};
  const a=snapshot(before),b=snapshot(after);
  if(!a.ok||!b.ok)return {classification:'source-unavailable',reason:!a.ok?a.reason:b.reason};
  if(a.phase!=='waiting'||b.phase!=='waiting')return {classification:'phase-changed'};
  if(a.versions.registration!==b.versions.registration)return {classification:'registration-version-changed'};
  const diffs=Object.keys(a.versions).filter(k=>a.versions[k]!==b.versions[k]);
  if(diffs.some(k=>b.versions[k]<a.versions[k]))return {classification:'version-regression'};
  const x=new Map(a.rows.map(p=>[p.id,p])),y=new Map(b.rows.map(p=>[p.id,p]));
  const changes={added:0,removed:0,status:0,attendance:0,name:0,eligibilityPolicy:a.checkinRequired!==b.checkinRequired?1:0};
  for(const [key,row] of x){
   const next=y.get(key);if(!next){changes.removed++;continue;}
   if(row.status!==next.status)changes.status++;
   if(row.checkedIn!==next.checkedIn)changes.attendance++;
   if(row.name!==next.name)changes.name++;
  }
  for(const key of y.keys())if(!x.has(key))changes.added++;
  const changed=Object.values(changes).some(Boolean);
  return {classification:changed?(diffs.length?'content-changed':'same-version-content-changed'):diffs.length?'version-only-change':'unchanged',
   changes,versionComponents:diffs,eligibleBefore:a.eligible,eligibleAfter:b.eligible,receiptCoverage:[a.coverage,b.coverage],authority:'diagnostic-only'};
 }catch{return {classification:'source-unavailable',reason:'invalid-source'};}
}
module.exports={inspectReview};
