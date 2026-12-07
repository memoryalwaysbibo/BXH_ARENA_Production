'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../modules/cloud/cloud-runtime.js'),'utf8');
const begin=source.indexOf('async function callEngagementFunction('),end=source.indexOf('const registrationV2RouteHints=',begin);
assert(begin>=0&&end>begin);
function fixture({fail=false,stale=false}={}){
 const calls=[],ctx=vm.createContext({
  ENGAGEMENT_CALL_TIMEOUT_MS:30000,engagementSessionEpoch:1,firebaseUser:{uid:'fixture-player'},
  authReady:true,authHandle:{currentUser:{uid:'fixture-player'}},functionsHandle:{},
  withTimeout:async p=>await p,tryInitFirebase:async()=>true,
  ensureHunterClashAppCheck:async()=>{calls.push('app-check');if(fail)throw Error('verification-failed');if(stale)ctx.engagementSessionEpoch++;},
  fnx:{httpsCallable:(_f,name)=>async payload=>{calls.push({name,payload});return {data:{ok:true}};}}
 });
 vm.runInContext(source.slice(begin,end),ctx);return {ctx,calls};
}
test('team ranking and member reads initialize verification before dispatch',async()=>{
 for(const payload of [{action:'ranking',query:{offset:0,limit:20}},{action:'members',teamId:'fixture-team'}]){
  const f=fixture();assert.equal((await f.ctx.callEngagementFunction('teamRead',payload)).ok,true);
  assert.equal(f.calls[0],'app-check');assert.deepEqual(f.calls[1],{name:'teamRead',payload});
 }
});
test('team reads preserve existing verification failure and session-change behavior',async()=>{
 for(const options of [{fail:true},{stale:true}]){
  const f=fixture(options);await assert.rejects(f.ctx.callEngagementFunction('teamRead',{action:'ranking',query:{offset:0,limit:20}}));assert.deepEqual(f.calls,['app-check']);
 }
});
