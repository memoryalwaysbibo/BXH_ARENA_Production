'use strict';
const {test,expect}=require('@playwright/test');
test.use({serviceWorkers:'block'});
test('synthetic player: cancel, archive, restore and review the same receipt',async({page})=>{
 const uid='synthetic-player',actions=[],unexpected=[];
 const origin='http://127.0.0.1:4173';
 let ticket;
 let row={uid,status:'none'};
 await page.route('**/*',route=>{
  const url=route.request().url();
  if(url===origin+'/archive-test')return route.fulfill({contentType:'text/html',body:
   `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <button id="open" disabled>封存與還原</button><script type="module">
    import {openSingle} from '/modules/main-app/single-account.mjs?v=4';
    const b=document.getElementById('open');
    b.onclick=()=>openSingle({uid:'synthetic-player',name:'合成玩家',valid:()=>true,call:window.syntheticCall,done:()=>{}});
    b.disabled=false;</script>`});
  if(url===origin+'/modules/main-app/single-account.mjs?v=4')return route.continue();
  unexpected.push(url);return route.abort();
 });
 await page.exposeFunction('syntheticCall',d=>{
  actions.push(d.action);
  if(d.uid!==uid)throw Error('Unexpected target');
  const base={uid,token:require('node:crypto').randomUUID(),expires:Date.now()+300000,policyVersion:'arena-single-4'};
  switch(d.action){
   case 'record':return {...base,...row};
   case 'preview':return {...base,name:'合成玩家',email:'demo@example.invalid',blockers:[],wasActive:true,executionEnabled:true};
   case 'ack':return base;
   case 'execute':
    expect(d).toMatchObject({confirmedUid:uid,confirmation:'確認封存',reason:'domain_error',comment:'合成網域核對',policyVersion:base.policyVersion});
    row={uid,wasActive:true,operationId:d.operationId,status:'archived',reason:d.reason,comment:d.comment,actorUid:'demo-admin',archivedAtMs:Date.now()};return row;
   case 'restore':
    expect(d).toMatchObject({confirmedUid:uid,confirmation:'確認還原',operationId:row.operationId,comment:'合成誤封存',policyVersion:base.policyVersion});
    row={...row,status:'restored',restoreComment:d.comment,restoredAtMs:Date.now(),restoredBy:'demo-admin'};return row;
   case 'checkRecovery':
    expect(d.operationId).toBe(row.operationId);
    expect(['pending','restoring']).toContain(row.status);
    ticket=base.token;
    return {...base,operationId:row.operationId,status:row.status==='pending'?'archived':'restored'};
   case 'finishRecovery':
    expect(d).toMatchObject({token:ticket,confirmedUid:uid,operationId:row.operationId,confirmation:'確認補登',comment:'合成補登',policyVersion:base.policyVersion});
    ticket=null;
    row={...row,status:row.status==='pending'?'archived':'restored',recoveries:[{from:row.status,actorUid:'demo-admin',atMs:Date.now(),comment:d.comment}]};
    return row;
   default:throw Error('Unexpected action');
  }
 });
 await page.goto('/archive-test');
 const button=name=>page.getByRole('button',{name,exact:true}),click=name=>button(name).click();
 const dialog=page.getByRole('dialog');
 async function reopen(label){
  await click(label);await expect(page.locator('#iam-single')).toHaveCount(0);await click('封存與還原');
 }
 await click('封存與還原');await expect(dialog).toContainText('目前啟用');await click('我已核對影響，繼續');await reopen('取消');
 expect(actions).not.toContain('execute');
 await click('我已核對影響，繼續');
 await dialog.locator('input').fill('確認封存');
 await expect(button('封存此帳號')).toBeDisabled();
 await dialog.locator('select').selectOption({label:'網域錯誤'});
 await dialog.locator('textarea').fill('   ');await expect(button('封存此帳號')).toBeDisabled();
 await dialog.locator('textarea').fill('合成網域核對');await click('封存此帳號');
 await expect(dialog).toContainText('已封存。紀錄編號');const id=row.operationId;
 await reopen('關閉');await expect(dialog).toContainText('回到啟用狀態');await expect(dialog).toContainText(id);await expect(dialog).toContainText('合成網域核對');
 await click('開始還原');await reopen('取消');expect(actions).not.toContain('restore');
 await click('開始還原');await dialog.locator('input').fill('確認還原');
 await expect(button('還原此帳號')).toBeDisabled();
 await dialog.locator('textarea').fill('合成誤封存');await click('還原此帳號');
 await expect(dialog).toContainText('已還原至封存前狀態');await reopen('關閉');
 for(const text of [id,'合成誤封存','合成網域核對','已還原'])await expect(dialog).toContainText(text);
 await expect(button('重新預覽封存')).toBeVisible();
 const beforePreview=actions.length;
 await click('重新預覽封存');await expect(button('我已核對影響，繼續')).toBeVisible();
 expect(actions.slice(beforePreview)).toEqual(['preview']);
 await click('取消');expect(actions.filter(x=>['execute','restore'].includes(x))).toEqual(['execute','restore']);
 for(const status of ['pending','restoring']){
  row={...row,status,recoveries:[]};
  const start=actions.length;
  await click('封存與還原');await click('核對中斷狀態');
  await expect(button('確認補登結果')).toBeDisabled();
  await reopen('取消');await click('核對中斷狀態');
  await dialog.locator('input').fill('確認補登');
  await expect(button('確認補登結果')).toBeDisabled();
  await dialog.locator('textarea').fill('合成補登');
  await click('確認補登結果');
  await expect(dialog).toContainText(status==='pending'?'已補登封存結果':'已補登還原結果');
  await reopen('關閉');await expect(dialog).toContainText('合成補登');await click('取消');
  expect(actions.slice(start)).toEqual(['record','checkRecovery','record','checkRecovery','finishRecovery','record']);
 }
 expect(unexpected).toEqual([]);
});
