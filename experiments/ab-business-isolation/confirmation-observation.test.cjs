'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {inspectReview}=require('./confirmation-observation.cjs');
const {digest}=require('../../qr-checkin/backend/core.cjs');
function fixture(){
 const room='DEMO-R',roomId='room-r',state={id:roomId,cloudCode:room,meta:{checkinRequired:true},players:[{id:'p1',name:'same-name',checkedIn:true},{id:'p2',name:'same-name',checkedIn:false}],waitlistPlayers:[{id:'p3',name:'third',checkedIn:false}],registrationRosterRevision:1,qrCheckinRevision:1};
 const read=()=>{
  const tags={tournamentPhase:'waiting',qrCheckinRevision:state.qrCheckinRevision};
  const mirror={meta:{},players:state.players,registrationRosterRevision:state.registrationRosterRevision};
  return {source:{room,roomId,privateDoc:{...tags,data:JSON.stringify(state)},publicDoc:{...tags,bracketView:JSON.stringify(mirror)}},
   receipts:state.players.filter(p=>p.id!=='p3').map(p=>({documentId:digest(p.id),data:{playerId:p.id,checkedIn:p.checkedIn,code:room}}))};
 };
 return {state,read};
}
test('QR-only revision can change without roster content changing',()=>{
 const f=fixture(),a=f.read();f.state.qrCheckinRevision++;
 const result=inspectReview(a,f.read());assert.equal(result.classification,'version-only-change');assert.deepEqual(result.versionComponents,['qr']);
});
test('cancel attendance and promote waitlisted row with same participant name are distinct counts',()=>{
 const f=fixture(),a=f.read();f.state.players[0].checkedIn=false;f.state.players.push(f.state.waitlistPlayers.pop());f.state.registrationRosterRevision++;f.state.qrCheckinRevision++;
 const r=inspectReview(a,f.read());
 assert.equal(r.classification,'content-changed');assert.equal(r.changes.attendance,1);assert.equal(r.changes.status,1);assert.equal(r.eligibleAfter,0);
 assert.deepEqual(r.receiptCoverage,['matched','partial']);assert(!JSON.stringify(r).includes('same-name'));
});
test('unchanged versions with content difference are visible and older vectors are not accepted as current',()=>{
 const f=fixture(),a=f.read();f.state.players[0].checkedIn=false;
 assert.equal(inspectReview(a,f.read()).classification,'same-version-content-changed');
 f.state.qrCheckinRevision++;assert.equal(inspectReview(f.read(),a).classification,'version-regression');
});
test('inconsistent receipt or phase prevents a comparison, not a production start decision',()=>{
 const f=fixture(),a=f.read(),b=f.read();b.receipts[0].data.checkedIn=false;
 assert.equal(inspectReview(a,b).classification,'source-unavailable');const c=f.read();c.source.privateDoc.tournamentPhase='live';c.source.publicDoc.tournamentPhase='live';
 assert.equal(inspectReview(a,c).classification,'phase-changed');
});
test('a changed check-in policy is a content change even with identical participant rows',()=>{
 const f=fixture(),a=f.read();f.state.meta.checkinRequired=false;
 const r=inspectReview(a,f.read());assert.equal(r.classification,'same-version-content-changed');assert.equal(r.changes.eligibilityPolicy,1);assert.equal(r.eligibleAfter,2);
});
