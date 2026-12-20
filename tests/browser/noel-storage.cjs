'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

// Serve the real entry point and its local assets. The browser has no network
// access to Firebase: all accounts and replies are synthetic.
const root = path.resolve(__dirname,'../..');
const base = 'https://arena.test';
async function verify(browser, width, mode) {
  const page = await browser.newPage({ deviceScaleFactor:2, viewport: {width, height: 900}, serviceWorkers: 'block'});
  try {
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if(url.pathname.endsWith('/firebase-app.js'))return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'export function getApps(){return [{}]}'});
      if(url.pathname.endsWith('/firebase-functions.js'))return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'export function getFunctions(){};export function httpsCallable(){return async p=>(window.actions.push(p.action),{data:{uid:window.testUID,skinOwned:window.owned,skinPrice:10,balance:123,open:true,ok:true,wallet:{balance:123},today:{bySource:{}}}})}'});
      if (url.origin !== base) return route.abort();
      const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep)) return route.abort();
      try { await route.fulfill({path: file}); }
      catch { await route.abort(); }
    });
    await page.clock.setFixedTime(new Date('2026-12-24T10:00:00Z'))
    await page.goto(base);
    await page.waitForFunction(() => typeof render === 'function' && typeof BXHCommerce === 'object');
    page.setDefaultTimeout(4000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
await page.evaluate(()=>{
window.actions=[];window.owned=true;
window.fixture=(uid,role,checked,enabled=true)=>{
window.testUID=uid;firebaseUser={uid};userProfile={role,equippedTitleId:'winter26_collector',active:true,realName:"示範",gameId:uid};
activeMode='player';currentRole='player';appPhase='player-center';playerActiveTab='home';syncEngagementIdentity();
engagementSnapshotUid=uid;engagementSnapshotFetchedAt=Date.now();engagementSnapshot={catalog:[{id:'winter26_collector',name:'聖夜典藏者',rarityTier:'legendary'}],earned:[{titleId:'winter26_collector'}],ok:true,settings:{titlesEnabled:true,dailyCheckInEnabled:enabled},checkIn:{checkedIn:checked,month:'2026-12',today:'2026-12-16',dates:[]},stats:{}};
render()
};fixture('demo','player',false)
})
const click=sel=>page.locator(sel).first().click({timeout:4500})
if(await page.locator('.welcome-close').count())await click('.welcome-close')
const open=async()=>{
 if(!await page.locator('.pm-overlay').count())await click('.account-badge')
 if(!await page.locator('.account-theme-grid').count())await click('[data-action=toggle-account-theme]')
}
const noel='.account-theme-grid .account-theme-card[data-theme=noel]'
await open()
assert.equal(await page.locator(noel).count(),1)
assert.match(await page.locator(noel).innerText(),/SK-012/)
assert.match(await page.locator('.account-theme-card[data-theme=blue]').innerText(),/SK-002/)
assert.equal(await page.locator(noel).getAttribute('aria-pressed'),'true')
await click('.account-theme-card[data-theme=blue]')
await open()
await page.evaluate(mode=>{
 const key='bxh.noel26.mode.demo';
 if(mode==='quota'){
  localStorage.removeItem(key);
  let n=0;
  for(const length of [100000,1000,50,1]){
   try{for(let i=0;i<140;i++)localStorage.setItem('q'+n++,'X'.repeat(length))}
   catch(e){if(e.name!=='QuotaExceededError')throw e}
  }
 }
 const write=Storage.prototype.setItem,read=Storage.prototype.getItem;
 window.restore=()=>{Storage.prototype.setItem=write;Storage.prototype.getItem=read};
 Storage.prototype.setItem=function(k,v){
  if(k===key&&mode==='silent')return;
  if(k===key&&['blocked','denied'].includes(mode))throw new DOMException('Blocked','SecurityError');
  return write.call(this,k,v);
 };
 if(mode==='blocked')Storage.prototype.getItem=function(k){
  if(k===key)throw new DOMException('Blocked','SecurityError');
  return read.call(this,k);
 };
 window.actions.length=0;
},mode)
const pick=async choice=>{
 await open()
 await click(noel)
 await click('[data-pick='+choice+']')
 await page.waitForSelector('.nw-dialog',{state:'detached'})
}
const theme=()=>page.evaluate(()=>document.documentElement.dataset.bxhTheme)
const calls=()=>page.evaluate(()=>actions.filter(a=>a?.startsWith('winter26')))
await pick('own')
assert.equal(await theme(),'noel')
const toast=await page.locator('#toast-root').textContent()
if(mode==='ok')assert.doesNotMatch(toast,/本次已套用/)
else assert.match(toast,mode==='quota'?/網站儲存空間不足/:mode==='silent'?/無法儲存偏好/:/瀏覽器限制網站儲存/)
await page.evaluate(()=>{render();syncInterfaceThemeVisibility();document.dispatchEvent(new Event('visibilitychange'))})
assert.equal(await theme(),'noel')
assert.deepEqual(await calls(),['winter26Status'])
await pick('off')
assert.equal(await theme(),'blue')
await pick('auto')
assert.equal(await theme(),'noel')
await pick('own')
assert.deepEqual(await calls(),Array(4).fill('winter26Status'))
await page.evaluate(()=>restore())
const stored=await page.evaluate(()=>localStorage.getItem('bxh.noel26.mode.demo'))
assert.equal(stored,mode==='quota'?null:mode==='ok'?'own':'off')
// No trial entitlement now. A second account must never inherit the first account's choice.
await page.clock.setFixedTime(new Date('2027-01-02T10:00:00Z'))
assert.equal(await theme(),'noel')
await page.evaluate(()=>{
 window.owned=false;accountMenuOpen=false;fixture('other','player',false)
 syncInterfaceThemeVisibility()
})
assert.notEqual(await theme(),'noel')
if(await page.locator('.welcome-close').count())await click('.welcome-close')
await open()
await click(noel)
await page.locator('[data-buy]').waitFor()
assert.equal(await page.locator('[data-pick=own]').count(),0)
await click('[data-pick=auto]')
assert.notEqual(await theme(),'noel')
assert.deepEqual(await calls(),Array(5).fill('winter26Status'))
if(mode!=='ok'){
 await page.evaluate(()=>{window.owned=true;fixture('demo','player',false);syncInterfaceThemeVisibility()})
 assert.notEqual(await theme(),'noel')
}
assert.deepEqual(errors,[])
console.log('PASS',mode)
}finally{await page.close()}}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
 try{for(const mode of ['ok','quota','denied','blocked','silent'])await verify(browser,390,mode)}
 finally{await browser.close()}
})()
