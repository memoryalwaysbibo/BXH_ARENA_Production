'use strict';
// Full index + unmodified host/router/adapter scripts. Only feature flags and Firebase transport are fixtures.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {MockDB,fixture,user}=require('../referee-certificates/test/mock-db.cjs');
const {createService}=require('../referee-certificates/functions/service.cjs');
const {createPublicSummary}=require('../referee-certificates/functions/public-summary.cjs');
const root=path.join(__dirname,'..'),origin='https://full-host.fixture.test';
const db=new MockDB({...fixture(),'users/admin':user('super_admin',{realName:'測試管理員',displayName:'測試管理員',email:'admin@example.invalid'}),'users/bob':user('player',{realName:'延遲回應甲'}),'users/carol':user('player',{realName:'目前對象乙'}),'users/alice':user('player',{realName:'測試裁判',gameId:'測試裁判'}),'systemConfig/refereeCertificatesV1':{enabled:true,publicSummaryEnabled:true},'refereeCertificateSystem/numbering':{lastIssuedNumber:18},'ladderSystem/current':{currentSeason:'S1',startAt:Date.parse('2026-10-01T00:00:00+08:00'),endAt:Date.parse('2027-01-31T23:59:59.999+08:00'),seasonLengthMonths:4,status:'active'},'ladderSeasons/S1':{seasonId:'S1',status:'active'}});
let gate=true,publicGate=true,holdUid=null,releaseHeld=null,notifyHeld;let heldStarted;
const service=createService(db),pub=createPublicSummary(db),calls=[],errors=[],external=[],served=new Set();
const sdk=`
const auth={currentUser:{uid:'admin',email:'admin@example.invalid',getIdToken:async()=> 'local-fixture'}};
export const initializeApp=()=>({}),getApp=()=>({}),getFirestore=()=>({}),getFunctions=()=>({}),initializeAuth=()=>auth,getAuth=()=>auth;
export const browserLocalPersistence={},browserSessionPersistence={};
export const onAuthStateChanged=(a,cb)=>{setTimeout(()=>cb(a.currentUser),0);return ()=>{};};
export const getRedirectResult=async()=>null;
export const doc=(base,...parts)=>({path:[base.path,...parts].filter(Boolean).join('/')}),collection=doc,collectionGroup=doc;
export const query=(r,...filters)=>({...r,filters}),where=(...x)=>x,orderBy=(...x)=>x,limit=x=>x,or=(...x)=>x;
const snap=(r,value)=>({id:r.path?.split('/').at(-1),exists:()=>value!=null,data:()=>value});
export const getDoc=async r=>snap(r,await window.__fixtureRead(r.path)),getDocFromServer=getDoc;
export const getDocs=async r=>{const rows=await window.__fixtureQuery(r);const docs=rows.map(x=>snap({path:x.path},x.value));return {docs,empty:!docs.length,size:docs.length,forEach:fn=>docs.forEach(fn)};},getCountFromServer=async()=>({data:()=>({count:0})});
export const onSnapshot=(r,cb)=>{setTimeout(()=>{if(typeof cb==='function')cb({docs:[],empty:true,size:0,docChanges:()=>[],forEach:()=>{},exists:()=>false,data:()=>null});},0);return ()=>{};};
export const serverTimestamp=()=>1,increment=x=>x,deleteField=()=>null;
export const setDoc=async()=>{},updateDoc=async()=>{},deleteDoc=async()=>{};
export const writeBatch=()=>({set(){return this},update(){return this},delete(){return this},commit:async()=>{}});
export const httpsCallable=(f,name,options)=>async payload=>{const data=await window.__fixtureCall(name,payload,options);(window.__fixtureCompletions||=[]).push({name,payload});return {data};};
export const signOut=async()=>{},setPersistence=async()=>{},getToken=async()=>({token:'local-fixture'}),initializeAppCheck=()=>({});
export class ReCaptchaEnterpriseProvider{};
`;
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BXH_TEST_BROWSER,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:1100},serviceWorkers:'block'});page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 await page.exposeFunction('__fixtureQuery',r=>db.list(r.path).filter(([,v])=>(r.filters||[]).every(f=>!Array.isArray(f)||f[1]!=='=='||v[f[0]]===f[2])).map(([path,value])=>({path,value})));
 await page.exposeFunction('__fixtureRead',p=>db.read(p)||null);
 let shutdownSnapshot=null,mirrorsAgree=false;
 await page.exposeFunction('__fixtureCall',async(name,payload,options)=>{
  calls.push({name,payload,options});
  if(name==='revertMatchStartV1'){
   assert.equal(payload.action,'read');
   const req=payload.payload;
   const snapshot=shutdownSnapshot;
   assert(snapshot);
   return {ok:true,receipt:{ok:true,code:req.code,roomId:req.roomId,operationId:req.operationId,
    oldDrawId:req.drawId,drawId:snapshot.bracketDraw.id,drawRevision:2},
    privateData:snapshot,publicData:{...snapshot,startedAt:mirrorsAgree?null:req.startedAt},
    privatePhase:'waiting',publicPhase:mirrorsAgree?'waiting':'live',
    privateRegistrationStatus:'closed',publicRegistrationStatus:'closed'};
  }
  if(name==='refereeCertificateService'){const result=await service({auth:{uid:'admin'},data:payload});if(payload.action==='get'&&payload.targetUid===holdUid){notifyHeld();await new Promise(resolve=>releaseHeld=resolve);}return result;}
  if(name==='refereeCertificatePublicSummary')return pub({auth:{uid:'admin'},data:payload});
  if(name==='playerCardService')return payload.action==='search'?{ok:true,players:[{uid:'alice',name:'測試裁判',playerId:'FIXTURE'}],hasMore:false}:{ok:true,card:{uid:'alice',name:'測試裁判',playerId:'FIXTURE'}};
  return {ok:true,items:[],events:[],players:[],entries:[],records:[],invitations:[],notifications:[],unread:0};
 });
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='www.gstatic.com'&&u.pathname.includes('/firebasejs/'))return route.fulfill({contentType:'application/javascript',body:sdk});
  if(u.hostname==='fonts.googleapis.com')return route.fulfill({contentType:'text/css',body:''});
  if(u.hostname==='cdnjs.cloudflare.com'&&u.pathname.includes('qrcode'))return route.fulfill({contentType:'application/javascript',body:'/* optional QR library unused in this flow */'});
  if(u.origin!==origin){external.push(u.origin);return route.abort();}
  let file=path.join(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:''});
  served.add(path.relative(root,file));let body=fs.readFileSync(file);
  if(file.endsWith('/index.html'))body=body.toString().replace(/(BXH_REFEREE_CERTIFICATES_V1\s*=\s*)(?:false|true)/g,'$1'+gate).replace(/(BXH_REFEREE_PUBLIC_SUMMARY_V1\s*=\s*)(?:false|true)/g,'$1'+publicGate);
  return route.fulfill({headers:{date:new Date().toUTCString()},body,contentType:file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':file.endsWith('.ttf')?'font/ttf':'application/octet-stream'});
 });
 await page.goto(origin,{waitUntil:'load'});
 await page.waitForFunction(()=>currentAuthUid()==='admin'&&appPhase==='app');

 // Seed the room after boot. Host HTML, event dispatch and modal stay unmodified.
 await page.evaluate(()=>{
   state=Object.assign(defaultState('fixture-room'),{
     cloudCode:'BXH-DEMO01', archiveStatus:'ongoing', startedAt:1000, drawnAt:900,
     bracketSize:2, bracketDraw:{id:'old-draw',revision:1},
     matches:[{id:'old-match',scoreA:0,scoreB:0,completed:false}]
   });
   window.__revertCalls=[];
   window.cloudSync.revertMatchStartV1={
     capability:s=>({...s,verifiedRoom:true,authorized:true,scoreEvidence:'clear'}),
     submit:async req=>{window.__revertCalls.push(req);throw Error('synthetic lost reply');},
     read:async()=>({ok:true,outcome:'unknown'}),
     preview:async()=>{throw Error('unexpected preview');}
   };
   activeTab='people'; peopleRosterSection='confirmed'; render();
 });
 await page.locator('[data-action="people-section"][data-section="bracket"]').click();
 const panel=page.locator('.people-bracket-card');
 const revert=panel.locator('[data-action="revert-match-start"]');
 assert.match(await panel.textContent(),/比賽中/);
 assert(await revert.isEnabled());
 await revert.click();
 const dialog=page.getByRole('dialog');
 assert(await dialog.getByRole('heading',{name:'確定撤銷開賽？'}).isVisible());
 assert(await dialog.getByRole('button',{name:'確認撤銷開賽'}).isEnabled());
 await dialog.getByRole('button',{name:'取消',exact:true}).click();
 await dialog.waitFor({state:'hidden'});
 assert.deepEqual(await page.evaluate(()=>window.__revertCalls),[]);
 const offlineComplete=update=>page.evaluate(update=>{
   const snapshot=JSON.parse(JSON.stringify(state));
   Object.assign(snapshot,update);
   window.dispatchEvent(new CustomEvent('bxh-offline-operation-synced',{
     detail:{op:{tournamentCode:state.cloudCode},result:{state:snapshot}}
   }));
 },update);
 await offlineComplete({updatedAt:1200});
 assert.equal(await page.evaluate(()=>state.updatedAt),1200,'same-room same-draw sync still applies');
 await offlineComplete({bracketDraw:{id:'prior-draw'},updatedAt:1300});
 assert.equal(await page.evaluate(()=>state.bracketDraw.id),'old-draw','older draw must not replace the current draw');
 await page.evaluate(()=>{state.matches[0].scoreA=1;render();});
 assert(await revert.isDisabled());
 assert.match(await revert.getAttribute('title'),/已有比賽紀錄/);

 await page.evaluate(()=>{state.matches[0].scoreA=0;render();});
 await revert.click();
 await dialog.getByRole('button',{name:'確認撤銷開賽'}).click();
 const check=panel.locator('[data-action="revert-match-start-check"]');
 await check.waitFor();
 await offlineComplete({startedAt:null,drawnAt:null,bracketSize:0,matches:[]});
 assert.equal(await page.evaluate(()=>state.startedAt),1000,'offline sync must wait for verified readback');
 assert(await revert.isDisabled());
 await check.click();
 await check.waitFor();
 await page.evaluate(()=>{
   window.__heldTransport=window.cloudSync.revertMatchStartV1;
   delete window.cloudSync.revertMatchStartV1;
   window.BXH_REVERT_MATCH_START_RELEASE_V1=false;
   revertMatchStartContext=null;
   render();
 });
 assert.match(await panel.textContent(),/雲端確認服務暫停/);
 assert.equal(await check.count(),0);
 assert.equal(await page.evaluate(()=>bracketCommitBlocked()&&peopleRosterMutationLocked()),true);
 await offlineComplete({startedAt:null,drawnAt:null,bracketSize:0,matches:[]});
 assert.equal(await page.evaluate(()=>state.startedAt),1000);
 shutdownSnapshot=await page.evaluate(()=>({
   ...state,startedAt:null,drawnAt:null,bracketSize:0,matches:[],courtAssignments:{},rosterLocked:false,
   meta:{...state.meta,registrationStatus:'closed'},
   bracketDraw:{id:'shutdown-reverted',revision:2,cancelled:true},updatedAt:2000
 }));
 await page.evaluate(()=>{window.BXH_REVERT_MATCH_START_READBACK_V1=true;render();});
 assert.equal(await revert.count(),0);
 assert.equal(calls.filter(c=>c.name==='revertMatchStartV1').length,0);
 await check.click();
 await page.waitForFunction(()=>window.__fixtureCompletions?.filter(c=>c.name==='revertMatchStartV1').length===1);
 await check.waitFor();
 assert.equal(await page.evaluate(()=>bracketCommitBlocked()&&state.startedAt===1000),true);
 mirrorsAgree=true;
 await check.click();
 await page.waitForFunction(()=>state.startedAt===null&&!peopleRosterMutationLocked()&&!bracketCommitBlocked());
 assert.equal(await check.count(),0);
 assert.equal(await revert.count(),0);
 assert.equal(await page.evaluate(()=>window.__revertCalls.length),1);
 const readonlyCalls=calls.filter(c=>c.name==='revertMatchStartV1');
 assert.deepEqual(readonlyCalls.map(c=>c.payload.action),['read','read']);
 assert.equal(readonlyCalls[0].payload.payload.operationId,readonlyCalls[1].payload.payload.operationId);
 assert.equal(external.length,0,external.join(','));
 console.log('PASS original management panel: stale results stay fenced; shutdown readback unlocks only after matched mirrors');
 } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
