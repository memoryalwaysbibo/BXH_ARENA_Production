'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const core=fs.readFileSync(path.resolve(__dirname,'../modules/main-app/core.js'),'utf8');
test('390px browser reconnect restarts actual admin listener source, not permission failures',async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1});
  const page=await context.newPage();
  const start=core.indexOf('let adminRosterUnsub=null, adminRosterCode="", adminRosterGeneration=0;'),end=core.indexOf('let myRegistrationsError = null;',start);
  assert.ok(start>=0&&end>start);
  await page.setContent('<div role="status" id="status"></div>');
  await page.addScriptTag({content:`
   let state={id:'room-a',cloudCode:'BXH-DEMO',meta:{registrationEnabled:true}},activeTab='people',appPhase='app',currentRole='admin';
   let firebaseUser={uid:'admin'},userProfile={role:'admin',active:true},peopleRosterBusy=false;
   let adminRegistrationsCache=null,adminRegistrationsError=null,adminRegistrationsLoading=false,peopleRosterSyncStatus=null;
   const currentAuthUid=()=>firebaseUser.uid,isTester=()=>false,isCommunityRoomOwner=()=>false,isCommunityQuickRegistration=()=>false;
   const hasAdminAccess=()=>true,cloudAvailable=()=>true,mapRegistrationError=e=>e.code;
   function resetAdminRegistrationsCache(){adminRegistrationsCache=null;adminRegistrationsError=null;}
   function renderPreservingScroll(){document.getElementById('status').textContent=adminRegistrationsError||'ready';}
   const callbacks=[];
   window.cloudSync={async connect(){},subscribeRegistrationsForAdmin(code,next,error){callbacks.push({code,error});return ()=>{};}};
   ${core.slice(start,end)}
   window.fixture={start:startAdminRosterWatch,fail:code=>callbacks.at(-1).error({code}),count:()=>callbacks.length,
    exhaust:()=>{adminRosterRetryAttempt=5;},stop:stopAdminRosterWatch};
  `});
  await page.evaluate(()=>fixture.start());
  await context.setOffline(true);
  await page.evaluate(()=>{fixture.exhaust();fixture.fail('unavailable');});
  assert.equal(await page.locator('#status').textContent(),'unavailable');
  await context.setOffline(false);
  await page.waitForFunction(()=>fixture.count()===2);
  await page.evaluate(()=>fixture.fail('permission-denied'));
  await context.setOffline(true);await context.setOffline(false);
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(()=>fixture.count()),2);
  assert.equal(await page.locator('#status').textContent(),'permission-denied');
  await page.evaluate(()=>fixture.stop());
 }finally{await browser.close();}
});
