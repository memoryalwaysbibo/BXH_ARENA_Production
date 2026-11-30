'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=fs.readFileSync('modules/main-app/core.js','utf8');
const begin=core.indexOf('  if(["v3-review-refresh","v3-review-next"'),end=core.indexOf('  if(action==="load-admin-registrations")',begin);
assert(begin>0&&end>begin);
function fixture({local=1,confirmed=0,syncFails=false}={}){
 const calls=[],state={cloudCode:'BXH-LOCAL',players:Array.from({length:local},()=>({id:'old'})),meta:{}};
 const ctx={state,v3ReviewPage:null,v3ReviewBusy:false,v3ReviewError:'',isV3ManagementRoom:()=>true,staffRosterReadOnly:()=>false,v3ReviewKey:()=> 'same',render(){},showToast(){},mapRegistrationError:e=>e.message,window:{engagementService:{registrationV3Operation:async request=>{calls.push(request.action);return {ok:true,rows:[],summary:{confirmedCount:confirmed}};}}},syncLatestOnlineRosterBeforeLock:async()=>{calls.push('sync-and-readback');if(syncFails)throw Error('roster-readback-failed');state.players=Array.from({length:confirmed},()=>({id:'new'}));return {ok:true,confirmed};}};
 vm.runInNewContext('function handleAction(action,target){'+core.slice(begin,end)+'}',ctx);return {ctx,calls,state,async run(action){ctx.handleAction(action,{getAttribute:()=>null});await new Promise(r=>setImmediate(r));}};
}
test('review refresh reconciles a stale formal roster after release',async()=>{const x=fixture();await x.run('v3-review-refresh');assert.deepEqual(x.calls,['reviewPage','sync-and-readback']);assert.equal(x.state.players.length,0);assert.equal(x.ctx.v3ReviewError,'');});
test('unchanged count does not trigger redundant summary sync',async()=>{const x=fixture({local:0});await x.run('v3-review-refresh');assert.deepEqual(x.calls,['reviewPage']);});
test('explicit sync reads back the roster, and errors are visible',async()=>{const x=fixture();await x.run('v3-review-sync');assert.deepEqual(x.calls,['sync-and-readback','reviewPage']);const y=fixture({syncFails:true});await y.run('v3-review-refresh');assert.equal(y.ctx.v3ReviewError,'roster-readback-failed');});
