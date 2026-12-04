'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../modules/cloud/cloud-runtime.js'),'utf8');
const begin=source.indexOf('async function callEngagementFunction('),end=source.indexOf('const registrationV2RouteHints=',begin);
assert(begin>=0&&end>begin);
function fixture({fail=false,stale=false}={}){
 const calls=[],ctx=vm.createContext({
  ENGAGEMENT_CALL_TIMEOUT_MS:30000,engagementSessionEpoch:1,firebaseUser:{uid:'fixture-admin'},
  authReady:true,authHandle:{currentUser:{uid:'fixture-admin'}},functionsHandle:{},
  withTimeout:async p=>await p,tryInitFirebase:async()=>true,
  ensureHunterClashAppCheck:async()=>{calls.push('app-check');if(fail)throw Error('verification-failed');if(stale)ctx.engagementSessionEpoch++;},
  fnx:{httpsCallable:(_f,name)=>async payload=>{calls.push({name,payload});return {data:{ok:true}};}}
 });
 vm.runInContext(source.slice(begin,end),ctx);return {ctx,calls};
}
test('PTN reset preview and confirm share the authenticated App Check transport',async()=>{
 for(const action of ['preview','reset']){
  const f=fixture();assert.equal((await f.ctx.callEngagementFunction('ptnAdminReset',{action,targetUid:'fixture-owner'})).ok,true);
  assert.equal(f.calls[0],'app-check');assert.equal(f.calls[1].name,'ptnAdminReset');assert.equal(f.calls[1].payload.action,action);
 }
});
test('failed or stale verification cannot dispatch reset',async()=>{
 for(const options of [{fail:true},{stale:true}]){
  const f=fixture(options);await assert.rejects(f.ctx.callEngagementFunction('ptnAdminReset',{action:'reset',targetUid:'fixture-owner'}));assert.deepEqual(f.calls,['app-check']);
 }
});
test('existing ordinary account operation is not newly forced onto App Check route',async()=>{
 const f=fixture();await f.ctx.callEngagementFunction('changeManagedAccounts',{});assert.equal(f.calls.length,1);assert.equal(f.calls[0].name,'changeManagedAccounts');
});
