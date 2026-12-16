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
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.evaluate(()=>{
      firebaseUser={uid:'fixture'};
      userProfile={active:true,role:'player',partnerOrganizer:{status:'active',organizationId:'fixture',expiresAtMs:Date.now()+86400000}};
      activeMode='partner_organizer';currentRole='admin';appPhase='app';activeTab='settings';
      syncEngagementIdentity();
      window.BXH_INTERFACE_PREFERENCE.set('v2');
      state.cloudCode='BXH-SECRET';
      recordIndex=[{id:'not-a-ticket',name:'private record'}];
      const room={ok:true,code:'PTN-TST001',roomId:'test',phase:'waiting',name:'測試賽',location:'台南',
        startAt:Date.now()+86400000,registrationEnabled:true,registrationOpenAt:Date.now()-60000,
        registrationCloseAt:Date.now()+3600000,eligibleCount:1,confirmedCount:1,
        participants:[{name:'甲',registrationId:'fixture-id'}],capacity:32,stations:2,bracket:[]};
      window.requests=[];window.queries=[];
      window.engagementService={...window.engagementService,async ticketRoomOperation(p){
        requests.push(p);
        if(p.action!=='ticket-room-state')throw Error('unexpected write');
        return {...room,code:p.code,phase:'done',bracket:[{id:'final',station:1,round:0,seq:0,bracket:'SE',
          completed:true,scoreA:4,scoreB:2,a:{id:'a',name:'甲'},b:{id:'b',name:'乙'},winnerId:'a'}]};
      }};
      window.cloudSync={...window.cloudSync,isEnabled:()=>true,connect:async()=>true,
        subscribePublic:()=>()=>{},queryAdminTournaments:()=>{requests.push('forbidden');throw Error('official');},
        queryAdminTournamentSummaries:async q=>{
          queries.push(q);
          const items=[{code:q.cursor?'PTN-TST003':'PTN-TST002',name:q.cursor?'第二場':'第一場',
            eventDate:q.cursor?'2026-10-01':'2026-11-01',eventAuthority:'ticket',createdBy:window.wrongOwner?'other':'fixture',
            archiveStatus:'completed',tournamentPhase:'done',confirmedCount:2}];
          return {ok:true,viewVersion:8,roomType:'partner',pageSize:5,sort:q.sort,counts:{all:2,done:2},
            items,hasMore:!q.cursor,nextCursor:q.cursor?null:'next'};
        }};
      Object.assign(BXHCommerce.context(),{view:'ticket-manage',ownedPtn:{code:room.code},selectedPtnCode:room.code,
        roomManageOpen:true,ticketRoomOpen:true,ticketRoom:room});
      render();BXH_MANAGEMENT_UI_V2_BOOTSTRAP.enableV2();
    });
    const group=id=>page.locator('[data-management-v2-group="'+id+'"]').click();
    const tab=id=>page.locator('[data-management-v2-tab="'+id+'"]').click();
    const action=id=>page.locator('[data-action="'+id+'"]').first().click();
    const capture=async name=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow');
      if(process.env.PARITY_SCREEN)await page.screenshot({path:process.env.PARITY_SCREEN+name+width+'.png'});
    };
    // The initial mailbox and profile reads can replace the closed details node.
    // Wait for that element to settle before interacting with it.
    await page.waitForFunction(()=>{
      const node=document.querySelector('.settings-share-tools');
      if(!node)return false;
      if(window.settingsFixture?.node!==node)window.settingsFixture={node,since:performance.now()};
      return performance.now()-window.settingsFixture.since>=600;
    });
    await capture('settings');
    assert.equal(await page.locator('.settings-layout-section').count(),3);
    await page.locator('.settings-share-tools summary').click();
    await page.locator('.settings-share-tools [data-action=open-share-modal]').evaluate(button=>button.scrollIntoView({block:'center',behavior:'instant'}));
    await action('open-share-modal');
    await page.locator('.share-summary-box').first().waitFor();
    assert.match(await page.locator('.share-summary-box').first().innerText(),/PTN-TST001/);
    await page.locator('[data-target="register"]').click();
    assert.match(await page.locator('.share-summary-box').first().innerText(),/PTN-TST001.*register/);
    await page.locator('button[data-action="close-share-modal"]').click();
    await tab('registrations');await capture('roster');
    assert.equal(await page.locator('.registration-list-panel').count(),1);
    await tab('people');await capture('people');
    await page.locator('.people-subnav [data-id="checked"]').click();
    assert.match(await page.locator('#people-roster-view').innerText(),/甲/);
    await group('field');await capture('live');
    assert.equal(await page.locator('.live-court-card').count(),2);
    await tab('bracket');await action('commerce-ticket-arrange');
    await page.locator('[data-action="commerce-ticket-draw"]').waitFor();
    await group('system');await capture('ops');
    assert.equal(await page.locator('[data-action^="ops-"]').count(),0);
    await tab('history');
    await page.getByText('第二場',{exact:true}).waitFor();
    await capture('history');
    assert.doesNotMatch(await page.locator('main').innerText(),/private record|BXH-SECRET|先從賽事管理/);
    assert.equal(await page.locator('[data-action="delete-record"],[data-action="export-all-backup"]').count(),0);
    assert.deepEqual(await page.evaluate(()=>queries.map(q=>[q.mode,q.status,q.roomType,q.cursor])),
      [['partner_organizer','done','partner',null],['partner_organizer','done','partner','next']]);
    await page.locator('#hist-date').fill('2026-10-01');
    await page.locator('#hist-date').dispatchEvent('change');
    assert.equal(await page.locator('[data-action="partner-history-open"]').count(),1);
    await action('partner-history-open');
    await page.waitForFunction(()=>activeTab==='bracket'&&BXHCommerce.ticketManagementContext()?.code==='PTN-TST003');
    await group('system');await page.evaluate(()=>{window.wrongOwner=true;});await tab('history');
    await page.locator('.auth-error').first().waitFor();
    assert.equal(await page.locator('[data-action="partner-history-open"]').count(),0);
    await page.evaluate(()=>{window.wrongOwner=false;});await group('event');
    await action('commerce-open-ticket-create');await capture('create');
    await page.locator('[name="name"]').fill('草稿測試');
    await action('commerce-ptn-draft-save');await action('commerce-ptn-draft-open');
    assert.equal(await page.locator('[name="name"]').inputValue(),'草稿測試');
    assert.deepEqual(await page.evaluate(()=>requests.map(p=>p.action)),['ticket-room-state']);
    assert.deepEqual(await page.evaluate(()=>{
      const previous=BXHCommerce.context().createDraft.name;
      firebaseUser={uid:'other'};
      syncEngagementIdentity();
      const next=BXHCommerce.context();
      return [previous,!!next.createDraft,!!next.ticketRoom,!!next.ptnCreateForm];
    }),['草稿測試',false,false,false]);
    assert.deepEqual(errors,[]);
    console.log('PASS partner screens, archive scope, ticket-free draft',width);
  }catch(e){
    console.error((await page.locator('body').innerText()).slice(0,410));
    throw e;
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  try{for(const width of [390,1280])await verify(browser,width);}finally{await browser.close();}
})();
