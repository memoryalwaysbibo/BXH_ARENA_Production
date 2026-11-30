'use strict';
// Real shared settings page and controls, isolated local synthetic identity and
// callable transport; never contacts the production Firebase project.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const port=8873,base='http://127.0.0.1:'+port;
const server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 for(let i=0;i<50;i++){try{if((await fetch(base)).ok)break;}catch{}await delay(100);}
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  for(const visibility of ['public','private']){
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.hostname!=='127.0.0.1'&&url.hostname!=='localhost')return route.abort();
   if(url.pathname==='/modules/cloud/cloud-runtime.js')return route.fulfill({contentType:'text/javascript',body:'// Synthetic cloud services'});
   return route.continue();
  });
  await page.addInitScript(()=>{
   window.fixture={calls:[],ready:false};
   window.cloudSync={isEnabled:()=>true,connect:async()=>true,subscribePublicTournaments:()=>()=>{},queryPublicTournaments:async()=>({ok:true,items:[]}),queryAdminTournaments:async()=>[],queryMyRegistrations:async()=>[]};
   window.cloudAuth={isReady:()=>true,hasSuperAdmin:async()=>true,onAuthChange:()=>{fixture.ready=true;return ()=>{};},touchLastLogin(){},signOutUser:async()=>{}};
   window.engagementService={createRegistrationRoomV3:async payload=>{fixture.calls.push(['create',payload]);return {ok:true,code:'BXH-LOCAL1'};},registrationV3Operation:async p=>{fixture.calls.push(['publish',p]);return {ok:true};},mailbox:async()=>({ok:true,messages:[],unreadCount:0}),mood:async()=>({ok:true,messages:[]})};
  });
  await page.goto(base,{waitUntil:'load'});await page.waitForFunction(()=>fixture.ready&&typeof defaultState==='function');
  await page.evaluate(()=>{
   firebaseUser={uid:'fixture-admin',email:'admin@example.invalid'};
   userProfile={role:'super_admin',active:true,realName:'測試管理員',displayName:'測試管理員'};
   currentRole='admin';activeMode='admin';appPhase='app';activeTab='settings';
   state=defaultState();state.registrationFlowVersion=3;state.meta.registrationFlowVersion=3;state.meta.registrationEnabled=true;state.meta.registrationCapacity=128;
   resetSettingsFormDraft();resetRegistrationFormDraft();render();
  });
  await page.locator('#f-name').fill('V3 ranked browser test');
  await page.locator('#f-date').fill('2099-01-01');
  await page.locator('#f-venue-name').fill('測試場地');
  await page.locator('[data-action="set-ladder-mode"][data-mode="ranked"]').click();
  const open=page.locator('[data-datetime-target="reg-open-at"]'),close=page.locator('[data-datetime-target="reg-close-at"]');
  await open.locator('input[type=date]').fill('2099-01-01');await open.locator('.half-hour-hour').selectOption('10');await open.locator('.half-hour-minute').selectOption('00');
  await close.locator('input[type=date]').fill('2099-01-01');await close.locator('.half-hour-hour').selectOption('23');await close.locator('.half-hour-minute').selectOption('00');
  await page.locator('#reg-fee').fill('100');
  await page.locator('[data-action="set-registration-draft-visibility"][data-value="'+visibility+'"]').click();
  if(visibility==='public'){
   await page.locator('[data-time-target="f-checkin"] .half-hour-hour').selectOption('13');
   await page.locator('[data-time-target="f-start"] .half-hour-hour').selectOption('15');
  }
  // Leave the optional scheduled start blank, then exercise the real preview.
  await page.locator('[data-action="open-registration-publish-preview"]').first().click();
  await page.getByText('發布前預覽',{exact:true}).waitFor();
  await page.getByRole('button',{name:'確認發布',exact:true}).click();
  await page.waitForFunction(()=>fixture.calls.some(x=>x[0]==='publish'));
  const calls=await page.evaluate(()=>fixture.calls);
  const p=calls.find(x=>x[0]==='create')[1];
  assert.equal(p.ladderMode,'ranked');assert.equal(p.bronzeMatch,true);assert.equal(p.registrationVisibility,visibility);
  assert.equal(p.startAt,visibility==='public'?'15:00':'');assert.equal(p.registrationFee,100);assert(Number.isSafeInteger(p.registrationCloseAt));
  assert.equal(calls.filter(x=>x[0]==='create').length,1);
  console.log('PASS actual mobile shared form: ranked/'+visibility+', preview, create and publish (mocked transport)');
  await page.close();
  }
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.kill());
