'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {inspectStart}=require('./start-observation.cjs');
const {advance}=require('../../qr-checkin/backend/qr-checkin-fence.cjs');
const {publicProjection}=require('../../referee-seats/functions/scoring-core.cjs');
function fixture(version=2){
 const room='DEMO-START',roomId='demo-id',state={id:roomId,cloudCode:room,meta:{checkinRequired:true,formatType:'single',stations:1},registrationRosterRevision:1,qrCheckinManaged:true,qrCheckinRevision:2,players:[{id:'a',name:'同名',checkedIn:true},{id:'b',name:'同名',checkedIn:true}],bracketSize:2,drawnAt:10,bracketDraw:{id:'draw'},matches:[{id:'m',bracket:'SE',round:0,indexInRound:0,a:{playerId:'a'},b:{playerId:'b'}}]};
 const tags=version===2?{registrationQueueVersion:2}:version===3?{registrationFlowVersion:3,registrationFormalRevision:1}:{};
 const read=()=>{
  const base={...tags,qrCheckinManaged:true,qrCheckinRevision:state.qrCheckinRevision,tournamentPhase:state.startedAt?'live':'waiting'};
  const mirror=publicProjection(state,{meta:{...state.meta},players:state.players,drawnAt:state.drawnAt,startedAt:state.startedAt,bracketSize:state.bracketSize,registrationRosterRevision:state.registrationRosterRevision});
  return {room,roomId,epoch:'demo',...(version===3?{formalRevision:1}:{}),privateDoc:{...base,data:JSON.stringify(state)},publicDoc:{...base,bracketView:JSON.stringify(mirror)}};
 };
 const before=read();
 advance(before.privateDoc,state);state.startedAt=20;
 const receipt={ok:true,drawId:'draw',startedAt:20};
 return {before,state,read,receipt,route:version===2?'v2':'legacy'};
}
test('diagnostic observes actual QR fence increment and matching existing receipt shape, not authority',()=>{
 const f=fixture(),input={before:f.before,after:f.read(),receipt:f.receipt,route:f.route},copy=structuredClone(input);
 assert.deepEqual(inspectStart(input),{classification:'consistent-with-qr-fence',changes:{waitlist:0,roster:0,qr:1,formal:0},receiptObserved:true,versionBinding:'unavailable',authority:'diagnostic-only'});
 assert.deepEqual(input,copy);
});
test('ordinary boolean write acknowledgement is not bound to a version vector',()=>{
 for(const version of [1,3]){
  const f=fixture(version),r=inspectStart({before:f.before,after:f.read(),receipt:true,route:f.route});
  assert.equal(r.classification,'consistent-with-qr-fence');assert.equal(r.receiptObserved,false);assert.equal(r.versionBinding,'unavailable');
 }
});
test('changed attendance is not treated as a fence-only increment',()=>{
 const f=fixture();f.state.players[1].checkedIn=false;
 assert.equal(inspectStart({before:f.before,after:f.read(),receipt:f.receipt,route:f.route}).classification,'roster-content-changed');
});
test('missing receipt or mismatch never appears as a confirmed V2 observation',()=>{
 const f=fixture();
 for(const receipt of [null,{...f.receipt,startedAt:21}])assert.equal(inspectStart({before:f.before,after:f.read(),receipt,route:f.route}).classification,'receipt-unconfirmed');
});
test('unexplained increments and waitlist revisions remain separate from QR-only observations',()=>{
 const f=fixture();f.state.qrCheckinRevision+=2;
 assert.equal(inspectStart({before:f.before,after:f.read(),receipt:f.receipt,route:f.route}).classification,'unexplained-version-change');
 const g=fixture(),after=g.read();after.privateDoc.onsiteWaitlistRuntimeRevision=1;after.publicDoc.onsiteWaitlistRuntimeRevision=1;
 assert.equal(inspectStart({before:g.before,after,receipt:g.receipt,route:g.route}).classification,'roster-version-changed');
});
