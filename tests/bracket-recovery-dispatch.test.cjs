'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const api=require('../modules/main-app/bracket-commit.js');
const clone=x=>JSON.parse(JSON.stringify(x));
function room(){return {id:'r',cloudCode:'ROOM',updatedAt:1,meta:{formatType:'single'},players:[{id:'a'},{id:'b'}],matches:[],archiveStatus:'ongoing'};}
function fixture(){
 let local=room(),remote=clone(local),pub=clone(local),count=0,success=0,applied=0,active=true,writes=[];
 const storage=new Map(),ctx={minimumFeedbackMs:0,confirmationDelayMs:0,key:'u:ROOM',actorUid:'u',storage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},current:()=>active,state:()=>local,cloud:()=>true,operationId:()=> 'op'+count,
 generate:()=>({...clone(local),drawnAt:100+count++,bracketSize:2,matches:[{id:'m'+count,bracket:'SE',round:0,indexInRound:0,a:{playerId:'a'},b:{playerId:'b'}}]}),
 read:async()=>({ok:true,data:clone(remote),publicData:clone(pub)}),
 write:async(s,o)=>{writes.push(clone(s));api.assertWrite(remote,s,o);remote=clone(s);pub=clone(s);return true;},
 apply:s=>{local=clone(s);applied++;},local:async()=>true,changed(){},success:()=>success++};
 return {ctx,make:()=>api.create(ctx),get local(){return local;},get remote(){return remote;},set remote(v){remote=v;},set pub(v){pub=v;},get count(){return count;},get success(){return success;},get applied(){return applied;},writes,storage,leave:()=>active=false};
}

for(const code of ['court-dispatch-stale','court-lifecycle-stale','court-exit-stale']){
 test(code+' cannot replay a definitively rejected draw, including after reload',async()=>{
  const h=fixture();let calls=0;
  h.ctx.write=async()=>{calls++;return false;};h.ctx.writeFailureCode=()=>code;
  const c=h.make();assert.equal(await c.begin(),false);assert.equal(c.status().error,code);assert.equal(calls,1);
  const restarted=h.make();assert.equal(restarted.status().error,code);
  await restarted.retry();assert.equal(calls,1);assert.equal(restarted.blocked(),false);assert.equal(h.applied,1);
  assert.equal(h.success,0);assert.equal(h.local.matches.length,0);
 });
}
test('conflicting public readback retains blocked candidate without another write',async()=>{
 const h=fixture();let calls=0;
 h.ctx.write=async()=>{calls++;return false;};h.ctx.writeFailureCode=()=> 'court-dispatch-stale';
 const c=h.make();await c.begin();h.pub={...h.remote,drawnAt:999};
 await c.retry();assert(c.blocked());assert.equal(calls,1);
 h.pub=clone(h.remote);await c.retry();assert(!c.blocked());assert.equal(calls,1);
});
