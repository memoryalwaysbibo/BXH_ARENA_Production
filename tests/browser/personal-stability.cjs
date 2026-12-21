'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

// Serve the real entry point and its local assets. The browser has no network
// access to Firebase: all accounts and replies are synthetic.
const root = path.resolve(__dirname, '..','..');
const base = 'https://arena.test';
async function verify(browser, width) {
  const page = await browser.newPage({ deviceScaleFactor:2, viewport: {width, height: 900}, serviceWorkers: 'block'});
  try {
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if(url.pathname.endsWith('/firebase-app.js'))return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'export function getApps(){return [{}]}'});
      if(url.pathname.endsWith('/firebase-functions.js'))return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'export function getFunctions(){};export function httpsCallable(){return async p=>({data:{ok:true,wallet:{balance:123},today:{bySource:{}}}})}'});
      if (url.origin !== base) return route.abort();
      const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep)) return route.abort();
      try { await route.fulfill({path: file}); }
      catch { await route.abort(); }
    });
    // This suite checks the standard 55px logo and picker outside the seasonal trial.
    await page.clock.setFixedTime(new Date('2026-12-18T04:00:00Z'))
    await page.goto(base);
    await page.waitForFunction(() => typeof render === 'function' && typeof BXHCommerce === 'object');
    page.setDefaultTimeout(4000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
await page.evaluate(()=>{
window.fixture=(uid,role,checked,enabled=true)=>{
firebaseUser={uid};userProfile={role,active:true,realName:"示範",gameId:uid};
activeMode='player';currentRole='player';appPhase='player-center';playerActiveTab='home';syncEngagementIdentity();
engagementSnapshotUid=uid;engagementSnapshotFetchedAt=Date.now();engagementSnapshot={ok:true,settings:{dailyCheckInEnabled:enabled},checkIn:{checkedIn:checked,month:'2026-12',today:'2026-12-16',dates:[]},stats:{}};
render()
};fixture('demo','player',false)
})
const click=sel=>page.locator(sel).first().click({timeout:4500})
if(await page.locator(".welcome-close").count())await click(".welcome-close")
const check=async label=>{
assert.equal(await page.locator('header.topbar button.logo-wrap[data-action=header-refresh]').count(),1)
await page.waitForTimeout(120)
const stats=await page.evaluate(()=>{
const root=document.querySelector('#app'),selector='main',start=root.querySelector(selector),top=root.querySelector('header');
const search=document.querySelector('#account-mgmt-search');if(search){search.focus();search.value='測試';search.setSelectionRange(1,1)}
let n=0,h=0;const t=performance.now()
for(let i=0;i<10;i++){const old=root.querySelector(selector);render();if(!old?.isConnected)n++;if(!top?.isConnected)h++}
return {n,h,ms:Math.round((performance.now()-t)*10)/10,focus:search?document.activeElement===search:null,phase:appPhase,tab:playerActiveTab};
});console.log(width,label,JSON.stringify(stats));assert.equal(stats.n,0);assert.equal(stats.h,0);if(label==="accounts")assert(stats.focus)
}
for(const tab of ['profile','orders','raffles','items','cards','checkin']){
await click('.account-badge')
await click('.account-menu '+(tab==='checkin'?'[data-action=account-open-checkin]':'[data-tab='+tab+']'))
await check(tab)
assert.equal(await page.evaluate(()=>playerActiveTab),tab)
await click('[data-action=personal-back]')
assert(await page.locator('.pm-grid').first().isVisible())
assert(await page.locator('.pm-grid [data-action=switch-to-admin-mode]').isDisabled())
assert.equal(await page.locator('.pm-grid button').first().textContent(),'我的資料')
await click('.pm-name button')
}
for(const role of ['staff','admin','super_admin']){
 await page.evaluate(role=>{
  fixture(role,role,true);currentRole='admin';activeMode='admin';appPhase='app';activeTab='live';render();
 },role)
 if(await page.locator(".welcome-close").count())await click(".welcome-close")
 await click('.account-badge')
 assert.equal(await page.locator('.pm-grid').first().locator('button').first().textContent(),'切換至玩家模式')
 assert.equal(await page.locator('[data-action=open-account-management]').count(),role==='super_admin'?1:0)
 assert.equal(await page.locator('.pm-daily.done').count(),1)
 assert.equal(await page.locator('.hunter-card').count(),1)
 assert.equal(await page.evaluate(()=>document.querySelector('.logo-wrap').offsetWidth),55)
 assert(await page.locator('#bxh-management-v2-nav button').count()>0)
 await click('.pm-daily')
 await click('[data-action=personal-back]')
 assert(await page.evaluate(()=>accountMenuOpen&&currentRole==='admin'&&activeMode==='admin'))
 await click('.pm-name button')
}
await page.evaluate(()=>{
fixture('boss','super_admin',false);currentRole='admin';activeMode='admin';appPhase='app';activeTab='live';accountMenuOpen=false;
const d=accountDirectoryContext();d.summary={};d.summaryAt=Date.now();render()
})
// Exercise the shipped picker, including restricted skins on the synthetic owner.
if(width===390){
 await click('.account-badge')
 const themes=await page.evaluate(()=>BXH_INTERFACE_THEME_OPTIONS.map(t=>t.id))
 let size
 for(const theme of [...themes,themes[0]]){
  await click('[data-action=toggle-account-theme]')
  await click('.account-theme-card[data-theme="'+theme+'"]')
  await page.waitForFunction(id=>document.documentElement.dataset.bxhTheme===id,theme)
  const menu=await page.evaluate(()=>{
   const css=sel=>getComputedStyle(document.querySelector(sel))
   const accent=css('html').getPropertyValue('--accent-rgb').replace(/\s/g,'').split(',').join(', ')
   const dialog=css('.pm-overlay .account-menu')
   return {accent,border:dialog.borderColor,background:dialog.backgroundImage,
     grid:css('.pm-grid button').borderColor,mode:css('.pm-switch').borderColor,
     icon:css('.pm-grid svg').color,sync:css('.pm-sync button').color,
     size:[dialog.width,dialog.height]}
  })
  console.log(theme,menu.accent,menu.border,menu.icon,menu.size)
  for(const key of ['border','background','grid','mode'])assert(menu[key].includes(menu.accent),theme+' '+key+' '+menu[key])
  assert.equal(menu.icon,menu.sync)
  size??=menu.size
  assert.deepEqual(menu.size,size)
  if(process.env.CAPTURE)await page.screenshot({path:'/tmp/menu-'+theme+'.png',scale:'css'})
  await click('[data-action=open-account-management]')
  const colors=await page.evaluate(()=>['.account-overview-grid','#ac-create','[data-partner-review-panel]'].map(sel=>getComputedStyle(document.querySelector(sel)).borderColor))
  colors.forEach(color=>assert(color.includes(menu.accent),theme+' '+color))
  await click('.ac-home')
 }
 await click('.pm-name button')
}
await click('.account-badge');await click('[data-action=open-account-management]');await check('accounts')
await click('[data-action=account-create-open]')
await page.fill('#mgmt-new-displayname','測試')
await page.evaluate(()=>render())
assert.equal(await page.inputValue('#mgmt-new-displayname'),'測試')
await click('[data-action=create-managed-user-submit]')
assert(await page.locator('#ac-create [role=alert]').isVisible())
await click('[data-action=account-create-close]')
await page.waitForFunction(()=>document.querySelector('#mgmt-new-displayname').value==='')

await click('[data-action=account-filter-toggle]')
assert(await page.locator('.account-filter-toolbar').isVisible())
await click('[data-action=account-filter-toggle]')
await page.evaluate(()=>{
window.originalNav=document.querySelector('.super-admin-management-tabs')
window.originalSearch=document.querySelector('#account-mgmt-search')
window.cloudAuth={getManagedAccountSummary:async()=>({total:42}),queryManagedAccounts:async()=>({users:[],truncated:false})}
})
await click('[data-action=account-summary-refresh]')
assert(await page.evaluate(()=>originalSearch.isConnected))
await page.focus('#account-mgmt-search')
await page.keyboard.press('Enter')
await page.waitForTimeout(90)
assert(await page.evaluate(()=>document.activeElement.id==='account-mgmt-search'&&document.activeElement.value==='測試'&&originalNav.isConnected))

await page.evaluate(()=>{
 window.cloudAuth.queryManagedAccounts=async()=>({users:[{uid:'test-1',email:'example-long-name-for-testing@example.invalid',role:'player',realName:'示範玩家',gameId:'合成玩家',active:true}],truncated:false})
})
await page.fill('#account-mgmt-search','')
await page.selectOption('#ac-role','player')
await page.waitForSelector('.account-user-card')
if(process.env.CAPTURE)await page.screenshot({path:'/tmp/dir'+width+'.png',scale:'css'})
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
assert.equal(await page.locator('#batch-role').count(),0)
await click('.account-batch-checkbox')
assert.equal(await page.locator('#batch-role').count(),1)
await click('[data-action=account-batch-clear]')
assert.equal(await page.locator('#batch-role').count(),0)
for(const pageName of ['checkin','titles']){await click('[data-action=super-admin-page][data-page='+pageName+']');await check('admin-'+pageName)}
await click('[data-action=super-admin-page][data-page=accounts]')
assert.equal(await page.inputValue('#ac-role'),'player')
assert.equal(await page.locator('.account-user-card').count(),1)
assert(await page.evaluate(()=>originalNav.isConnected))
await click('.ac-home')
assert(await page.evaluate(()=>accountMenuOpen&&appPhase==='app'&&currentRole==='admin'))
if(process.env.CAPTURE)await page.screenshot({path:'/tmp/pm'+width+'.png',scale:'css'})
await click('.account-menu [data-action=account-change-password]')
await page.fill('#cp-new','synthetic')
assert(await page.evaluate(()=>{const f=document.querySelector('#cp-new');render();return f.isConnected&&f.value==='synthetic'}))
assert(await page.evaluate(()=>{const f=document.querySelector('#cp-new');fixture('new','player',false);return !f.isConnected&&!document.querySelector('#cp-new')}))
await page.evaluate(()=>{accountMenuOpen=false;fixture('left','super_admin',true)})
if(await page.locator('.welcome-close').count())await click('.welcome-close')
await click('.account-badge')
const tiles=page.locator('.pm-grid').first().locator('button')
assert.deepEqual(await tiles.allTextContents(),['切換至高管模式','我的資料','我的訂單','我的抽獎','我的道具','我的卡冊'])
const layout=await tiles.evaluateAll(nodes=>nodes.map(n=>{const {x,y}=n.getBoundingClientRect();return {x,y}}))
assert(layout[0].x<layout[1].x&&layout[0].y===layout[1].y&&layout[0].x===layout[3].x&&layout[0].y<layout[3].y)
if(process.env.CAPTURE){
 const box=await page.locator('.pm-grid').first().boundingBox()
 await page.screenshot({clip:{x:box.x-3,y:box.y-3,width:box.width+6,height:box.height+6},path:'/tmp/menu-position-'+width+'.png'})
}
const switchBox=await tiles.first().boundingBox()
const switchAtSamePosition=()=>page.mouse.click(switchBox.x+switchBox.width/2,switchBox.y+switchBox.height/2)
await switchAtSamePosition()
await page.waitForFunction(()=>currentRole==='admin'&&activeMode==='admin'&&appPhase==='app'&&activeTab==='management')
await click('.account-badge')
assert.deepEqual(await tiles.allTextContents(),['切換至玩家模式','我的資料','我的訂單','我的抽獎','我的道具','我的卡冊'])
await switchAtSamePosition()
await page.waitForFunction(()=>currentRole==='player'&&activeMode==='player'&&appPhase==='player-center')
assert.deepEqual(errors,[]);console.log('PASS',width)
}finally{await page.close()}}
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});try{await Promise.all((process.argv.length>2?process.argv.slice(2):[320,390,430]).map(w=>verify(b,+w)))}finally{await b.close()}})()
