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

for(const code of ['court-dispatch-stale','court-lifecycle-stale','court-exit-stale','bracket-roster-changed']){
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

for(const n of [155,160,192]){
 test(`${n} individual entrants: start fence detects same-count attendance changes and duplicate leaves`,async()=>{
  const players=Array.from({length:n+1},(_,i)=>({id:'p'+i,checkedIn:i<n}));
  const state={id:'r',meta:{formatType:'single',battleMode:'individual',checkinRequired:true},players,bracketDraw:{id:'draw'},bracketSize:256,matches:Array.from({length:128},(_,i)=>({id:'m'+i,bracket:'SE',round:0,indexInRound:i,a:{playerId:'p'+i},b:i<n-128?{playerId:'p'+(128+i)}:null}))};
  const incoming={...clone(state),startedAt:2};
  const opts={bracketStartSignature:api.signature(state)};
  assert.equal(api.assertWrite(state,incoming,opts),'write');
  const changed=clone(state);changed.players[0].checkedIn=false;changed.players[n].checkedIn=true;
  assert.throws(()=>api.assertWrite(changed,incoming,opts),/bracket-roster-changed/);
  const duplicate=clone(state);duplicate.matches[1].a.playerId='p0';
  assert.equal(api.prestartRosterMatches(state,duplicate),false);
  const h=fixture(),c=h.make();h.remote=changed;h.pub=clone(changed);
  h.ctx.state=()=>state;assert.equal(await c.verify(state),false);
  h.remote=clone(state);h.pub=clone(state);assert.equal(await c.verify(state),true);
  h.remote={...clone(state),bracketDraw:{id:"other"}};assert.equal(await c.verify(state),false);
 });
}
test('prestart recovery reads current authoritative roster and court forecasts only; public mismatch blocks',async()=>{
 const h=fixture(),c=h.make();
 h.remote={...h.remote,players:[...h.remote.players,{id:'late'}],courtAssignments:{court1:{currentMatchId:null,status:'idle'}}};
 const stale=clone(h.remote);stale.courtAssignments.court1.currentMatchId='stale';h.pub=stale;
 assert.equal(await c.refreshPrestart(),false);assert.equal(h.applied,0);
 h.pub=clone(h.remote);const result=await c.refreshPrestart();assert(result.ok);assert.equal(result.changes.onlyCloud.count,1);
 assert.equal(h.local.players.length,3);assert.equal(h.writes.length,0);
 h.remote={...h.remote,startedAt:123};h.pub=clone(h.remote);assert.equal(await c.refreshPrestart(),false);
 assert.equal(h.applied,1);
});
test('emergency preview does not apply state; stale confirmation cannot load a different snapshot',async()=>{
 const h=fixture(),c=h.make();h.remote={...h.remote,registrationRosterRevision:1};h.pub=clone(h.remote);
 const preview=await c.inspectPrestart();assert(preview.ok);assert.equal(h.applied,0);assert.equal(h.writes.length,0);
 h.remote={...h.remote,registrationRosterRevision:2};h.pub=clone(h.remote);
 assert.equal(await c.refreshPrestart(preview.token),false);assert.equal(h.applied,0);
 const latest=await c.inspectPrestart();assert((await c.refreshPrestart(latest.token)).ok);assert.equal(h.applied,1);assert.equal(h.writes.length,0);
});
test('a draw receipt with same pairing but mismatching public roster or station is unconfirmed',async()=>{
 for(const change of [s=>s.players.push({id:'late'}),s=>s.matches[0].station=2]){
  const h=fixture(),c=h.make(),write=h.ctx.write;
  h.ctx.write=async (...args)=>{await write(...args);const projection=clone(h.remote);change(projection);h.pub=projection;return true;};
  assert.equal(await c.begin(),false);assert.equal(h.success,0);assert(c.blocked());assert.equal(h.writes.length,1);
 }
});
test('public/private conflict preview explains exact mismatch but never applies or writes',async()=>{
 const h=fixture(),c=h.make();h.pub={...h.remote,players:[{id:'a'},{id:'c'}],drawnAt:999};
 const d=await c.inspectPrestart();assert.equal(d.ok,false);assert.equal(d.reason,'public-private-conflict');assert.deepEqual(d.details.players.map(x=>x.id),['b','c']);assert(d.revisions.find(x=>x.field==='drawnAt'&&x.cloud===999));
 const html=api.renderConflictDetails(d.details,d.revisions,['管理端','公開端']);assert(html.includes('<th>管理端</th>'));assert(html.includes('<th>公開端</th>'));
 assert.equal(await c.refreshPrestart(),false);assert.equal(h.applied,0);assert.equal(h.writes.length,0);
});
