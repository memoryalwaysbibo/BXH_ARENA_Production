'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const runtime=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const playwright=require(runtime?runtime+'/playwright':'playwright');
const engine=process.env.ROSTER_BROWSER||'chromium';
assert(['chromium','webkit'].includes(engine));
(async()=>{
 const browser=await playwright[engine].launch({headless:true,...(engine==='chromium'?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']}: {})});
 const core=fs.readFileSync(process.env.ROSTER_CORE_PATH||__dirname+'/../modules/main-app/core.js','utf8');
 const start=core.indexOf('function renderPeopleManagement(){'),end=core.indexOf('\nfunction renderBxhEventTemplateSettingsSection',start);
 assert.ok(start>=0&&end>start);const renderPeople=core.slice(start,end);
 const attendanceHelpers=['eligiblePlayers','canOfferAdminCheckin','adminCheckinButtonHtml','adminCheckinPendingHtml'].map(name=>{const a=core.indexOf('function '+name+'('),b=core.indexOf('\n}',a);assert(a>0&&b>a);return core.slice(a,b+2);}).join('\n');
 const exportStart=core.indexOf('  if(action==="attendance-export"){'),exportEnd=core.indexOf('\n  }',exportStart)+4;assert(exportStart>0&&exportEnd>exportStart);const exportAction=core.slice(exportStart,exportEnd);
 const module=fs.readFileSync(__dirname+'/../modules/main-app/roster-view.js','utf8');
 const page=await browser.newPage({...(engine==='webkit'?playwright.devices['iPhone 15 Pro Max']:{}),viewport:{width:390,height:844}});
 await page.setContent('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="app"></div>');
 // Load the real stylesheet cascade in production HTML order, not a reduced
 // fixture that could conceal an iPhone/Safari-specific override.
 const path=require('node:path'),root=path.resolve(__dirname,'..');
 const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
 for(const match of index.matchAll(/<link\b[^>]*>/g)){
  if(!/rel="stylesheet"/.test(match[0]))continue;
  const href=match[0].match(/href="([^"?#]+)(?:[?#][^"]*)?"/);
  if(!href||/^https?:|^\/\//.test(href[1]))continue;
  const file=path.join(root,href[1]);if(fs.existsSync(file))await page.addStyleTag({content:fs.readFileSync(file,'utf8')});
 }
 await page.addScriptTag({content:module});
 await page.addScriptTag({content:`
 window.state={id:'local',cloudCode:'BXH-TEST12',meta:{checkinRequired:true,registrationCapacity:160},players:[{id:'xie',name:'謝一',checkedIn:false},{id:'wang',name:'王一',checkedIn:false},{id:'chen',name:'陳一',playerNo:'A-003',gameId:'GAME-CHEN',checkedIn:true}]};
 let firebaseUser={uid:'manager'},peopleRosterSection='pending',peopleRosterBusy=false,adminRosterCode='BXH-TEST12',adminRegistrationsError='',adminRegistrationsCache=[],adminRegistrationsLoading=false;
 const onlineRows=[{registrationId:'online-wait',displayName:'謝候補'}],localRows=[{id:'local-wait',name:'王候補',source:'manual'}];
 function bracketCommitStatusHtml(){return '';}function bracketDrawButtonHtml(){return '';}function bracketCommitBlocked(){return false;}
 function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 function peopleRosterMutationLocked(){return false}function peopleRegistrationSelectionManaged(){return false}function canManageRegistrationRoster(){return true}function isCommunityQuickRegistration(){return false}
 function peopleOnlineWaitlistRows(){return onlineRows}function peopleRegistrationIdOf(r){return r.registrationId}function peopleLocalWaitlist(){return localRows}function peopleWaitlistShadow(){return null}
 function participantDisplayName(p){return p.name}function peopleOnsiteWaitlistAvailable(){return false}function peopleOnsiteWaitlistManaged(){return false}
 function renderStaffAssignmentPanel(){return ''}function renderRefereeStationAssignmentPanel(){return ''}function entryRosterValid(){return true}function renderEntrySelection(){return ''}
 const BATTLE_MODE_LABELS={},FORMAT_LABELS={};
 ${attendanceHelpers}\n ${renderPeople}
 function renderPreservingScroll(){document.querySelector('#app').innerHTML=renderPeopleManagement();}
 document.addEventListener('click',e=>{const target=e.target.closest('[data-action]');const action=target?.dataset.action;
 ${exportAction}});
 renderPreservingScroll();
 `});
 const names=()=>page.locator('tbody tr:visible .people-col-name').evaluateAll(nodes=>nodes.map(n=>(n.querySelector('.people-attendance-name')||n).textContent));
 assert.deepEqual((await names()).map(s=>s.trim()),['謝一','王一']);
 const original=await page.evaluate(()=>JSON.stringify(state));
 assert.deepEqual(await page.locator('.people-subnav button').evaluateAll(nodes=>nodes.map(n=>n.dataset.section)),['confirmed','pending','checked','waitlist','tools','bracket','staff']);
 for(const width of [320,375,390,430,760,1200]){
  await page.setViewportSize({width,height:844});
  const counts=await page.locator('.people-nav-count').evaluateAll(nodes=>nodes.map(n=>({x:n.offsetLeft,y:n.offsetTop,w:n.offsetWidth,h:n.offsetHeight})));
  assert.equal(counts.length,4);assert(counts.every(n=>n.y===counts[0].y&&n.h===counts[0].h));
  assert(counts.every((n,i)=>i===0||n.x>=counts[i-1].x+counts[i-1].w));
  const tools=await page.locator('.people-nav-tool').evaluateAll(nodes=>nodes.map(n=>({y:n.offsetTop,h:n.offsetHeight})));
  assert(tools.every(n=>n.y===tools[0].y&&n.h===tools[0].h));
  const q=await page.locator('#people-roster-query').boundingBox(),sort=await page.locator('#people-roster-sort').boundingBox();
  assert(q&&sort&&Math.abs(q.height-sort.height)<1&&Math.abs(q.y-sort.y)<1&&q.x+q.width<=sort.x+1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 }
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{Object.assign(state.meta,{eventAuthority:'official',refereeSeatsV1:{version:1}});renderPreservingScroll();});
 assert.deepEqual(await page.locator('.people-subnav button').evaluateAll(nodes=>nodes.map(n=>n.dataset.section)),['confirmed','pending','checked','waitlist','tools','bracket']);
 await page.evaluate(()=>{delete state.meta.eventAuthority;delete state.meta.refereeSeatsV1;renderPreservingScroll();});
 await page.evaluate(()=>{peopleRosterSection='checked';renderPreservingScroll();});
 assert.deepEqual((await names()).map(s=>s.trim()),['陳一']);
 assert.deepEqual(await page.evaluate(()=>eligiblePlayers().map(p=>p.id)),['chen']);
 // The attendance table has extra ID columns on desktop; on narrow screens
 // the status and more menu must still occupy the same four-column grid.
 for(const width of [320,375,390,430,760]){
  await page.setViewportSize({width,height:width===430?932:844});
  const row=page.locator('tbody tr:visible').first();
  const status=row.locator('.people-checkin-toggle'),more=row.locator('summary');
  assert.equal(await row.locator('.people-attendance-desktop-meta:visible').count(),0);
  assert.match(await row.locator('.people-attendance-mobile-meta').innerText(),/A-003.*GAME-CHEN/);
  const a=await status.boundingBox(),b=await more.boundingBox();
  assert(a&&b&&a.x+a.width<=b.x+1&&Math.abs(a.y-b.y)<12,`status and menu must not overlap at ${width}px`);
  await more.click();
  const box=await row.locator('.people-more-popover').boundingBox();
  assert(box&&box.x>=0&&box.x+box.width<=width+1,`popover must fit at ${width}px`);
  await more.click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 }
 await page.setViewportSize({width:1200,height:900});
 assert.equal(await page.locator('.people-attendance-desktop-meta:visible').count(),2);
 assert.equal(await page.locator('.people-attendance-mobile-meta:visible').count(),0);
 await page.setViewportSize({width:430,height:932});
 await page.evaluate(()=>{const p=state.players.find(x=>x.id==='chen');delete p.playerNo;delete p.gameId;renderPreservingScroll();});
 assert.equal(await page.locator('.people-attendance-mobile-meta').count(),0);
 assert(!await page.locator('tbody tr:visible').first().innerText().then(t=>t.includes('未記錄')));
 await page.evaluate(original=>{state.players=JSON.parse(original).players;renderPreservingScroll();},original);

 await page.getByLabel('姓名／編號／遊戲ID 搜尋',{exact:true}).fill('GAME-CHEN');assert.deepEqual((await names()).map(s=>s.trim()),['陳一']);
 await page.getByLabel('姓名／編號／遊戲ID 搜尋',{exact:true}).fill('A-003');assert.deepEqual((await names()).map(s=>s.trim()),['陳一']);
 await page.getByRole('button',{name:'清除搜尋',exact:true}).click();
 for(const [label,extension] of [['匯出 CSV','csv'],['匯出 Excel','xlsx']]){const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:label,exact:true}).click()]);assert(download.suggestedFilename().endsWith('.'+extension));const data=fs.readFileSync(await download.path());assert(extension==='csv'?data.toString().includes('GAME-CHEN')&&!data.toString().includes('謝一'):data.subarray(0,2).toString()==='PK');}
 await page.evaluate(()=>{peopleRosterSection='pending';renderPreservingScroll();});
 await page.getByLabel('名單排序',{exact:true}).selectOption('stroke');
 assert.deepEqual((await names()).map(s=>s.trim()),['王一','謝一']);
 assert.match(await page.locator('tbody tr:visible').first().innerText(),/02/);
 assert.equal(await page.locator('tbody tr:visible').first().locator('[data-action="toggle-checkin-btn"]').getAttribute('data-id'),'wang');
 await page.getByLabel('姓名搜尋',{exact:true}).fill('謝');
 assert.deepEqual((await names()).map(s=>s.trim()),['謝一']);
 await page.getByLabel('姓名搜尋',{exact:true}).fill('沒有人');
 await page.getByText('找不到符合姓名的選手',{exact:true}).waitFor({state:'visible'});
 await page.getByRole('button',{name:'清除搜尋',exact:true}).click();
 assert.equal((await names()).length,2);
 await page.evaluate(()=>{peopleRosterSection='confirmed';renderPreservingScroll();});
 await page.getByLabel('姓名搜尋',{exact:true}).fill('陳');assert.deepEqual((await names()).map(s=>s.trim()),['陳一']);
 await page.evaluate(()=>{peopleRosterSection='waitlist';renderPreservingScroll();});
 await page.getByRole('button',{name:'清除搜尋',exact:true}).click();
 assert.deepEqual((await names()).map(s=>s.trim()),['王候補','謝候補']);
 const local=page.locator('tbody tr:visible').first();assert.match(await local.innerText(),/備02/);
 assert.equal(await local.locator('[data-action="people-promote-waitlist"]').getAttribute('data-local-id'),'local-wait');
 await page.getByLabel('名單排序',{exact:true}).selectOption('original');assert.deepEqual((await names()).map(s=>s.trim()),['謝候補','王候補']);
 await page.getByLabel('姓名搜尋',{exact:true}).fill('謝');
 await page.evaluate(()=>{state.cloudCode='BXH-OTHER1';renderPreservingScroll();});
 assert.equal(await page.getByLabel('姓名搜尋',{exact:true}).inputValue(),'');assert.equal(await page.getByLabel('名單排序',{exact:true}).inputValue(),'original');
 assert.equal(await page.evaluate(()=>{const copy=JSON.parse(JSON.stringify(state));copy.cloudCode='BXH-TEST12';return JSON.stringify(copy)}),original);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 await browser.close();console.log('PASS '+engine+' actual personnel renderer: pending, confirmed, mixed waitlist, IDs/ranks, search, reset and mobile width');
})().catch(e=>{console.error(e);process.exit(1)});

