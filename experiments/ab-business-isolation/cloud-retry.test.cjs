'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../../modules/main-app/core.js'),'utf8');
const start=source.indexOf('function queueCloudSyncRetry('),end=source.indexOf('\n// Builds a copy',start);
assert(start>=0&&end>start);
function fixture(){
 let callback,clears=0,calls=0,actor='test-user',release;
 const ctx=vm.createContext({state:{id:'demo',cloudCode:'DEMO',settlementPhase:'idle'},window:{},cloudSyncPending:false,cloudSyncQueueTimer:null,cloudAvailable:()=>true,currentAuthUid:()=>actor,
 communitySettingsWriteGate:null,cloudStatus:'connected',cloudLastSyncAt:0,cloudAccessLimited:false,cloudAccessMessage:'',
 setInterval:fn=>{callback=fn;return 1;},clearInterval:()=>{clears++;},cloneStateForSave:structuredClone,
 enqueueCloudStateWrite:()=>{calls++;return new Promise(r=>{release=r;});},render:()=>{},showToast:()=>{},
 isTournamentFullyDecided:()=>true,finishTournament:()=>{calls++;return new Promise(r=>{release=r;});}});
 vm.runInContext(source.slice(start,end),ctx);ctx.queueCloudSyncRetry('demo','DEMO');
 return {ctx,tick:()=>callback(),calls:()=>calls,clears:()=>clears,resolve:x=>release(x),switchActor:()=>{actor='other';}};
}
test('retry timer coalesces overlapping ticks; explicit success clears pending state',async()=>{
 const f=fixture(),one=f.tick();await f.tick();await f.tick();assert.equal(f.calls(),1);
 f.resolve(true);await one;assert.equal(f.ctx.cloudSyncPending,false);assert.equal(f.ctx.cloudSyncQueueTimer,null);
});
test('definite rejected retry stops background timer but retains pending state for explicit recovery',async()=>{
 const f=fixture(),one=f.tick();f.ctx.window.__BXH_LAST_CLOUD_ERROR_CODE='permission-denied';f.resolve(false);await one;
 assert.equal(f.ctx.cloudSyncQueueTimer,null);assert.equal(f.ctx.cloudSyncPending,true);assert.equal(f.ctx.cloudAccessLimited,true);
});
test('transient error retains timer for later retry; archive pending path remains available and nonoverlapping',async()=>{
 const f=fixture(),one=f.tick();f.ctx.window.__BXH_LAST_CLOUD_ERROR_CODE='unavailable';f.resolve(false);await one;
 assert.equal(f.ctx.cloudSyncQueueTimer,1);
 f.ctx.state.settlementPhase='sync-pending';const two=f.tick();await f.tick();assert.equal(f.calls(),2);f.resolve(true);await two;assert.equal(f.ctx.cloudSyncQueueTimer,null);
});
test('context change prevents timer from issuing another write',async()=>{
 const f=fixture();f.switchActor();await f.tick();assert.equal(f.calls(),0);assert.equal(f.ctx.cloudSyncQueueTimer,null);
});
