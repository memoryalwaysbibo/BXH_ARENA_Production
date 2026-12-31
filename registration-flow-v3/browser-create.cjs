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
 for(let i=0;i<50;i++){try{if((await fetch(base,{method:"HEAD"})).ok)break;}catch{}await delay(100);}
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  for(const [visibility,version,outcome] of [['public',3,'success'],['private',3,'success'],['public',3,'cancel'],['public',3,'failure'],['public',1,'success'],['public',1,'cancel']]){
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.hostname!=='127.0.0.1'&&url.hostname!=='localhost')return route.abort();
   if(url.pathname==='/modules/cloud/cloud-runtime.js')return route.fulfill({contentType:'text/javascript',body:'// Synthetic cloud services'});
   return route.continue();
  });
  await page.addInitScript(()=>{
   window.fixture={calls:[],ready:false,release:null};
   window.cloudSync={isEnabled:()=>true,connect:async()=>true,subscribePublicTournaments:()=>()=>{},queryPublicTournaments:async()=>({ok:true,items:[]}),queryAdminTournaments:async()=>[],queryMyRegistrations:async()=>[]};
   window.cloudAuth={isReady:()=>true,hasSuperAdmin:async()=>true,onAuthChange:()=>{fixture.ready=true;return ()=>{};},touchLastLogin(){},signOutUser:async()=>{}};
   window.engagementService={createRegistrationRoomV3:async payload=>{fixture.calls.push(['create',payload]);return await new Promise(resolve=>fixture.release=resolve);},registrationV3Operation:async p=>{fixture.calls.push(['publish',p]);return {ok:true};},mailbox:async()=>({ok:true,messages:[],unreadCount:0}),mood:async()=>({ok:true,messages:[]})};
  });
  await page.goto(base,{waitUntil:'load'});await page.waitForFunction(()=>fixture.ready&&typeof defaultState==='function');
  await page.evaluate(({version})=>{
   firebaseUser={uid:'fixture-admin',email:'admin@example.invalid'};
   userProfile={role:'super_admin',active:true,realName:'測試管理員',displayName:'測試管理員'};
   currentRole='admin';activeMode='admin';appPhase='app';activeTab='settings';
   state=defaultState();state.registrationFlowVersion=version;state.meta.registrationFlowVersion=version;state.meta.registrationEnabled=true;state.meta.registrationCapacity=128;
   // Isolate cloud transport while exercising actual production modal and navigation.
   resolveAndJoinTournamentByCode=async code=>{state.cloudCode=code;return {ok:true,code};};
   window.cloudSync.createRoom=async payload=>{fixture.calls.push(['create',JSON.parse(JSON.stringify(payload))]);return await new Promise(resolve=>fixture.release=resolve);};
   window.cloudSync.subscribe=()=>()=>{};
   enqueueCloudStateWrite=async()=>true;
   saveState=async options=>{fixture.calls.push(['cancel',state.cloudCode]);options.cloudSaved=true;return true;};
   resetSettingsFormDraft();resetRegistrationFormDraft();render();
  },{version});
  await page.locator('#f-name').fill('V3 ranked browser test');
  await page.locator('#f-date').fill('2099-01-01');
  await page.locator('#f-venue-name').fill('測試場地');
  await page.locator('[data-action="set-ladder-mode"][data-mode="ranked"]').click();
  const open=page.locator('#reg-open-at'),close=page.locator('#reg-close-at');
  assert.equal(await open.getAttribute('type'),'datetime-local');
  assert.equal(await close.getAttribute('type'),'datetime-local');
  await open.fill('2099-01-01T10:00');await close.fill('2099-01-01T23:00');
  assert.equal(await open.inputValue(),'2099-01-01T10:00');
  assert.equal(await close.inputValue(),'2099-01-01T23:00');
  await page.locator('[data-action="set-registration-draft-visibility"][data-value="'+visibility+'"]').click();
  // Visibility changes can replace the settings form. Wait for the selected control
  // in the rendered form before filling the fee, including the private case.
  await page.locator('[data-action="set-registration-draft-visibility"][data-value="'+visibility+'"].btn-primary').waitFor();
  if(visibility==='public'){
   await page.locator('#f-checkin').fill('13:00');
   await page.locator('#f-start').fill('15:00');
  }
  const fee=page.locator('#reg-fee');
  await fee.fill('100');
  await fee.blur();
  assert.equal(await fee.inputValue(),'100',visibility+' fee field after blur');
  assert.equal(await page.evaluate(()=>registrationFormDraft.registrationFee),100,visibility+' draft fee before preview');
  // Leave the optional scheduled start blank, then exercise the real preview.
  assert.equal(await page.locator('[data-action="open-registration-publish-preview"]').count(),1);
  await page.locator('[data-action="open-registration-publish-preview"]').click();
  await page.getByText('發布前預覽',{exact:true}).waitFor();
  await page.getByRole('button',{name:'確認發布',exact:true}).click();
  await page.getByRole('dialog',{name:'房間建立中…'}).waitFor();
  assert(await page.getByRole('button',{name:'確認發布',exact:true}).isDisabled());
  await page.waitForFunction(()=>typeof fixture.release==='function');
  await page.evaluate(()=>{handleAction('modal-confirm',{});handleAction('open-registration-publish-preview',{});handleAction('modal-overlay',{});});
  if(outcome==='cancel')await page.getByRole('button',{name:'取消建立',exact:true}).click();
  await page.evaluate(({version,outcome})=>fixture.release(outcome==='failure'?{ok:false}:version===3?{ok:true,code:'BXH-LOCAL1'}:'BXH-LOCAL1'),{version,outcome});
  if(outcome==='success'){
   await page.getByRole('dialog',{name:'房間已完成建立'}).waitFor();
   assert.match(await page.getByRole('dialog').innerText(),/BXH-LOCAL1/);
   await page.getByRole('button',{name:'確認 ✅（返回報名管理）'}).click();
   assert.equal(await page.evaluate(()=>activeTab),'registrations');
  }else if(outcome==='cancel'){
   await page.getByRole('dialog',{name:'房間已取消'}).waitFor();
   assert.equal(await page.evaluate(()=>state.meta.eventCancelled),true);
   await page.getByRole('button',{name:'返回賽事設定'}).click();
   assert.equal(await page.evaluate(()=>activeTab),'settings');
  }else await page.getByRole('dialog',{name:'建立結果尚未確認'}).waitFor();
  const calls=await page.evaluate(()=>fixture.calls);
  const p=calls.find(x=>x[0]==='create')[1];
  if(version===3){
  assert.equal(p.ladderMode,'ranked');assert.equal(p.bronzeMatch,true);assert.equal(p.registrationVisibility,visibility);
  assert.equal(p.startAt,visibility==='public'?'15:00':'');assert.equal(p.registrationFee,100);assert(Number.isSafeInteger(p.registrationCloseAt));assert.equal(p.registrationCloseAt-p.registrationOpenAt,13*60*60*1000);}
  assert.equal(calls.filter(x=>x[0]==='cancel').length,outcome==='cancel'?1:0);
  assert.equal(calls.filter(x=>x[0]==='publish').length,version===3&&outcome==='success'?1:0);
  assert.equal(calls.filter(x=>x[0]==='create').length,1);
  console.log('PASS actual mobile shared form: V'+version+'/'+visibility+'/'+outcome+' (mocked transport)');
  await page.close();
  }
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.kill());
