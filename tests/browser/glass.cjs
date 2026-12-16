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
    await page.clock.setFixedTime(new Date('2026-12-24T10:00:00Z'))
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
const slider=page.locator('#bxh-glass-range')
const menu=async()=>{
 if(!await page.locator('.pm-overlay').count())await click('.account-badge')
 if(!await slider.count())await click('[data-action=toggle-account-theme]')
 await slider.waitFor()
}
const alpha=()=>page.evaluate(()=>document.documentElement.style.getPropertyValue('--bxh-glass-alpha'))
const screen=async name=>{if(process.env.CAPTURE)await page.screenshot({path:'/tmp/'+name+width+'.png',scale:'css'})}
await page.evaluate(()=>{
 publicTournamentsFreshness='server'
 publicTournamentsCache=Array.from({length:3},(_,i)=>({code:'BXH-GLASS'+i,visibility:'public',publishedAt:Date.now(),name:'聖誕交流賽',location:'台北',capacity:32,registeredCount:28}))
 lobbySectionExpanded.waiting=false
 render()
})
const scene=()=>page.evaluate(()=>{
 const main=document.querySelector('.player-main'),css=getComputedStyle(main)
 return [css.backgroundSize,css.backgroundPosition,main.offsetHeight,document.body.scrollWidth]
})
await page.waitForTimeout(400)
const before=await scene()
await click('[data-section=waiting]')
await page.waitForTimeout(400)
const after=await scene()
console.log(width,before,after)
assert.deepEqual(after.slice(0,2),before.slice(0,2))
assert(after[2]>before[2])
assert.equal(after[3],width)
await page.evaluate(()=>window.scrollTo(0,0))
await screen('lobby')
if(width===390){
 const layers=()=>page.evaluate(()=>[...document.querySelectorAll('.noel-flurry')].map(el=>{
  const css=getComputedStyle(el,'::after')
  return [css.animationName,css.animationIterationCount,getComputedStyle(el).pointerEvents,el.clientHeight>0]
 }))
 const layer=['noel-snowfall','infinite','none',true]
 assert.deepEqual(await layers(),[layer,layer])
 const bg=()=>page.locator('.mood-window').evaluate(el=>getComputedStyle(el).backgroundImage)
 assert((await bg()).includes('rgb(130, 32, 57)'))
 await page.emulateMedia({reducedMotion:'reduce'})
 assert((await layers()).every(([animation])=>animation==='none'))
 await page.emulateMedia({reducedMotion:'no-preference'})
 await page.evaluate(()=>applyInterfaceTheme('blue',false))
 assert((await layers()).every(([animation])=>animation==='none'))
 assert(!(await bg()).includes('rgb(130, 32, 57)'))
 await page.evaluate(()=>applyInterfaceTheme('gold',false))
}
await menu()
assert.equal(await slider.inputValue(),'50')
const qr=()=>page.locator('.player-qr-checkin-button').first().evaluate(el=>getComputedStyle(el).background)
const beforeQR=await qr()
await slider.scrollIntoViewIfNeeded()
const bounds=await slider.boundingBox()
await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2)
await page.mouse.down()
await page.mouse.move(bounds.x+bounds.width*.8,bounds.y+bounds.height/2,{steps:6})
assert(Number(await slider.inputValue())>70)
assert.equal(await page.evaluate(()=>localStorage.getItem('bxh.glass.v1.demo.noel')),null)
await page.mouse.up()
assert.equal(await page.evaluate(()=>localStorage.getItem('bxh.glass.v1.demo.noel')),await slider.inputValue())
await click('[data-glass-value="70"]')
assert.equal(await alpha(),'0.3')
await screen('menu')
await slider.press('ArrowLeft')
assert.equal(await slider.inputValue(),'65')
assert.equal(await alpha(),'0.35')
await slider.press('End')
assert.equal(await alpha(),'0')
assert.equal(await qr(),beforeQR)
await page.waitForTimeout(350)
const fills=await page.evaluate(()=>['.hunter-card','.mood-station','.lobby-section','.lobby-v12-card','.pm-overlay .account-menu'].map(sel=>{
 const css=getComputedStyle(document.querySelector(sel))
 return [sel,css.backgroundColor,css.opacity]
}))

for(const [name,color,opacity] of fills){assert(color.endsWith(', 0)'),name+' '+color);assert.equal(opacity,'1')}
await slider.press('Home')
assert.equal(await alpha(),'1')
await click('[data-glass-value="30"]')
await click('.account-theme-card[data-theme=blue]')
await menu()
assert.equal(await slider.inputValue(),'50')
await click('[data-glass-value="70"]')
await page.evaluate(()=>fixture('other','player',false))
if(await page.locator(".welcome-close").count())await click(".welcome-close")
await menu()
assert.equal(await slider.inputValue(),'50')
await page.reload()
await page.waitForFunction(()=>typeof render==='function')
await page.evaluate(()=>{
 firebaseUser={uid:'demo'};userProfile={role:'player',active:true,gameId:'demo'}
 activeMode='player';currentRole='player';appPhase='player-center';playerActiveTab='home';syncEngagementIdentity()
 restoreAccountInterfaceTheme('demo',userProfile);render()
})
if(await page.locator(".welcome-close").count())await click(".welcome-close")
await menu()
assert.equal(await slider.inputValue(),'70')
assert.equal(await page.evaluate(()=>localStorage.getItem('bxh.glass.v1.demo.noel')),'30')
await click('[data-glass-value=reset]')
assert.equal(await slider.inputValue(),'50')
assert.deepEqual(errors,[])
console.log('PASS',width)
}finally{await page.close()}}
;(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{for(const width of (process.argv.length>2?process.argv.slice(2).map(Number):[320,390,430,1280]))await verify(browser,width)}
finally{await browser.close()}})()
