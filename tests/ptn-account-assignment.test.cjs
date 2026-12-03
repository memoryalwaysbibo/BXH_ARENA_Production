'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
const block=core.split('// PTN_DIRECT_ASSIGNMENT_BEGIN')[1].split('// PTN_DIRECT_ASSIGNMENT_END')[0];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const api=new Function('esc','accountPrimaryName','roleDisplayLabel','window',block+'\nreturn {ptnAccountEligible,ptnManagedAssignment,ptnAssignmentPatch,renderPtnAssignmentCard,ptnAccountClassification,ptnClassificationIntent,renderManagedAccountClassification,renderPtnClassificationFields};')(esc,u=>u.name,r=>r,{BXH_PTN_DIRECT_ASSIGNMENT_V1:true,BXHPartnerOrganizer:{hasGrant:u=>u.partnerOrganizer?.status==='active'}});
const p={uid:'test',role:'player',active:true,name:'測試合作方'};
const date='2099-01-02';
const g={status:'active',scope:'manual',plan:'PTN',assignmentVersion:1,assignmentRevision:1,organizationId:'PTN-'+'A'.repeat(32),organizationName:'測試合作方',expiresAt:Date.parse(date+'T23:59:59.999+08:00')};
test('new player sees direct PTN assignment and no legacy plan picker',()=>{
 const html=api.renderPtnAssignmentCard(p);assert.match(html,/指派 PTN 身分/);assert.doesNotMatch(html,/partner-contract-plan|建立合約草稿/);
 assert.deepEqual(api.ptnAssignmentPatch(p,'assign',' 測試 ',date),{ptnAssignment:{action:'assign',expectedRevision:0,organizationName:'測試',expiresAt:Date.parse(date+'T23:59:59.999+08:00')}});
});
test('existing new PTN grant can be updated or revoked using revision; old contracts remain protected',()=>{
 const u={...p,partnerOrganizer:g};assert.match(api.renderPtnAssignmentCard(u),/撤銷 PTN 資格/);
 assert.deepEqual(api.ptnAssignmentPatch(u,'revoke','',''),{ptnAssignment:{action:'revoke',expectedRevision:1}});
 for(const old of [{...p,partnerOrganizer:{scope:'contract',status:'active'}},{...p,partnerOrganizer:{scope:'manual',status:'revoked'}},{...u,partnerContractOrderCode:'old'}]){
  assert.equal(api.ptnAssignmentPatch(old,'assign','Test',date),null);assert.doesNotMatch(api.renderPtnAssignmentCard(old),/data-action="ptn-assign-account"/);
 }
});
test('ineligible players and invalid input cannot create a UI request',()=>{
 for(const u of [{...p,active:false},{...p,role:'staff'},{...p,isTestAccount:true},{...p,accountStatus:'frozen'}]){
  assert.equal(api.ptnAssignmentPatch(u,'assign','Test',date),null);assert.doesNotMatch(api.renderPtnAssignmentCard(u),/data-action="ptn-assign-account"/);
 }
 assert.equal(api.ptnAssignmentPatch(p,'assign','',date),null);assert.equal(api.ptnAssignmentPatch(p,'assign','Test','2000-01-01'),null);
});
test('default-off candidate and pending-operation guard preserved',()=>{
 assert.ok(core.includes('renderManagedAccountClassification(user,draft)'));
 assert.ok(core.includes('renderPtnClassificationFields(user,draft)'));
 assert.ok(core.includes('window.BXH_PTN_DIRECT_ASSIGNMENT_V1!==true||!isSuperAdmin()'));
 const handler=block.split('function confirmPtnClassificationChange')[1].split('function ptnAccountClassification')[0];
 assert.ok(handler.includes('JSON.stringify(current.partnerOrganizer??null)!==snapshot'));
 assert.ok(handler.includes('JSON.stringify(pending.patch)!==JSON.stringify(patch)'));
 assert.ok(handler.includes('await changeSingleManagedAccount(uid,patch,null)'));
});
test('names and attribute values are escaped',()=>{
 const html=api.renderPtnAssignmentCard({...p,name:'<script>alert(1)</script>',uid:'"test'});
 assert.doesNotMatch(html,/<script>/);assert.match(html,/&quot;test/);
});

test('classification selector uses a virtual PTN choice and a single guarded save intent',()=>{
 const html=api.renderManagedAccountClassification(p,{role:'player'});assert.match(html,/value="partner_organizer"[^>]*>合作主辦（PTN）/);
 assert.match(html,/value="player" selected/);
 assert.match(api.renderPtnClassificationFields(p,{role:'player'}),/hidden/);
 assert.equal(api.ptnClassificationIntent(p,{role:'player',classification:'partner_organizer'}),'assign');
 const selected=api.renderPtnClassificationFields(p,{role:'player',classification:'partner_organizer'});
 assert.doesNotMatch(selected,/hidden|data-action="ptn-assign-account"/);
 const u={...p,partnerOrganizer:g};
 assert.equal(api.ptnAccountClassification(u),'partner_organizer');
 assert.equal(api.ptnClassificationIntent(u,{role:'player'}),null);
 assert.equal(api.ptnClassificationIntent(u,{role:'player',classification:'player'}),'revoke');
 assert.equal(api.ptnClassificationIntent(u,{role:'staff',classification:'staff'}),'blocked');
 assert.match(api.renderManagedAccountClassification(u,{role:'player'}),/value="partner_organizer" selected/);
 const old={...p,partnerOrganizer:{scope:'contract',status:'revoked'}};
 assert.equal(api.ptnClassificationIntent(old,{role:'player',classification:'partner_organizer'}),'blocked');
 assert.match(api.renderPtnClassificationFields(old,{role:'player',classification:'partner_organizer'}),/歷史資料核對/);
});
test('ordinary account draft selection stays independent of PTN',()=>{
 const staff={...p,role:'staff'};
 assert.match(api.renderManagedAccountClassification(staff,{role:'admin'}),/value="admin" selected/);
 assert.match(api.renderManagedAccountClassification(staff,{role:'admin'}),/value="partner_organizer"[^>]*disabled/);
});
