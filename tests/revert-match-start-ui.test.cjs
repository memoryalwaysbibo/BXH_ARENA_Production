'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buttonModel,dialog}=require('../modules/main-app/revert-match-start.js');
const ready={status:'live',verifiedRoom:true,authorized:true,scoreEvidence:'clear'};
test('prestart, settling, done and cancelled do not show revert',()=>{
 for(const status of ['waiting','settling','done','cancelled',undefined])assert.equal(buttonModel({...ready,status}).visible,false);
});
test('unverified room or missing authorization never enables action',()=>{
 for(const patch of [{verifiedRoom:false},{authorized:false}])assert.equal(buttonModel({...ready,...patch}).visible,false);
});
test('only verified clear result evidence permits the button',()=>{
 assert.equal(buttonModel(ready).disabled,false);
 for(const scoreEvidence of [undefined,null,'unknown','pending','offline','recorded'])assert.equal(buttonModel({...ready,scoreEvidence}).disabled,true);
 assert.equal(buttonModel({...ready,scoreEvidence:'recorded'}).hint,'已有比賽紀錄，不可撤銷開賽。');
});
test('pending confirmation locks action without changing tournament status',()=>{
 assert.deepEqual(buttonModel({...ready,pending:true}),{visible:true,disabled:true,label:'雲端儲存中',hint:'尚未取得雲端確認，請勿重複操作。'});
});
test('confirmation dialog describes preservation and waiting at same station',()=>{
 assert.equal(dialog.title,'確定撤銷開賽？');
 assert.equal(dialog.confirmLabel,'確認撤銷開賽');
 assert.equal(dialog.danger,true);
 assert.match(dialog.message,/裁判不需要重新入席/);
 assert.match(dialog.message,/重新抽籤才能再次開賽/);
});
test('renders the existing BXH red-outline button class, without replacing the live badge',()=>{
 const {buttonHtml}=require('../modules/main-app/revert-match-start.js');
 assert.match(buttonHtml(ready),/class="btn btn-danger"/);
 assert.match(buttonHtml(ready),/data-action="revert-match-start"/);
 assert.match(buttonHtml({...ready,scoreEvidence:'recorded'}),/disabled.*已有比賽紀錄，不可撤銷開賽/);
 assert.equal(buttonHtml({...ready,status:'waiting'}),'');
});
test('recorded results enable second confirmation only for separately verified unsettled remake capability',()=>{
 const candidate={...ready,scoreEvidence:'recorded',remakeAuthorized:true,remakeVerified:true,settlementEvidence:'unsettled'};
 assert.equal(buttonModel(candidate).mode,'remake');assert.equal(buttonModel(candidate).disabled,false);
 for(const patch of [{remakeAuthorized:false},{remakeVerified:false},{settlementEvidence:'settled'},{settlementEvidence:undefined}])assert.equal(buttonModel({...candidate,...patch}).disabled,true);
 assert.equal(buttonModel({...candidate,status:'settling'}).mode,'remake');
 assert.equal(buttonModel({...candidate,status:'done'}).visible,false);
 const {remakeDialog}=require('../modules/main-app/revert-match-start.js');
 assert.equal(remakeDialog.title,'賽事已產生比分，是否重製賽果？');
 assert.equal(remakeDialog.cancelLabel,'保留既有賽果');assert.equal(remakeDialog.confirmLabel,'確認重製賽果');
});
