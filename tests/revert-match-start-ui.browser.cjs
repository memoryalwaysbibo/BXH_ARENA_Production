'use strict';
const { chromium }=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {buttonHtml,remakeDialog}=require('../modules/main-app/revert-match-start.js');
const css=fs.readFileSync(path.join(__dirname,'../modules/main-css/core-competition.css'),'utf8');
const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
const modalStart=core.indexOf('function renderModal()'),modalEnd=core.indexOf('\nfunction openModal(',modalStart);
const modalHtml=()=>require('node:vm').runInNewContext(core.slice(modalStart,modalEnd)+'\nrenderModal()',{
 pendingModal:{...remakeDialog},esc:v=>String(v??'').replace(/[&<>"']/g,'')
});
const active={status:'live',verifiedRoom:true,authorized:true,scoreEvidence:'clear'};
function panel(input){
 return `<div class="panel"><div class="panel-title">對戰表</div><div class="grid grid-3" style="margin-bottom:14px"><div class="stat-box"><div class="label">對戰形式</div><div class="value small">個人戰</div></div><div class="stat-box"><div class="label">賽事制度</div><div class="value small">單淘汰賽</div></div><div class="stat-box"><div class="label">對戰表</div><div class="value small">已產生</div></div></div><div class="btn-row"><button class="btn btn-ghost" disabled>重新抽籤</button><span class="badge badge-neon">🟡 比賽中</span>${buttonHtml(input)}</div></div>`;
}
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  for(const width of [360,768,1280]){
   await page.setViewportSize({width,height:800});
   await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style><main style="padding:8px">'+panel(active)+'</main>');
   const row=await page.locator('.btn-row').evaluate(el=>Array.from(el.children).map(n=>({text:n.textContent,x:n.getBoundingClientRect().x,right:n.getBoundingClientRect().right,y:n.getBoundingClientRect().y,color:getComputedStyle(n).color,border:getComputedStyle(n).borderColor})));
   assert.deepEqual(row.map(x=>x.text),['重新抽籤','🟡 比賽中','撤銷開賽']);
   assert(row.every(x=>x.x>=0&&x.right<=width));assert.equal(row[2].color,row[2].border);
   assert(await page.getByRole('button',{name:'重新抽籤'}).isDisabled());
   assert(await page.getByRole('button',{name:'撤銷開賽'}).isEnabled());
   if(process.env.REVERT_SCREENSHOT_DIR){fs.mkdirSync(process.env.REVERT_SCREENSHOT_DIR,{recursive:true});await page.locator('.panel').screenshot({path:path.join(process.env.REVERT_SCREENSHOT_DIR,'revert-'+width+'.png')});}
   await page.setContent('<style>'+css+'</style>'+panel({...active,scoreEvidence:'recorded'}));
   const locked=page.getByRole('button',{name:/撤銷開賽/});assert(await locked.isDisabled());assert.match(await locked.getAttribute('title'),/已有比賽紀錄/);
   const remakable={...active,scoreEvidence:'recorded',remakeAuthorized:true,remakeVerified:true,settlementEvidence:'unsettled'};
   await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style>'+panel(remakable)+modalHtml());
   const dialog=page.getByRole('dialog');
   assert(await dialog.getByRole('heading',{name:remakeDialog.title}).isVisible());
   assert(await dialog.getByRole('button',{name:'保留既有賽果'}).isVisible());
   const confirm=dialog.getByRole('button',{name:'確認重製賽果'});assert(await confirm.isEnabled());
   assert.match(await confirm.getAttribute('class'),/btn-danger-solid/);
   const rect=await dialog.locator('.modal-box').boundingBox();assert(rect.x>=0&&rect.x+rect.width<=width);
   if(process.env.REVERT_SCREENSHOT_DIR)await dialog.locator('.modal-box').screenshot({path:path.join(process.env.REVERT_SCREENSHOT_DIR,'remake-'+width+'.png')});
   console.log('PASS isolated bracket UI and actual generic remake dialog '+width+'px');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
