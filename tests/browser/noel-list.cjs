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
      if(url.pathname.endsWith('/firebase-functions.js'))return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'export function getFunctions(){};export function httpsCallable(){return async p=>({data:{uid:"demo",skinOwned:true,skinPrice:10,balance:123,open:true,ok:true,wallet:{balance:123},today:{bySource:{}}}})}'});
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
window.fixture=(uid,role,checked,enabled=true)=>{
firebaseUser={uid};userProfile={role,equippedTitleId:'winter26_collector',active:true,realName:"示範",gameId:uid};
activeMode='player';currentRole='player';appPhase='player-center';playerActiveTab='home';syncEngagementIdentity();
engagementSnapshotUid=uid;engagementSnapshotFetchedAt=Date.now();engagementSnapshot={catalog:[{id:'winter26_collector',name:'聖夜典藏者',rarityTier:'legendary'}],earned:[{titleId:'winter26_collector'}],ok:true,settings:{titlesEnabled:true,dailyCheckInEnabled:enabled},checkIn:{checkedIn:checked,month:'2026-12',today:'2026-12-16',dates:[]},stats:{}};
render()
};fixture('demo','player',false)
})
const click=sel=>page.locator(sel).first().click({timeout:4500})
if(await page.locator('.welcome-close').count())await click('.welcome-close')
const art=page.locator('[data-card-title] .hc-art img')
await art.waitFor()
await art.evaluate(img=>img.decode())
assert.match(await page.evaluate(()=>renderPlayerTitleCenter(userProfile)),/TL-001/)
assert.deepEqual(await page.evaluate(()=>["gold","ice","winter26-glory","winter26-deer","winter26-frost","winter26-cookie"].map(window.BXHWorks.frame)),["FR-001","FR-002","FR-003","FR-004","FR-005","FR-006"])
const header=page.locator('.hunter-card')
const screen=async(name,el)=>{if(process.env.CAPTURE)await el.screenshot({path:'/tmp/'+name+width+'.png'})}
await screen('title',header)
assert.match(await art.evaluate(el=>getComputedStyle(el).filter),/winter26-title-alpha/)
for(const color of [[23,65,58],[79,28,82]]){
 await art.evaluate((el,c)=>el.parentElement.style.backgroundColor='rgb('+c.join(',')+')',color)
 const shot=await art.screenshot()
 const pixels=await page.evaluate(async src=>{
  const im=new Image();im.src='data:image/png;base64,'+src;await im.decode()
  const c=document.createElement('canvas');c.width=im.width;c.height=im.height
  const ctx=c.getContext('2d');ctx.drawImage(im,0,0)
  return [[.15,.06],[.85,.06],[.15,.94],[.85,.94]].map(([x,y])=>Array.from(ctx.getImageData(x*c.width,y*c.height,1,1).data).slice(0,3))
 },shot.toString('base64'))
 for(const sample of pixels)assert(sample.every((v,i)=>Math.abs(v-color[i])<=3),JSON.stringify({sample,color}))
}
await art.evaluate(el=>el.parentElement.style.removeProperty('background-color'))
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
await page.locator(noel).evaluate(el=>el.scrollIntoView({block:'center'}))
await page.waitForTimeout(400)
await screen('themes',page.locator('.account-theme-grid'))
await click('.account-theme-card[data-theme=blue]')
await open()
assert.equal(await page.locator(noel).getAttribute('aria-pressed'),'false')
await click(noel)
await click('[data-pick=own]')
assert.equal(await page.evaluate(()=>document.documentElement.dataset.bxhTheme),'noel')
await open()
assert.equal(await page.locator('.account-theme-card.is-active').count(),1)
assert.equal(await page.locator(noel).getAttribute('aria-pressed'),'true')
assert.match(await page.evaluate(()=>Wishes.entry()),/SK-012/)
await page.evaluate(()=>{window.BXHWorks=undefined;BXHPlayerCard.avatar()})
assert.match(await page.evaluate(()=>Wishes.entry()),/聖夜星願/)
assert.equal(await page.locator('dialog[open] [data-frame=gold]').innerText(),'曜金框')
assert.deepEqual(errors,[])
console.log('PASS',width)
}finally{await page.close()}}
;(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{for(const width of (process.argv.length>2?process.argv.slice(2).map(Number):[320,390,430,1280]))await verify(browser,width)}
finally{await browser.close()}})()
