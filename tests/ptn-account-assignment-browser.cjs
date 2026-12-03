'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,expect}=require('@playwright/test');
const root=path.resolve(__dirname,'..');
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.match(index,/window\.BXH_PTN_DIRECT_ASSIGNMENT_V1\s*=\s*true/);
const css=[...index.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"?]+)[^"]*"/g)].map(x=>x[1]).filter(p=>!/^https?:|^\/\//.test(p)&&fs.existsSync(path.join(root,p))).map(p=>fs.readFileSync(path.join(root,p),'utf8')).join('\n');
const core=fs.readFileSync(path.join(root,'modules/main-app/core.js'),'utf8');
const block=core.split('// PTN_DIRECT_ASSIGNMENT_BEGIN')[1].split('// PTN_DIRECT_ASSIGNMENT_END')[0];
const start=core.indexOf('if(action==="ptn-assign-account"||action==="ptn-revoke-account"){');
const end=core.indexOf('if(action==="save-partner-grant"||action==="partner-revoke-legacy"){',start);
assert(start>=0&&end>start);
async function run(browser,width){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('**/*',route=>route.request().url()==='https://ptn.fixture.invalid/'?route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><body><main id="surface"></main><div id="confirm"></div></body></html>'}):route.abort());
  await page.goto('https://ptn.fixture.invalid/');
  await page.addStyleTag({content:css});
  await page.evaluate(()=>{
   window.BXH_PTN_DIRECT_ASSIGNMENT_V1=true;window.actor='admin-demo';window.superAdmin=true;
   window.accountMgmtUsers=[{uid:'player-demo',role:'player',active:true,name:'測試合作方'}];window.calls=[];
   window.esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
   window.accountPrimaryName=u=>u.name;window.currentAuthUid=()=>window.actor;window.isSuperAdmin=()=>window.superAdmin;
   window.managedAccountControl=(selector,uid)=>Array.from(document.querySelectorAll(selector)).find(x=>x.dataset.uid===uid);
   window.showToast=message=>{window.lastToast=message;};
   window.openModal=options=>{const b=document.createElement('button');b.textContent='確認操作';b.onclick=async()=>{await options.onConfirm();b.remove()};document.getElementById('confirm').replaceChildren(b)};
   window.changeSingleManagedAccount=async(uid,patch)=>{
    window.calls.push({uid,patch});const user=window.accountMgmtUsers[0],r=patch.ptnAssignment;
    if(r.action==='assign')user.partnerOrganizer={status:'active',scope:'manual',plan:'PTN',organizationId:'PTN-'+'A'.repeat(32),organizationName:r.organizationName,assignmentVersion:1,assignmentRevision:r.expectedRevision+1,startsAtMs:Date.now()-100,expiresAt:r.expiresAt,expiresAtMs:r.expiresAt};
    else user.partnerOrganizer={...user.partnerOrganizer,status:'revoked',assignmentRevision:r.expectedRevision+1};
    window.render();
   };
  });
  await page.addScriptTag({path:path.join(root,'partner-organizer-ui.js')});
  await page.addScriptTag({content:block+'\nwindow.handle=async(action,target)=>{'+core.slice(start,end)+'};window.render=()=>{document.querySelector("#surface").innerHTML=renderPtnAssignmentCard(accountMgmtUsers[0]);};document.querySelector("#surface").addEventListener("click",e=>{const b=e.target.closest("button[data-action]");if(b)window.handle(b.dataset.action,b)});window.render();'});
  await expect(page.getByRole('button',{name:'指派 PTN 身分'})).toBeVisible();
  await expect(page.locator('.partner-contract-plan')).toHaveCount(0);
  await page.locator('.ptn-assign-name').fill('測試合作方');
  await page.locator('.ptn-assign-expiry').fill('2099-01-02');
  await page.getByRole('button',{name:'指派 PTN 身分'}).click();
  assert.equal(await page.evaluate(()=>calls.length),0);
  await page.getByRole('button',{name:'確認操作'}).click();
  await expect(page.getByRole('button',{name:'撤銷 PTN 資格'})).toBeVisible();
  assert.equal(await page.evaluate(()=>calls[0].patch.ptnAssignment.action),'assign');
  await page.getByRole('button',{name:'撤銷 PTN 資格'}).click();
  await page.getByRole('button',{name:'確認操作'}).click();
  await expect(page.getByRole('button',{name:'指派 PTN 身分'})).toBeVisible();
  assert.equal(await page.evaluate(()=>calls[1].patch.ptnAssignment.action),'revoke');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.evaluate(()=>{accountMgmtUsers[0].partnerOrganizer={status:'active',scope:'contract',orderCode:'synthetic-old'};window.render()});
  await expect(page.getByRole('button',{name:'指派 PTN 身分'})).toHaveCount(0);
  await expect(page.getByText(/既有授權待核對|既有 PTN 資格已開通/)).toBeVisible();
  assert.deepEqual(errors,[]);
 }finally{await page.close()}
}
(async()=>{const browser=await chromium.launch({headless:true});try{for(const width of [1440,390,320])await run(browser,width)}finally{await browser.close()}console.log('PASS PTN synthetic browser acceptance: 1440,390,320')})().catch(e=>{console.error(e);process.exitCode=1});
