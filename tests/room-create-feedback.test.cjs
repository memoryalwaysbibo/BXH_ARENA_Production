'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('modules/main-app/core.js','utf8');
const flow=src.slice(src.indexOf('let roomCreateFlow=null;'),src.indexOf('let v3SharedPublishBusy=false;'));
const action=src.slice(src.indexOf('function handleAction(action, target){'),src.indexOf('  if((action===\'draw-bracket\'',src.indexOf('function handleAction(action, target){')))+'}';
const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
function fixture(){
 const pending=defer(),room={id:'draft',meta:{name:'Keep',eventCancelled:false}},calls=[];
 const ctx=vm.createContext({state:room,currentAuthUid:()=> 'admin',pendingModal:null,activeTab:'settings',appPhase:'app',publicTournamentsCache:null,publicTournamentsError:null,esc:s=>String(s),render(){},loadAdminTournamentList:async()=>{},adminTournamentListOpen:false,
 publishRegistrationConfig:async f=>{calls.push(f);return pending.promise;},saveState:async opts=>{calls.push('cancel');opts.cloudSaved=true;return true;}});
 vm.runInContext(flow+action,ctx);return {ctx,room,calls,pending,modal:()=>ctx.pendingModal,run:()=>ctx.runRoomCreateFlow(),click:a=>ctx.handleAction(a,{})};
}
test('three clicks and stale dismissal cannot create a second room; success goes to registration management',async()=>{
 const f=fixture();const running=f.run();await f.run();await f.run();f.click('modal-confirm');f.click('modal-overlay');assert.equal(f.calls.length,1);assert.equal(f.modal().status,'creating');assert.match(f.ctx.roomCreateModal(f.modal()),/disabled>確認發布/);f.room.cloudCode='BXH-TEST';f.pending.resolve({ok:true,code:f.room.cloudCode});await running;assert.equal(f.modal().status,'success');assert.match(f.ctx.roomCreateModal(f.modal()),/BXH-TEST/);f.click('room-create-ack');assert.equal(f.ctx.activeTab,'registrations');assert.equal(f.ctx.pendingModal,null);
});
test('cancel in flight waits for the same room and confirms its cancellation once',async()=>{
 const f=fixture();const running=f.run();f.click('room-create-cancel');f.click('room-create-cancel');assert.equal(f.modal().status,'cancelling');assert.equal(f.calls.length,1);f.room.cloudCode='BXH-TEST';f.pending.resolve({ok:true,code:f.room.cloudCode});await running;assert.equal(f.calls.filter(x=>x==='cancel').length,1);assert.equal(f.room.meta.eventCancelled,true);assert.equal(f.modal().status,'cancelled');f.click('room-create-ack');assert.equal(f.ctx.activeTab,'settings');
});
test('cancel before dispatch leaves no room and performs no cloud write',async()=>{
 const f=fixture();const running=f.run();f.click('room-create-cancel');f.pending.resolve({ok:true});await running;assert.equal(f.modal().status,'cancelled');assert.equal(f.calls.length,1);assert.equal(f.room.meta.name,'Keep');
});
test('known failure preserves draft and shows reason',async()=>{
 const f=fixture();const running=f.run();f.pending.resolve({ok:false,message:'權限不足'});await running;assert.equal(f.modal().status,'failure');assert.match(f.ctx.roomCreateModal(f.modal()),/權限不足/);f.click('room-create-ack');assert.equal(f.ctx.activeTab,'settings');assert.equal(f.room.meta.name,'Keep');
});
test('unconfirmed cancellation never claims success and points to management',async()=>{
 const f=fixture();f.ctx.saveState=async()=>false;const running=f.run();f.click('room-create-cancel');f.room.cloudCode='BXH-TEST';f.pending.resolve({ok:true,code:f.room.cloudCode});await running;assert.equal(f.modal().status,'uncertain');assert.match(f.modal().message,/BXH-TEST/);assert.equal(f.room.meta.eventCancelled,false);f.click('room-create-ack');assert.equal(f.ctx.activeTab,'management');
});
