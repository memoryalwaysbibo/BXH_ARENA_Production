'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const core=fs.readFileSync('modules/main-app/core.js','utf8');
const action=core.slice(core.indexOf('  if(action==="random-test-roster"){'),core.indexOf('  if(action==="quick-add-players"){',core.indexOf('  if(action==="random-test-roster"){')));
assert(action.includes('void finish()'));
function fixture({cloud=true,roomCode='TEST'}={}){
 let resolve,reject,calls=0,seq=0;
 const toasts=[],states=[];
 const state={id:'room',cloudCode:roomCode,players:[],meta:{},startedAt:null,bracketSize:0};
 const ctx={window:{},state,currentRole:'staff', cloudAvailable:()=>cloud,
   BXH_TEST_PLAYER_POOL:Array.from({length:64},(_,i)=>'test '+i),shuffledCopy:x=>x.slice(),uid:()=>String(++seq),
   saveState:()=>{calls++;return new Promise((a,b)=>{resolve=a;reject=b;});},
   render:()=>states.push(ctx.window.__BXH_TEST_ROSTER_SAVE_STATUS?.status),showToast:text=>toasts.push(text)};
 vm.createContext(ctx);vm.runInContext('function run(action,target){'+action+'}',ctx);
 return {ctx,states,toasts,click:()=>ctx.run('random-test-roster',{getAttribute:()=> '32'}),calls:()=>calls,finish:v=>resolve(v),fail:e=>reject(e)};
}
const tick=()=>new Promise(r=>setImmediate(r));
test('test roster displays pending immediately and success only after existing save confirms',async()=>{
 const h=fixture();h.click();assert.equal(h.ctx.state.players.length,32);assert.deepEqual(h.toasts,[]);assert.deepEqual(h.states,['saving']);h.click();assert.equal(h.calls(),1);h.finish(true);await tick();assert.deepEqual(h.states,['saving','saved']);assert.match(h.toasts[0],/已隨機建立 32/);assert.equal(h.calls(),1);
});
test('unsuccessful save displays unconfirmed instead of success, allows explicit retry',async()=>{
 const h=fixture();h.click();h.ctx.window.__BXH_LAST_CLOUD_ERROR_CODE='save-rejected';h.finish(false);await tick();assert.equal(h.ctx.window.__BXH_TEST_ROSTER_SAVE_STATUS.status,'failed');assert.match(h.toasts[0],/save-rejected/);h.click();assert.equal(h.calls(),2);h.finish(true);await tick();assert.equal(h.ctx.window.__BXH_TEST_ROSTER_SAVE_STATUS.status,'saved');
});
test('local cache success cannot be called cloud success in an unavailable cloud room',async()=>{
 const h=fixture({cloud:false});h.click();h.finish(true);await tick();assert.equal(h.ctx.window.__BXH_TEST_ROSTER_SAVE_STATUS.status,'failed');assert.match(h.toasts[0],/cloud-unavailable/);
});
test('local-only room may confirm its local save',async()=>{
 const h=fixture({cloud:false,roomCode:''});h.click();h.finish(true);await tick();assert.equal(h.ctx.window.__BXH_TEST_ROSTER_SAVE_STATUS.status,'saved');
});
test('completion after moving to another room does not render or toast in that room',async()=>{
 const h=fixture();h.click();h.ctx.state={id:'new',cloudCode:'OTHER',players:[],meta:{}};h.finish(true);await tick();assert.deepEqual(h.states,['saving']);assert.deepEqual(h.toasts,[]);
});
test('ordinary draw control waits for the confirmation of the same local test roster',()=>{
 const state={id:'room',cloudCode:'TEST',players:[],meta:{battleMode:'individual'}};
 const window={};const ctx={state,window,bracketCommitController:()=>null,adminOverrideButtonsHtml:()=>'',bracketCommitBlocked:()=>false,entryRosterValid:()=>true,firebaseUser:null};
 const source=core.slice(core.indexOf('function bracketDrawButtonHtml(){'),core.indexOf('async function verifyBracketBeforeStart(){'));
 vm.createContext(ctx);vm.runInContext(source,ctx);
 assert(!ctx.bracketDrawButtonHtml().includes('disabled'));
 window.__BXH_TEST_ROSTER_SAVE_STATUS={roomId:'room',roomCode:'TEST',players:state.players,status:'saving'};
 assert(ctx.bracketDrawButtonHtml().includes('disabled'));
 window.__BXH_TEST_ROSTER_SAVE_STATUS.status='failed';assert(ctx.bracketDrawButtonHtml().includes('disabled'));
 window.__BXH_TEST_ROSTER_SAVE_STATUS.status='saved';assert(!ctx.bracketDrawButtonHtml().includes('disabled'));
 window.__BXH_TEST_ROSTER_SAVE_STATUS.status='saving';window.__BXH_TEST_ROSTER_SAVE_STATUS.roomCode='OTHER';assert(!ctx.bracketDrawButtonHtml().includes('disabled'));
});
test('cloud acknowledgement flag uses existing save path and rejects local-only fallback',()=>{
 assert.match(action,/saveState\(\{requireCloudAck:expectsCloud\}\)/);
 assert.match(core,/if\(options\.requireCloudAck&&snapshot\.cloudCode\)return false;/);
});
