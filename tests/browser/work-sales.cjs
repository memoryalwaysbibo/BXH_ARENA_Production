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
      if(url.pathname.endsWith('/firebase-functions.js'))return route.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'export function getFunctions(){};export function httpsCallable(){return async p=>p.action==="winter26Sales"?window.query(p):({data:{uid:"demo",skinOwned:true,skinPrice:10,balance:123,open:true,ok:true,wallet:{balance:123},today:{bySource:{}}}})}'});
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
 const report={asOf:'2026-12-24T02:00:00Z',buyers:9,completeSets:1,malformed:0,
  rows:['聖夜星願','聖誕榮耀','黑曜聖鹿','冰霜王冠','薑餅奇緣'].map((name,i)=>{
   const price=i?500:10,sold=6-i;
   return {name,code:i?'FR-00'+(2+i):'SK-012',sold,price,points:price*sold,unverified:0};
  }),reward:{code:'TL-001',name:'聖夜典藏者',granted:1}};
 window.calls=[];
 window.query=async p=>{calls.push(p);return {data:{ok:true,report}}};
 window.actor=(role,uid)=>{
  firebaseUser={uid};userProfile={role,active:true,realName:'示範',gameId:uid};
  activeMode='admin';currentRole='admin';appPhase='app';activeTab='live';syncEngagementIdentity();
  accountMenuOpen=false;render();
 };
 window.engagementService.commerce=async()=>({ok:true,orders:[]});
 actor('super_admin','boss');
});
const click=sel=>page.locator(sel).first().click();
if(await page.locator('.welcome-close').count())await click('.welcome-close');
await click('[data-management-v2-group=commerce]');await click('[data-management-v2-tab=commerce-admin]');
const sales='[data-action=commerce-admin-zone][data-id=sales]',read='[data-action=commerce-sales-read]';
await click(sales);
await page.waitForSelector(read);
assert.equal(await page.evaluate(()=>calls.length),0);
await click(read);
await page.waitForSelector('.ws-grant');
assert.deepEqual(await page.evaluate(()=>calls),[{action:'winter26Sales',expectedUid:'boss'}]);
assert.match(await page.locator('.ws-stats').innerText(),/7,060/);
assert.equal(await page.locator('.work-sales').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1),true);
if(process.env.CAPTURE)await page.locator('.work-sales header small').evaluate(el=>el.textContent='2026 聖誕系列 · 模擬資料');
if(process.env.CAPTURE)await page.screenshot({fullPage:true,clip:await page.locator('.work-sales').evaluate(e=>{const b=e.getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,width:b.width,height:b.height}}),path:'/tmp/sales'+width+'.png'});
await page.evaluate(()=>{window.saved=query;window.query=async()=>{throw Error('offline')}});
await click(read);
await page.waitForSelector('.work-sales [role=alert]');
assert.equal(await page.locator('.ws-grant').count(),0);
await page.evaluate(()=>{window.query=p=>new Promise(resolve=>window.finish=()=>resolve(saved(p)))});
await click(read);
await page.waitForFunction(()=>!!window.finish);
await page.evaluate(()=>{actor('super_admin','second');activeTab='commerce-admin';render();finish()});
await click(sales);
assert.equal(await page.locator('.ws-grant').count(),0);
for(const role of ['staff','admin','player']){
 assert(await page.evaluate(role=>{actor(role,role);return !BXHCommerce.adminPage().includes('作品銷售統計')},role));
}
assert.deepEqual(errors,[]);
console.log('PASS',width);
}finally{await page.close()}}
;(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{for(const width of (process.argv.length>2?process.argv.slice(2).map(Number):[320,390,430,1280]))await verify(browser,width)}
finally{await browser.close()}})()
