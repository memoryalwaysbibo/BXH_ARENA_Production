'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const runtime=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const {chromium}=require(runtime?runtime+'/playwright':'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const core=fs.readFileSync(__dirname+'/../modules/main-app/core.js','utf8');
  const begin=core.indexOf('let prestartRecoveryContext=null;'),end=core.indexOf('function canOpenAttendanceConflict()',begin);assert(begin>0&&end>begin);
  await page.route('http://localhost:9876/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><main></main>'}));
  await page.goto('http://localhost:9876/');
  await page.addScriptTag({content:fs.readFileSync(__dirname+'/../modules/main-app/prestart-recovery.js','utf8')});
  await page.addScriptTag({content:`
   var state={id:'room',cloudCode:'BXH-TEST12',archiveStatus:'ongoing',meta:{eventAuthority:'official',formatType:'single',battleMode:'individual'},bracketSize:4,matches:[{id:'old'}]};
   var userProfile={role:'admin',active:true},calls=[],toast='',modal=null,lose=true,committed=null;
   window.BXH_PRESTART_RECOVERY_ROOMS=['BXH-TEST12'];
   window.BXHExternalBracketImport={requireAdministrator:p=>{if(p.role!=='super_admin'||!p.active)throw Error('denied')}};
   window.cloudSync={prestartRecovery:async req=>{calls.push(req);if(req.action==='preview')return {ok:true,code:req.code,roomId:req.roomId,token:'a'.repeat(64),eligible:3,privateMatchCount:1,publicMatchCount:2,rosterRevision:4,qrRevision:2,details:{pairings:[{id:'<example>'}]}};
   if(req.action==='cancelUnusedDraw'){committed=req;if(lose){lose=false;throw Error('timeout')}return {ok:true,cancelled:true,drawId:'new',revision:2}}
   return {ok:true,verified:true,drawId:'new',revision:2};},
   readBracketFromServer:async()=>({ok:true,data:{...state,bracketSize:0,matches:[],bracketDraw:{id:'new',revision:2,cancelled:true}},publicData:{bracketSize:0,matches:[]}})};
   function currentAuthUid(){return 'super-fixture'} function bracketCommitController(){return {blocked:()=>false}}
   function esc(s){return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
   function showToast(s){toast=s;render()} function saveRecord(){return Promise.resolve()}
   function openModal(m){modal=m;render()}
   function renderPreservingScroll(){render()}
   function render(){document.querySelector('main').innerHTML=prestartAdminRecoveryButton()+(modal?'<section><h2>'+esc(modal.title)+'</h2>'+(modal.messageIsHtml?modal.message:'<p>'+esc(modal.message)+'</p>')+'<button id="confirm">'+esc(modal.confirmLabel)+'</button></section>':'')+'<p id="notice">'+esc(toast)+'</p>'}
   document.addEventListener('click',e=>{if(e.target.closest('[data-action="super-admin-recovery-transaction"]'))void openPrestartAdminTransaction();if(e.target.id==='confirm'){const m=modal;m.onConfirm();modal=null;render();}});
   ${core.slice(begin,end)}
   render();
  `});
  assert.equal(await page.locator('[data-action="super-admin-recovery-transaction"]').count(),0);
  await page.evaluate(()=>{userProfile.role='super_admin';render()});
  await page.getByRole('button',{name:'最高管理員｜緊急復原工具'}).click();
  await page.getByLabel('復原原因（至少 8 字元）').fill('Verified unused stale draw');
  assert.equal(await page.evaluate(()=>calls.length),1);
  await page.getByRole('button',{name:'確認備份並清除未使用抽籤'}).click();
  await page.getByText('復原尚未確認：timeout。',{exact:false}).waitFor();
  await page.evaluate(()=>{prestartRecoveryContext=null;render()});
  await page.getByRole('button',{name:'重新核對緊急復原'}).click();
  await page.getByRole('button',{name:'核對原操作'}).click();
  await page.getByText('緊急復原已讀回確認，可重新核對名單及抽籤').waitFor();
  assert.deepEqual(await page.evaluate(()=>calls.map(r=>r.action)),['preview','cancelUnusedDraw','cancelUnusedDraw','verify']);
  assert.equal(await page.evaluate(()=>calls[1].operationId===calls[2].operationId),true);
  assert.equal(await page.evaluate(()=>state.bracketSize),0);
  console.log('PASS actual recovery management UI: role gate, preview, reason, lost response, same-operation retry and readback');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
