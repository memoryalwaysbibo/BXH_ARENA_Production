'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

// Serve the real entry point and its local assets. The browser has no network
// access to Firebase: each role receives only its synthetic room projection.
const root = path.resolve(__dirname, '..');
const base = 'https://arena.test';
async function verify(browser, width) {
  const page = await browser.newPage({viewport: {width, height: 900}, serviceWorkers: 'block'});
  try {
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== base) return route.abort();
      const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep)) return route.abort();
      try { await route.fulfill({path: file}); }
      catch { await route.abort(); }
    });
    await page.goto(base);
    await page.waitForFunction(() => typeof render === 'function' && typeof BXHCommerce === 'object');
    page.setDefaultTimeout(4000);
    await page.evaluate(()=>{
      firebaseUser={uid:'fixture'};
      userProfile={active:true,role:'player',partnerOrganizer:{status:'active',organizationId:'fixture',expiresAtMs:Date.now()+86400000}};
      activeMode='partner_organizer';currentRole='admin';appPhase='app';activeTab='management';
      syncEngagementIdentity();
      window.engagementService={...window.engagementService,async ticketRoomOperation(p){
        if(p.action!=='ticket-room-state')throw Error('unexpected operation');
        return {ok:true,code:p.code,roomId:'fixture',name:'管理測試',capacity:32,participants:[],bracket:[],phase:p.code==='PTN-TST002'?'done':'waiting'};
      }};
      window.queries=[];
      window.cloudSync={...window.cloudSync,connect:async()=>true,isEnabled:()=>true,queryAdminTournamentSummaries:async q=>{
        queries.push(q);
        const room={code:'PTN-TST001',eventAuthority:'ticket',createdBy:'fixture',name:'TPN測試',location:'實驗室',capacity:32,confirmedCount:32,registrationStatus:'full',eventDate:'2026-12-15'};
        const items=[room,{...room,name:'完賽測試',code:'PTN-TST002',tournamentPhase:'done',archiveStatus:'completed',registrationStatus:'closed'}];
        return {ok:true,viewVersion:8,sort:q.sort,roomType:q.roomType,pageSize:5,hasMore:false,counts:{all:2,open:1,done:1},
          items:q.search==='拒絕'?[{...room,createdBy:'other'}]:items.filter(t=>t.location.includes(q.search)&&(q.status==='all'||q.status===t.tournamentPhase))};
      }};
      render();
    });
    const cards=page.locator('.management-v6-card');
    await cards.first().waitFor();
    assert.equal(await cards.count(),2);
    assert.equal(await page.locator('.management-v6-tabs button').count(),5);
    assert.equal(await page.locator('[data-room-type]').count(),1);
    assert.equal(await page.locator('.management-v6-resume').count(),0);
    await cards.first().locator('[data-action="commerce-open-ticket-room"]').click();
    await page.waitForFunction(()=>activeTab==='registrations');
    await page.locator('[data-action="commerce-ticket-back"]').first().click();
    await cards.first().waitFor();
    assert.equal(await page.locator('.management-v6-resume button').getAttribute('data-id'),'PTN-TST001');
    assert.equal(await page.locator('[data-action="cloud-admin-delete-tournament"]').count(),0);
    assert.equal(await page.locator('[data-commerce-form="ticket-open-code"]').count(),1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.PTN_SCREENSHOT)await page.screenshot({path:process.env.PTN_SCREENSHOT+width+'.png'});
    await cards.last().locator('[data-archive="true"]').click();
    await page.waitForFunction(()=>activeTab==='bracket');
    await page.locator('[data-action="commerce-ticket-back"]').first().click();
    await cards.first().waitFor();
    await cards.first().locator('summary').click();
    assert.match(await cards.first().innerText(),/實驗室/);
    await page.locator('[data-filter="done"]').click();
    await page.locator('.management-v6-card [data-archive="true"]').waitFor();
    assert.equal(await cards.count(),1);
    await page.locator('.management-list-sort').selectOption('date_desc');
    await page.locator('#admin-tournament-search').fill('實驗室');
    await page.locator('#admin-tournament-search').press('Enter');
    await page.waitForFunction(()=>queries.at(-1).search==='實驗室'&&queries.at(-1).sort==='date_desc');
    assert.ok(await page.evaluate(()=>queries.every(q=>q.roomType==='partner'&&q.mode==='partner_organizer'&&q.kind==='official')));
    await page.locator('#admin-tournament-search').fill('拒絕');
    await page.locator('[data-action="admin-tournament-search"]').click();
    await page.locator('.auth-error').first().waitFor();
    assert.equal(await cards.count(),0);
    await page.locator('[data-action="commerce-open-ticket-create"]').click();
    await page.locator('[data-commerce-form="ptn-create-details"]').waitFor();
  } catch(error){console.error((await page.locator('body').innerText()).slice(0,500));throw error;}
  finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  try{for(const width of [390,1280])await verify(browser,width);}
  finally{await browser.close();}
})();
