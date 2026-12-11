'use strict';

// Offline reconciliation of already-confirmed source snapshots only. A
// version vector is not an authorization receipt or a new write contract.
const {adaptReadback,adaptStartedReadback}=require('./source-adapter.cjs');
const copy=x=>structuredClone(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=reason=>({ok:false,reason});
function vector(input,adapted){
 const a=JSON.parse(input.privateDoc.data),b=JSON.parse(input.publicDoc.bracketView);
 const read=(key)=>{
  const left=input.privateDoc[key]??a[key]??0,right=input.publicDoc[key]??b[key]??0;
  if(!integer(left)||left!==right||[a[key],b[key]].some(x=>x!=null&&x!==left))throw Error('version-conflict');
  return left;
 };
 return {roster:adapted.snapshot.revision,qr:adapted.checkinRevision,formal:adapted.formalRevision??0,
  waitlist:read('onsiteWaitlistRuntimeRevision')};
}
function canonical(snapshot){
 return {...snapshot,rows: snapshot.rows.slice().sort((a,b)=>a.id.localeCompare(b.id)),eligible:snapshot.eligible.slice().sort((a,b)=>a.id.localeCompare(b.id))};
}
function createRosterRecovery({room,roomId}){
 if(!room||!roomId)throw Error('invalid-room');
 let current=null,started=null;
 function candidate(input){
  if(input?.room!==room||input.roomId!==roomId)return fail('room-conflict');
  const adapted=adaptReadback(input);
  if(!adapted.ok)return adapted;
  try{return {ok:true,version:adapted.snapshot.registrationVersion,vector:vector(input,adapted),snapshot:canonical(adapted.snapshot)};}
  catch{return fail('version-conflict');}
 }
 function compare(next){
  if(!current)return 'initial';
  if(current.version!==next.version)return 'version-migration-required';
  const keys=Object.keys(current.vector);
  if(keys.some(k=>next.vector[k]<current.vector[k]))return 'stale-vector';
  if(keys.every(k=>next.vector[k]===current.vector[k]))return same(current.snapshot,next.snapshot)?'duplicate':'same-version-conflict';
  return 'advanced';
 }
 return {
  read(input){
   if(started)return fail('already-started');
   if(input?.privateDoc?.tournamentPhase!=='waiting'||input?.publicDoc?.tournamentPhase!=='waiting')return fail('not-waiting');
   const next=candidate(input);if(!next.ok)return next;
   const decision=compare(next);
   if(!['initial','advanced','duplicate'].includes(decision))return fail(decision);
   if(decision!=='duplicate')current=next;
   return {ok:true,decision,view:copy(current)};
  },
  start(input,epoch){
   if(started||!current)return fail('start-unavailable');
   const next=candidate(input);if(!next.ok)return next;
   // The displayed roster must still represent the exact confirmed vector
   // and content at handoff; do not silently replace it during start.
   const decision=compare(next);if(decision!=='duplicate')return fail('review-required');
   const result=adaptStartedReadback(input,epoch);if(!result.ok)return result;
   started={...result.handoff,sourceVector:copy(next.vector)};
   return {ok:true,handoff:copy(started)};
  },
  view:()=>copy({current,started})
 };
}
module.exports={createRosterRecovery};
