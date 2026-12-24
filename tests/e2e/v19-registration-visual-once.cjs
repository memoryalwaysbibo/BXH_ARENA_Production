'use strict';
// V19 independent visual-only check. Fixed product browser renderer and CSS,
// synthetic room and clock, no Firebase/remote runtime, no product writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const pin='d90791b925eea999e056b9822ac107c4ba450f16';
// Trust only this checkout for these Git subprocesses; never write global config.
const git=(...args)=>cp.execFileSync('git',['-c','safe.directory='+fs.realpathSync(root),...args],{cwd:root,encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD^'),'6329f6c8c5a1599ad3b7c0982c5035e2a1a39056');
assert.equal(git('rev-parse','HEAD~2'),pin);
assert.deepEqual(git('diff','--name-only','--no-renames',pin,'HEAD','--').split('\n').sort(),[
 '.github/workflows/v19-registration-visual-once.yml','tests/e2e/v19-registration-visual-once.cjs'
]);
git('diff','--quiet','HEAD','--');
const core=read('modules/main-app/core.js'),hash=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
assert.equal(hash(core),'4cef650af20d36f9294725e477c4c1bb57bdcd5c');
assert.equal(hash(read('client-entrance-theme.css')),'f67c27d41e9232b3b4817e7d3323cb8b59f849e1');
function fn(name){
 const m=new RegExp('^function '+name+'\\(','m').exec(core);assert(m,name);
 const start=m.index,line=core.slice(start,core.indexOf('\n',start));
 return /\}\s*$/.test(line)?line:core.slice(start,core.indexOf('\n}',start)+2);
}
const logo=core.match(/^const LOGO_SRC = ("data:image\/png;base64,[A-Za-z0-9+/=]+");$/m);assert(logo);
const logoBytes=Buffer.from(JSON.parse(logo[1]).split(',')[1],'base64');
assert.equal(logoBytes.readUInt32BE(0),0x89504e47);
const logoSha=crypto.createHash('sha256').update(logoBytes).digest('hex');
const labels=core.match(/^const REGISTRATION_STATUS_LABELS = .*;$/m);assert(labels);
const themeEnum=core.match(/^const BXH_INTERFACE_THEME_OPTIONS=\[([\s\S]*?)^\];$/m);assert(themeEnum);
const themes=[...themeEnum[1].matchAll(/\bid:"([^"]+)"/g)].map(m=>m[1]);assert.equal(themes.length,11);
assert(core.includes('visibleThemes.unshift({id:"noel"'));themes.push('noel');
const links=[...read('index.html').matchAll(/<link\b[^>]*>/g)].map(m=>m[0]).filter(x=>/rel="stylesheet"/.test(x)).map(x=>x.match(/href="([^"]+)"/)?.[1]).filter(x=>x&&!/^https?:/.test(x));
assert.equal(links.length,46);
const synthetic=String.raw`
const start=Date.UTC(2027,0,1,0,0,0);
let clock=start, refreshes=0;
Date.now=()=>clock;
const code='V19-SYNTHETIC';
Object.assign(window,{
 tournamentDetailCode:code,tournamentDetailData:null,tournamentDetailLoading:false,tournamentDetailError:null,tournamentDetailBusy:false,tournamentDetailChildConfirmed:false,tournamentDetailMyRegs:[],tournamentDetailMyReg:null,tournamentDetailBoundaryState:null,
 userProfile:{realName:'合成測試選手',displayName:'合成測試選手',phone:'',email:'test@example.invalid'},firebaseUser:{uid:'synthetic',email:'test@example.invalid'},
 publicVenueFromTournament:()=>({}),tournamentBattleMode:()=> 'single',tournamentTeamSize:()=>1,
 isUnlimitedCommunityRegistration:()=>false,communityRegistrationParticipantCount:t=>t.confirmedCount,communityRegistrationCapacity:t=>t.capacity,
 isGuestReadOnlyContext:()=>false,publicTournamentRegistrationLocked:()=>false,isCommunityQuickRegistration:()=>true,
 communityRegistrationLocked:()=>false,canCancelCommunityRegistration:()=>true,publicEventLifecycleStatus:()=>({label:'尚未開始'}),
 renderVenueNavigationMenu:()=>'',formatTournamentDetailDateTime:x=>Number.isFinite(x)?new Date(x).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}):'—',
 renderTournamentStandardTemplate:()=>'',renderModal:()=>'',esc:s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'),
 TARGET_GROUP_LABELS:{open:'公開組'},TARGET_GROUP_DESCRIPTIONS:{open:'不限年齡，符合活動規則者皆可參加。'},FORMAT_LABELS:{single:'單淘汰賽'},
 appPhase:'tournament-detail',tickLobbyRegistrationBoundary:()=>{},
 loadTournamentDetail:()=>{refreshes++;tournamentDetailBoundaryState={code,pending:true};},
 isTournamentLobbyVisible:()=>false,requestLobbyRender:()=>{throw Error('unexpected lobby render')},reconcilePublicTournamentsNow:()=>{throw Error('unexpected lobby reconciliation')}
});
const open=start+2*86400000+12345000;
function renderState(state){
 clock=start;refreshes=0;tournamentDetailBoundaryState=null;
 tournamentDetailData={code,name:'BXH V19 合成報名畫面驗收',capacity:16,confirmedCount:12,waitlistEnabled:true,waitlistCapacity:8,waitlistCount:0,targetGroup:'open',formatType:'single',eventDate:'2027-01-03',startAt:'21:00',checkInAt:'20:00',fee:0,location:'BXH 合成測試｜非實體活動',registrationEnabled:true,registrationStatus:'open',registrationOpenAt:open,registrationCloseAt:open+86400000};
 if(state!=='scheduled') tournamentDetailData.registrationOpenAt=start-1000;
 if(state==='waitlist-open') tournamentDetailData.confirmedCount=16;
 if(state==='closed') tournamentDetailData.registrationCloseAt=start-1;
 document.body.innerHTML=renderTournamentDetailScreen();
}
window.v19Visual={renderState,setClock:n=>{clock=n;tickRegistrationCountdowns();},open,start,getRefreshes:()=>refreshes};
`;
const sources=[logo[0],labels[0],read('modules/main-app/registration-utils.js'),
 'const {normalizeRegistrationStatusValue,normalizeDateTime,registrationCountdownText,registrationCountdownUrgency}=window.BXHRegistrationUtils;',
 ...['authShellOpen','authBrandHeader','registrationDetailCountdownParts','renderRegistrationCountdown','tickRegistrationCountdowns','getEffectiveRegistrationStatus','renderTournamentDetailBrand','renderTournamentDetailScreen'].map(fn),synthetic].join('\n');
const output=path.resolve('test-results/v19-visual-only');fs.mkdirSync(output,{recursive:true});
const report={pin,coreBlob:hash(core),cssBlob:hash(read('client-entrance-theme.css')),logoSha,themes,widths:[320,390,430],rows:[],blockedExternal:[],missingLocal:[],artifactBytes:0};
const cap=20*1000*1000,origin='https://v19-visual.invalid';
const types={'.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.gif':'image/gif','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.ico':'image/x-icon'};
const write=(file,bytes)=>{assert(report.artifactBytes+bytes.length<cap-200000,'visual artifact cap');fs.writeFileSync(path.join(output,file),bytes);report.artifactBytes+=bytes.length;};
async function stats(page){
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));for(const a of document.getAnimations()){try{Number.isFinite(a.effect.getComputedTiming().endTime)?a.finish():a.cancel();}catch{}}});
 return page.evaluate(()=>{
  const el=s=>document.querySelector(s),r=x=>x.getBoundingClientRect(),scroll=el('.auth-scroll'),brand=el('.tournament-detail-brand'),logo=el('.tournament-v19-brand-logo'),title=el('.tournament-v12-title .panel-title'),badge=el('.tournament-v19-status'),action=el('.tournament-v12-action'),clock=el('.registration-clock-value'),day=el('.registration-clock-day'),clockBox=el('[data-registration-detail-clock]');
  const range=document.createRange();if(clock)range.selectNodeContents(clock);
  const css=x=>x?getComputedStyle(x):null;
  return {theme:document.documentElement.dataset.bxhTheme,logoLoaded:logo.complete&&logo.naturalWidth>0&&logo.naturalHeight>0,logoW:logo.naturalWidth,logoH:logo.naturalHeight,logoSrc:logo.getAttribute('src').startsWith('data:image/png;base64,'),viewTop:r(scroll).top,brandTop:r(brand).top,brandRight:r(brand).right,viewRight:r(scroll).right,titleTop:r(title).top,scrollOverflow:scroll.scrollWidth-scroll.clientWidth,status:badge.dataset.registrationViewStatus,badgeLabel:badge.textContent,buttonActions:[...action.querySelectorAll('button[data-action]:not([disabled])')].map(x=>x.dataset.action),day:day&&!day.hidden?day.textContent:'',clock:clock?.textContent||'',clockMessage:clockBox?.dataset.clockMessage||'',expired:clockBox?.dataset.expired||'',clockLines:clock?range.getClientRects().length:0,clockInside:!clock||r(clock).left>=r(clockBox).left-1&&r(clock).right<=r(clockBox).right+1,clockNumeric:css(clock)?.fontVariantNumeric||'',clockColor:css(clock)?.color||'',clockFont:css(clock)?.fontFamily||'',badgeColor:css(badge).color,background:css(brand).backgroundColor,refreshes:window.v19Visual.getRefreshes()};
 });
}
function baseChecks(row,width,theme){assert.equal(row.theme,theme);assert(row.logoLoaded&&row.logoSrc,'authentic source logo failed to decode');assert(row.logoW===logoBytes.readUInt32BE(16)&&row.logoH===logoBytes.readUInt32BE(20),'unexpected logo dimensions');assert(row.brandTop>=row.viewTop-1&&row.titleTop>=row.viewTop-1,'header clipped');assert(row.brandRight<=row.viewRight+1,'brand overflow');assert(row.scrollOverflow<=1,'horizontal overflow');}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const theme of themes)for(const width of report.widths){
   const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
   try{
    const page=await context.newPage();
    await context.route('**/*',async route=>{
     const u=new URL(route.request().url());
     if(u.origin!==origin){report.blockedExternal.push(u.origin);return route.abort();}
     if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html data-bxh-theme="'+theme+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+links.map(x=>'<link rel="stylesheet" href="'+x+'">').join('')+'</head><body></body></html>'});
     const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)),type=types[path.extname(file).toLowerCase()];
     if(!file.startsWith(root+path.sep)||!type||!fs.existsSync(file)||!fs.statSync(file).isFile()){report.missingLocal.push(u.pathname);return route.abort();}
     return route.fulfill({contentType:type,body:fs.readFileSync(file)});
    });
    await page.goto(origin+'/',{waitUntil:'load'});
    await page.addScriptTag({content:sources});
    await page.evaluate(()=>window.v19Visual.renderState('scheduled'));
    let row=await stats(page);baseChecks(row,width,theme);
    assert.equal(row.status,'scheduled');assert.equal(row.day,'2天');assert.equal(row.clock,'03:25:45');assert.equal(row.clockLines,1);assert(row.clockInside);assert.match(row.clockNumeric,/tabular-nums/);assert.equal(row.buttonActions.length,0);
    write(theme+'-'+width+'-crossday.png',await page.screenshot({type:'png'}));
    const samples={crossday:row};
    await page.evaluate(()=>window.v19Visual.setClock(window.v19Visual.open-86399000));
    row=await stats(page);baseChecks(row,width,theme);assert.equal(row.day,'');assert.equal(row.clock,'23:59:59');assert.equal(row.clockLines,1);assert(row.clockInside);samples.dayBoundary=row;
    await page.evaluate(()=>window.v19Visual.setClock(window.v19Visual.open-1000));
    row=await stats(page);baseChecks(row,width,theme);assert.equal(row.clock,'00:00:01');assert.equal(row.clockLines,1);assert(row.clockInside);samples.oneSecond=row;
    await page.evaluate(()=>{window.v19Visual.setClock(window.v19Visual.open);window.v19Visual.setClock(window.v19Visual.open+1000);});
    row=await stats(page);baseChecks(row,width,theme);assert.equal(row.clock,'時間已到，確認報名狀態中…');assert.equal(row.clockMessage,'true');assert.equal(row.expired,'true');assert.equal(row.refreshes,1);assert.equal(row.buttonActions.length,0);samples.zero=row;
    if(width===390)write(theme+'-'+width+'-zero.png',await page.screenshot({type:'png'}));
    for(const state of ['open','waitlist-open','closed']){
     await page.evaluate(s=>window.v19Visual.renderState(s),state);
     row=await stats(page);baseChecks(row,width,theme);assert.equal(row.status,state);
     assert.equal(row.buttonActions.includes('submit-tournament-registration'),state!=='closed');samples[state]=row;
     if(theme==='gold'&&width===390)write(theme+'-'+width+'-'+state+'.png',await page.screenshot({type:'png'}));
    }
    report.rows.push({theme,width,samples});
    console.log('PASS visual sample',theme,width);
   }finally{await context.close();}
  }
  assert.equal(report.rows.length,36);
  assert(!report.missingLocal.some(x=>/\.css$/i.test(x)),'shipped stylesheet missing');
  console.log('PASS 36 skin/width pairs; seven samples each; real embedded logo and countdown renderer/tick; external requests blocked. Synthetic room/context; not full live product or role authorization.');
 }finally{
  await browser.close();
  report.blockedExternal=[...new Set(report.blockedExternal)];report.missingLocal=[...new Set(report.missingLocal)];
  write('measurements.json',Buffer.from(JSON.stringify(report,null,2)));
 }
})().catch(e=>{console.error(e);process.exitCode=1});
