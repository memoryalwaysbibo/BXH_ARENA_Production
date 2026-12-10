'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
const block=core.split('// PTN_DIRECT_ASSIGNMENT_BEGIN')[1].split('// PTN_DIRECT_ASSIGNMENT_END')[0];
function fixture(){
 const user={uid:'target',role:'player',active:true,partnerOrganizer:{scope:'contract',status:'active',expiresAt:1}},calls=[],toasts=[];
 let actor='admin',admin=true,modal;
 const win={BXH_PTN_SINGLE_RESET_V1:true,BXH_PTN_DIRECT_ASSIGNMENT_V1:true,engagementService:{async tournamentOperation(name,payload){calls.push({name,payload});return payload.action==='preview'?{ok:true,code:'PTN-AAAAAA',confirmedCount:2,completed:false}:{ok:true,code:'PTN-AAAAAA',completed:true};}}};
 const api=new Function('window','isSuperAdmin','currentAuthUid','accountMgmtUsers','accountPrimaryName','showToast','openModal','esc',block+'\nreturn {reviewPtnReset,canReviewPtnReset,renderPtnClassificationFields};')(win,()=>admin,()=>actor,[user],()=> '測試帳號',msg=>toasts.push(msg),m=>modal=m,s=>String(s));
 return {user,api,calls,toasts,win,modal:()=>modal,setActor:x=>actor=x,setAdmin:x=>admin=x};
}
test('legacy only, admin only, feature-flag guarded entry',()=>{
 const f=fixture();
 assert.equal(f.api.canReviewPtnReset(f.user),true);
 assert.match(f.api.renderPtnClassificationFields(f.user,{classification:'partner_organizer'}),/ptn-review-reset/);
 assert.equal(f.api.canReviewPtnReset({...f.user,partnerOrganizer:null}),false);
 f.setAdmin(false);assert.equal(f.api.canReviewPtnReset(f.user),false);
 f.setAdmin(true);f.win.BXH_PTN_SINGLE_RESET_V1=false;assert.equal(f.api.canReviewPtnReset(f.user),false);
});
test('preview only until explicit confirmation; target UID only',async()=>{
 const f=fixture();await f.api.reviewPtnReset('target');
 assert.deepEqual(f.calls,[{name:'ptnAdminReset',payload:{action:'preview',targetUid:'target'}}]);
 assert.match(f.modal().message,/PTN-AAAAAA/);
 await f.modal().onConfirm();
 assert.deepEqual(f.calls[1],{name:'ptnAdminReset',payload:{action:'reset',targetUid:'target'}});
 assert.match(f.toasts.at(-1),/票券預留已解除/);
});
test('changed actor or account cannot submit after preview',async()=>{
 const f=fixture();await f.api.reviewPtnReset('target');f.setActor('another');await f.modal().onConfirm();assert.equal(f.calls.length,1);
 const g=fixture();await g.api.reviewPtnReset('target');g.user.active=false;await g.modal().onConfirm();assert.equal(g.calls.length,1);
});
