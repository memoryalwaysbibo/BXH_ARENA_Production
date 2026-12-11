'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {inspectAttendance,attendanceProjection}=require('./attendance-readback.cjs');
const {digest,preserveCheckins}=require('../../qr-checkin/backend/core.cjs');
const room='DEMO-A';
const row=(id,checkedIn)=>({id,name:'same-name',checkedIn,accountUid:'private-account'});
const receipt=(playerId,checkedIn)=>({documentId:digest(playerId),data:{playerId,checkedIn,code:room,accountUid:'private-account',name:'same-name'}});
test('independent attendance receipts match by ID despite same names; revoked row stays false',()=>{
 const players=[row('a',true),row('b',false)],receipts=[receipt('a',true),receipt('b',false)];
 const input={room,players,receipts},before=structuredClone(input),result=inspectAttendance(input);
 assert.equal(result.status,'matched');assert.equal(result.counts.matched,2);
 assert(!JSON.stringify(result).includes('private-account'));assert(!JSON.stringify(result).includes('same-name'));assert.deepEqual(input,before);
});
test('legacy and not-yet-checked-in rows without receipts remain unconfirmed',()=>{
 const result=inspectAttendance({room,players:[row('a',true),row('b',false),row('c',true)],receipts:[receipt('c',true)]});
 assert.equal(result.status,'partial');assert.equal(result.counts.withoutReceipt,2);assert.equal(result.counts.legacyCheckedIn,1);
});
test('removed participant historical receipt is not included in current roster',()=>{
 const result=inspectAttendance({room,players:[row('a',true)],receipts:[receipt('a',true),receipt('removed',true)]});
 assert.equal(result.counts.removedReceipt,1);assert.equal(result.counts.participants,1);assert.equal(result.counts.matched,1);
});
test('mismatched existing receipt is visible, existing preservation function resolves synthetic source',()=>{
 const state={players:[row('a',false)]},receipts=[receipt('a',true)];
 assert.equal(inspectAttendance({room,players:state.players,receipts}).status,'divergent');
 preserveCheckins(state,receipts.map(r=>r.data));
 assert.equal(inspectAttendance({room,players:state.players,receipts}).status,'matched');
});
test('invalid receipt binding or duplicate player does not yield a usable observation',()=>{
 const p=[row('a',true)],r=receipt('a',true);
 for(const receipts of [[r,r],[{...r,documentId:'different'}],[{...r,data:{...r.data,code:'other'}}]])assert.equal(inspectAttendance({room,players:p,receipts}).status,'unavailable');
 assert.equal(inspectAttendance({room,players:[...p,...p],receipts:[r]}).status,'unavailable');
});
test('minimal independent projection carries only participant id and receipt status; missing remains unknown',()=>{
 const input={room,players:[row('a',true),row('b',true),row('c',false)],receipts:[receipt('a',true),receipt('c',false)]};
 assert.deepEqual(attendanceProjection(input).rows,[{id:'a',checkedIn:true,coverage:'receipt'},{id:'b',checkedIn:null,coverage:'unconfirmed'},{id:'c',checkedIn:false,coverage:'receipt'}]);
 input.receipts[0].data.checkedIn=false;
 assert.equal(attendanceProjection(input).rows,null);
});
