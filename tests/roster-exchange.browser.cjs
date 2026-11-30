'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const runtime=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const {chromium}=require(runtime?runtime+'/playwright':'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const core=fs.readFileSync(__dirname+'/../modules/main-app/core.js','utf8'),a=core.indexOf('function peopleExchangePreview('),b=core.indexOf('async function peoplePromoteOnline(',a);assert(a>0&&b>a);
  await page.route('http://localhost:9877/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><main></main>'}));await page.goto('http://localhost:9877/');
  await page.addScriptTag({content:`
  var state={id:'fixture-room',cloudCode:'BXH-TEST12',meta:{eventAuthority:'official',checkinRequired:true},qrCheckinManaged:true,registrationRosterRevision:5,qrCheckinRevision:3,players:Array.from({length:160},(_,i)=>({id:'p'+i,registrationId:'r'+i,source:'online',name:i===154?'同名':'Fixture '+i,checkedIn:i<154})),waitlistPlayers:[{id:'reserve',registrationId:'reserve',source:'online',name:'同名',checkedIn:false}]},peopleRosterBusy=false,modal=null,toast='',calls=[],remote=null;
  window.BXH_ATOMIC_ROSTER_EXCHANGE_ROOMS=['BXH-TEST12'];
  function currentAuthUid(){return 'fixture-manager'}function canManageRegistrationRoster(){return true}function peopleRosterMutationLocked(){return false}function peopleRegistrationSelectionManaged(){return false}function peopleOnsiteWaitlistManaged(){return false}
  function peoplePromotionContextCurrent(c){return c.uid===currentAuthUid()&&c.code===state.cloudCode&&c.roomId===state.id}
  function esc(x){return String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
  function render(){document.querySelector('main').innerHTML=peopleExchangePendingHtml()+(peopleExchangeAvailable()?'<button id="exchange">正備取交換</button>':'')+(modal?'<section><h2>'+modal.title+'</h2>'+(modal.messageIsHtml?modal.message:'<p>'+esc(modal.message)+'</p>')+'<button id="confirm">'+modal.confirmLabel+'</button></section>':'')+'<p id="notice">'+esc(toast)+'</p>'}
  function openModal(m){modal=m;render()}function showToast(s){toast=s;render()}
  async function peopleApplyCloudRosterResult(r,m){state=r.state;toast=m;render()}
  window.engagementService={tournamentOperation:async(name,req)=>{calls.push({name,req});if(!remote){const out=state.players.find(p=>p.registrationId===req.fromRegistrationId),inc=state.waitlistPlayers[0];remote={...state,registrationRosterRevision:6,qrCheckinRevision:4,players:state.players.map(p=>p===out?{...inc,checkedIn:req.checkIn}:p),waitlistPlayers:[out]};throw Error('timeout');}return {ok:true,verified:true,registrationRosterRevision:6,confirmedCount:160,waitlistCount:1,checkedInCount:155}}};
  window.cloudSync={readBracketFromServer:async()=>({ok:true,data:remote,publicData:{players:remote.players,registrationRosterRevision:6,qrCheckinRevision:4}})};
  document.addEventListener('click',e=>{if(e.target.id==='exchange')openPeopleExchange('r154');if(e.target.closest('[data-action="people-exchange-retry"]'))peopleRetryExchange();if(e.target.id==='confirm'){let old=modal;old.onConfirm();if(modal===old)modal=null;render()}});
  ${core.slice(a,b)}
  render();
  `});
  await page.getByRole('button',{name:'正備取交換'}).click();await page.getByLabel('遞補選手',{exact:true}).selectOption('reserve');
  await page.getByRole('button',{name:'預覽交換'}).click();await page.getByText('正取 160／備取 1／已報到 155／待報到 5',{exact:false}).waitFor();
  assert.equal(await page.evaluate(()=>calls.length),0);
  await page.getByRole('button',{name:'確認交換'}).click();await page.getByText('交換結果待確認：timeout。',{exact:false}).waitFor();
  await page.evaluate(()=>{state=remote;render()});
  await page.getByRole('button',{name:'核對原交換操作'}).click();await page.getByRole('button',{name:'核對原操作'}).click();await page.getByText('正備取交換及報到已確認').waitFor();
  const result=await page.evaluate(()=>({names:calls.map(x=>x.name),same:calls[0].req.operationId===calls[1].req.operationId,checked:state.players.filter(p=>p.checkedIn).length,pending:sessionStorage.length}));
  assert.deepEqual(result,{names:['registrationExchangeV1','registrationExchangeV1'],same:true,checked:155,pending:0});
  console.log('PASS atomic exchange actual UI: 160/154→160/155, same-name selection, no pre-confirm write, lost response, same ID retry after roster refresh');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
