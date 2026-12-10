'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
const block=core.split('// PTN_DIRECT_ASSIGNMENT_BEGIN')[1].split('// PTN_DIRECT_ASSIGNMENT_END')[0];
function fixture({alreadyComplete=false}={}){
 const user={uid:'target',role:'player',active:true,partnerOrganizer:{scope:'contract',status:'active',expiresAt:1},partnerContractOrderCode:'old'},calls=[],toasts=[],drafts=new Map([['target',{}]]);
 let actor='admin',admin=true,modal,refreshes=0;
 const win={BXH_PTN_SINGLE_RESET_V1:true,BXH_PTN_DIRECT_ASSIGNMENT_V1:true,engagementService:{async tournamentOperation(name,payload){calls.push(payload.action);if(payload.action==='preview')return {ok:true,code:'PTN-AAAAAA',completed:true};if(payload.action==='retirement-preview')return {ok:true,code:'PTN-AAAAAA',completed:alreadyComplete,paidOrderPreserved:true,refund:false};return {ok:true,completed:true};}}};
 const api=new Function('window','isSuperAdmin','currentAuthUid','accountMgmtUsers','accountPrimaryName','showToast','openModal','esc','managedAccountDrafts','refreshManagedAccountResults','render',block+'\nreturn {reviewPtnReset,canReviewPtnReset};')(win,()=>admin,()=>actor,[user],()=> '測試帳號',msg=>toasts.push(msg),m=>modal=m,s=>String(s),drafts,async()=>{refreshes++;user.partnerOrganizer=null;user.partnerContractOrderCode=null;},()=>{});
 return {user,api,calls,toasts,drafts,modal:()=>modal,setActor:x=>actor=x,refreshes:()=>refreshes};
}
test('completed room reset opens read-only retirement preview and explicit confirmation',async()=>{
 const f=fixture();await f.api.reviewPtnReset('target');assert.deepEqual(f.calls,['preview','retirement-preview']);assert.match(f.modal().message,/不退款/);assert.match(f.modal().message,/不再使用/);
 await f.modal().onConfirm();assert.deepEqual(f.calls,['preview','retirement-preview','retire-legacy']);assert.equal(f.refreshes(),1);assert.equal(f.drafts.has('target'),false);assert.equal(f.api.canReviewPtnReset(f.user),false);assert.match(f.toasts.at(-1),/可直接選擇合作主辦/);
});
test('changed administrator prevents historical cleanup submission',async()=>{
 const f=fixture();await f.api.reviewPtnReset('target');f.setActor('other');await f.modal().onConfirm();assert.deepEqual(f.calls,['preview','retirement-preview']);
});
test('completed receipt refreshes account without resubmitting',async()=>{
 const f=fixture({alreadyComplete:true});await f.api.reviewPtnReset('target');assert.deepEqual(f.calls,['preview','retirement-preview']);assert.equal(f.refreshes(),1);assert.equal(f.modal(),undefined);
});
