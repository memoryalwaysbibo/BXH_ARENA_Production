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
      window.roomReads=[];
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
      window.engagementService={...window.engagementService,async ticketRoomOperation(p){
        if(p.action!=='ticket-room-state')throw Error('unexpected operation');
        roomReads.push(p.code);
        const bracket=[{id:'final',round:0,seq:0,bracket:'SE',station:1,completed:true,scoreA:4,scoreB:2,
          a:{id:'a',name:'選手甲'},b:{id:'b',name:'選手乙'},winnerId:'a'}];
        return {ok:true,code:p.code,roomId:'fixture',name:'管理測試',capacity:32,participants:[],bracket,phase:p.code==='PTN-TST002'?'done':'waiting'};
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
    assert.equal(await page.locator('[data-action="commerce-ticket-back"]').count(),0);
    await page.locator('[data-action="switch-tab"][data-tab="management"]:visible').first().click();
    await cards.first().waitFor();
    assert.equal(await page.locator('.management-v6-resume button').getAttribute('data-id'),'PTN-TST001');
    assert.equal(await page.locator('[data-action="cloud-admin-delete-tournament"]').count(),0);
    assert.equal(await page.locator('[data-commerce-form="ticket-open-code"]').count(),1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.PTN_SCREENSHOT)await page.screenshot({path:process.env.PTN_SCREENSHOT+width+'.png'});
    await cards.last().locator('[data-archive="true"]').click();
    await page.waitForFunction(()=>activeTab==='bracket');
    const header=page.locator('.admin-context-hud');
    await header.locator('.room-status-done .room-status-dot.gray').waitFor();
    await header.locator('.admin-context-code .copy-mark').click();
    assert.equal(await page.evaluate(()=>window.copied),'PTN-TST002');
    assert.equal(await page.locator('[data-action="commerce-ticket-back"],.commerce-ptn-management').count(),0);
    assert.equal(await page.locator('[data-action="commerce-ticket-refresh"]').count(),1);
    const reload=page.locator('.bracket-top-controls .bracket-refresh-btn');
    await reload.waitFor();
    // Compare the production renderers with matching phases and different IDs.
    const parity=await page.evaluate(()=>{
      const mode=activeMode,context=BXHCommerce.ticketManagementContext,previous=state;
      const ticket=adminManagementContextHtml();
      try{
        activeMode='admin';
        BXHCommerce.ticketManagementContext=()=>null;
        state={...state,meta:{},matches:[],archiveStatus:'completed',cloudCode:'BXH-ABC123'};
        const official=adminManagementContextHtml();
        const el=document.createElement('div');
        el.innerHTML=bracketToolbar(bracketRefreshButtonHtml());
        return {
          header:ticket.replaceAll('PTN-TST002','BXH-ABC123')===official,
          toolbar:['.ref-bracket-roundtrip','.bracket-top-controls'].every(sel=>
            document.querySelector(sel).outerHTML.replace('commerce-ticket-refresh','bracket-refresh')===el.querySelector(sel).outerHTML)
        };
      }finally{activeMode=mode;state=previous;BXHCommerce.ticketManagementContext=context;}
    });
    assert.deepEqual(parity,{header:true,toolbar:true});
    if(process.env.PTN_SCREENSHOT)await page.screenshot({path:process.env.PTN_SCREENSHOT+'bracket'+width+'.png'});
    const n=await page.evaluate(()=>roomReads.length);
    await reload.click();
    await page.waitForFunction(n=>roomReads.length>n,n);
    assert.equal(await page.evaluate(()=>roomReads.at(-1)),'PTN-TST002');
    await page.locator('.ref-bracket-roundtrip-btn').click();
    await page.waitForFunction(()=>activeTab==='referee');
    await page.getByRole('button',{name:'關閉排名畫面'}).click();
    await page.locator('.ref-bracket-roundtrip-btn[data-tab="bracket"]').click();
    await page.waitForFunction(()=>activeTab==='bracket');
    await page.locator('[data-action="switch-tab"][data-tab="management"]:visible').first().click();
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
    const details=page.locator('[data-commerce-form="ptn-create-details"]');
    await details.waitFor();
    const mode=details.locator('[name=ladderMode]');
    assert.equal(await mode.inputValue(),'ranked');
    await page.evaluate(()=>{
      const c=BXHCommerce.context();
      c.ptnStatus={ok:true,canCreate:true};
      c.tickets=[{id:'BXH-SO-'+'D'.repeat(24),status:'available',capacity:32,expiresAt:null}];
      const original=engagementService.ticketRoomOperation;
      engagementService.ticketRoomOperation=async data=>{
        if(data.action!=='create-ticket-room')return original(data);
        window.generalCreateRequest=data;
        return {ok:true,code:'PTN-UI0001',roomId:'ui-room-generation'};
      };
    });
    await details.evaluate(form=>{
      form.querySelectorAll('details').forEach(section=>section.open=true);
      Object.assign(form.elements.name,{value:'一般房驗證'});
      for(const [key,time] of Object.entries({registrationOpenAt:'10:00',registrationCloseAt:'12:00',startAt:'13:00'}))
        form.elements[key].value='2027-01-01T'+time;
    });
    await mode.selectOption('general');
    await details.getByRole('button',{name:'下一步｜確認啟動券'}).click();
    await page.locator('[data-action="commerce-ticket-bind"]:enabled').first().click();
    const confirmation=page.locator('[data-commerce-form="ticket-room"]');
    assert.equal(await confirmation.locator('[name=ladderMode]').inputValue(),'general');
    await confirmation.getByRole('button',{name:'建立房間並綁券'}).click();
    await page.waitForFunction(()=>window.generalCreateRequest?.ladderMode==='general');
  } catch(error){console.error((await page.locator('body').innerText()).slice(0,500));throw error;}
  finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  try{for(const width of [390,1280])await verify(browser,width);}
  finally{await browser.close();}
})();
