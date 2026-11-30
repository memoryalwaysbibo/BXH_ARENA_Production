'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const cloud=fs.readFileSync('modules/cloud/cloud-runtime.js','utf8');
const core=fs.readFileSync('modules/main-app/core.js','utf8');
const start=cloud.indexOf('    async cancelRegistrationAsPlayer('),end=cloud.indexOf('\n    },',start);
const source=cloud.slice(start,end+6);
function fixture({version=3,hold={status:'confirmed',attemptId:'current'},response={ok:true,status:'cancelled'},switchAccount=false}={}){
 const calls=[],authHandle={currentUser:{uid:'player'}};
 const ctx=vm.createContext({authReady:true,authHandle,dbHandle:{},fx:{doc:()=>null,getDoc:async()=>({exists:()=>true,data:()=>({registrationFlowVersion:version,battleMode:'individual'})})},getPlayerRegistrationFeedback:()=>null,
   registrationV3Operation:async payload=>{calls.push({...payload});if(payload.action==='mine'){if(switchAccount)authHandle.currentUser={uid:'other'};return {ok:true,hold};}return response;},
   window:{engagementService:{familyRegistration:async()=>{calls.push({action:'legacy-mine'});return {ok:true,rows:[{registrationId:'player'}]};}}},chooseFamilyRegistrationToCancel:async()=> 'player'});
 const api=vm.runInContext('({'+source+'})',ctx);api.cancelRoster=async()=>{calls.push({action:'legacy-cancel'});return {ok:true};};return {api,calls};
}
test('V3 My Events cancels the exact displayed attempt without reading legacy family or extra hold',async()=>{
 const f=fixture();const r=await f.api.cancelRegistrationAsPlayer('BXH-LOCAL','displayed');assert.equal(r.v3Cancellation,true);assert.deepEqual(f.calls,[{action:'cancel',code:'BXH-LOCAL',expectedAttemptId:'displayed'}]);
});
test('older V3 card resolves only its own hold before cancellation',async()=>{
 const f=fixture();await f.api.cancelRegistrationAsPlayer('BXH-LOCAL');assert.deepEqual(f.calls,[{action:'mine',code:'BXH-LOCAL'},{action:'cancel',code:'BXH-LOCAL',expectedAttemptId:'current'}]);
});
test('cancelled hold must not be submitted again, and account switch stops submission',async()=>{
 const f=fixture({hold:{status:'cancelled',attemptId:'old'}});await assert.rejects(f.api.cancelRegistrationAsPlayer('BXH-LOCAL'),/not-active-registration/);assert.equal(f.calls.length,1);
 const g=fixture({switchAccount:true});await assert.rejects(g.api.cancelRegistrationAsPlayer('BXH-LOCAL'),/auth-required/);assert.equal(g.calls.length,1);
});
test('unconfirmed V3 cancellation cannot report success',async()=>{
 const f=fixture({response:{ok:true,status:'confirmed'}});await assert.rejects(f.api.cancelRegistrationAsPlayer('BXH-LOCAL','displayed'),/registration-operation-unconfirmed/);
});
for(const version of [1,2])test('V'+version+' keeps legacy routing',async()=>{
 const f=fixture({version});await f.api.cancelRegistrationAsPlayer('BXH-LOCAL');assert.deepEqual(f.calls,[{action:'legacy-mine'},{action:'legacy-cancel'}]);
});
test('verified V3 cancellation refreshes My Events without untracked operation warning',()=>{
 const begin=core.indexOf('function invalidateMyRegistrationsCache('),stop=core.indexOf('\nfunction ',begin+1),calls=[];
 const ctx=vm.createContext({window:{BXH_MY_EVENTS_PLAYER_READ_SLICE:true},myEventsPlayerSlice:{invalidateConfirmedCancellation:()=>calls.push('confirmed'),invalidate:()=>calls.push('unknown')},myRegistrationsRequest:0,myRegistrationsCache:[],myRegistrationsLoading:true});
 vm.runInContext(core.slice(begin,stop),ctx);ctx.invalidateMyRegistrationsCache({ok:true,status:'cancelled',v3Cancellation:true});assert.deepEqual(calls,['confirmed']);assert.equal(ctx.myRegistrationsCache,null);ctx.invalidateMyRegistrationsCache({ok:true,status:'confirmed',v3Cancellation:true});assert.deepEqual(calls,['confirmed','unknown']);
});
