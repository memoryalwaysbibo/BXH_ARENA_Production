'use strict';
// V19 independent visual-only check. Fixed product browser renderer and CSS,
// synthetic room and clock, no Firebase/remote runtime, no product writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const pin='a7e46becebda176090ac4c08606c2080575a95e8'; // formal base for the A+B candidate blobs below
const core=read('modules/main-app/core.js'),hash=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
// IAM V4 changes only the single-account import. Retain both older byte checks.
assert.equal(hash(core),'6d34e1ffa6481eedb0ebfa45a5cf83d3f01b00bf');
const v3Core=core.replace('single-account.mjs?v=4','single-account.mjs?v=3');
// IAM V3: pin the reviewed candidate and verify the prior renderer byte-for-byte.
assert.equal(hash(v3Core),'d5d37e0be49168b682933250db2284389b2c6629');
const beforeArchiveUI=v3Core
  .replace('封存與還原</button><small> 查看最近紀錄或預覽單筆影響','刪除帳號</button><small> 先預覽單筆影響')
  .replace('single-account.mjs?v=3','single-account.mjs?v=1')
  .replace('無法開啟封存紀錄','無法開啟刪除預覽');
assert.equal(hash(beforeArchiveUI),'0a8f022ba741ae0f3e090aa1fa4dc050ff959430');
assert.equal(hash(read('client-entrance-theme.css')),'7749193e33260821fb4b5e7e5a6d91e4480d23a1');
function fn(name){
 const m=new RegExp('^function '+name+'\\(','m').exec(core);assert(m,name);
 const start=m.index,line=core.slice(start,core.indexOf('\n',start));
 return /\}\s*$/.test(line)?line:core.slice(start,core.indexOf('\n}',start)+2);
}
const logo=core.match(/^const LOGO_SRC = ("data:image\/png;base64,[A-Za-z0-9+/=]+");$/m);assert(logo);
const logoBytes=Buffer.from(JSON.parse(logo[1]).split(',')[1],'base64');
assert.equal(logoBytes.readUInt32BE(0),0x89504e47);
const logoSha=crypto.createHash('sha256').update(logoBytes).digest('hex');
assert.equal(logoSha,'d0634af25484f4c59d8ae87e588f3bcd6d31b2c161b3ffc97fb0ce0ee0d643b6');
const assetBlob=bytes=>crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
assert.equal(assetBlob(fs.readFileSync(path.join(root,'assets/noel.webp'))),'09d2a05089e5017be839a5bd8ca14a11a81efeb0');
assert.equal(hash(read('modules/main-app/registration-utils.js')),'008d7beeb63a874bad86ec0f15715134ac7a2341');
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
 clock=start;refreshes=0;tournamentDetailBoundaryState=null;tournamentDetailMyRegs=[];tournamentDetailMyReg=null;
 tournamentDetailData={code,name:'BXH V19 合成報名畫面驗收',capacity:16,confirmedCount:12,waitlistEnabled:true,waitlistCapacity:8,waitlistCount:3,coverUrl:'https://firebasestorage.googleapis.com/v0/b/bxh-arena.firebasestorage.app/o/room-posters%2FV19-SYNTHETIC.svg',targetGroup:'open',formatType:'single',eventDate:'2027-01-03',startAt:'21:00',checkInAt:'20:00',fee:0,location:'BXH 合成測試｜非實體活動',registrationEnabled:true,registrationStatus:'open',registrationOpenAt:open,registrationCloseAt:open+86400000};
 if(state!=='scheduled') tournamentDetailData.registrationOpenAt=start-1000;
 if(state==='waitlist-open') tournamentDetailData.confirmedCount=16;
 if(state==='closed') tournamentDetailData.registrationCloseAt=start-1;
 if(state==='registered')tournamentDetailMyRegs=[{status:'confirmed',participantName:'合成長姓名測試選手'},{status:'waitlist',participantName:'家庭合成選手',familyPlayerId:'child',waitRank:4}];
 document.body.innerHTML=renderTournamentDetailScreen();
}
// Separate A-only long registration fixture: all existing eight visual states remain unchanged.
function renderScrollFenceState(){
 renderState('registered');
 tournamentDetailMyRegs=Array.from({length:8},(_,i)=>({status:'confirmed',participantName:'合成捲動驗收選手 '+(i+1),...(i?{familyPlayerId:'scroll-child-'+i}:{})}));
 document.body.innerHTML=renderTournamentDetailScreen();
}
window.v19Visual={renderState,renderScrollFenceState,setClock:n=>{clock=n;tickRegistrationCountdowns();},open,start,getRefreshes:()=>refreshes};
`;
const sources=[logo[0],labels[0],read('modules/main-app/registration-utils.js'),
 'const {normalizeRegistrationStatusValue,normalizeDateTime,registrationCountdownText,registrationCountdownUrgency}=window.BXHRegistrationUtils;',
 ...['authShellOpen','authBrandHeader','registrationDetailCountdownParts','renderRegistrationCountdown','tickRegistrationCountdowns','getEffectiveRegistrationStatus','renderTournamentDetailBrand','renderTournamentDetailScreen'].map(fn),synthetic].join('\n');
async function run(browser,outputDir){
const output=outputDir?path.resolve(outputDir,'v19-final-visual'):null;if(output)fs.mkdirSync(output,{recursive:true});
const report={pin,coreBlob:hash(core),cssBlob:hash(read('client-entrance-theme.css')),logoSha,themes,widths:[320,390,430],rows:[],blockedExternal:[],missingLocal:[],artifactBytes:0,failures:[],totals:{passed:0,failed:0,errors:0,notRun:0},summary:null};
const cap=12*1000*1000,origin='https://v19-visual.invalid';
const types={'.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.gif':'image/gif','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.ico':'image/x-icon'};
const write=(file,bytes)=>{assert(report.artifactBytes+bytes.length<cap-1000000,'visual artifact cap');assert(report.artifactBytes+bytes.length<cap-3000000,'reserve aggregate measurements within same cap');if(output){fs.writeFileSync(path.join(output,file),bytes);report.artifactBytes+=bytes.length;}};
async function stats(page){
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));for(const a of document.getAnimations()){try{Number.isFinite(a.effect.getComputedTiming().endTime)?a.finish():a.cancel();}catch{}}});
 return page.evaluate(()=>{
  const el=s=>document.querySelector(s),r=x=>x.getBoundingClientRect(),scroll=el('.auth-scroll'),brand=el('.tournament-detail-brand'),logo=el('.tournament-v19-brand-logo'),title=el('.tournament-v12-title .panel-title'),badge=el('.tournament-v19-status'),action=el('.tournament-v12-action'),clock=el('.registration-clock-value'),day=el('.registration-clock-day'),clockBox=el('[data-registration-detail-clock]');
  const range=document.createRange();if(clock)range.selectNodeContents(clock);
  const shell=el('.tournament-v19-registration-shell'),detail=el('.tournament-v12-detail'),brandText=el('.tournament-v19-brand-text'),poster=el('.arena-entry-cover'),eventCopy=el('.tournament-v19-event-copy'),zeroDay=el('.registration-clock-zero-day');
  const eventHeading=el('.tournament-v19-event-heading'),dateTiles=detail.querySelector('.tournament-summary-panel .tournament-v12-two'),panels=[...detail.querySelectorAll('.tournament-detail-panel')];
  const dimensions=x=>x?{top:r(x).top,bottom:r(x).bottom,left:r(x).left,right:r(x).right,width:r(x).width,height:r(x).height}:null;
  const panelStyles=panels.map(x=>({className:x.className,box:dimensions(x),background:getComputedStyle(x).backgroundColor,image:getComputedStyle(x).backgroundImage,border:getComputedStyle(x).borderTopWidth,padding:getComputedStyle(x).padding}));
  const numeric=clock?[...clock.querySelectorAll('.registration-clock-digit')]:[],visibleDay=day&&!day.hidden?day:zeroDay;
  const primary=action.querySelector('[data-participant-mode="self"]'),child=action.querySelector('[data-participant-mode="children"]'),cancel=action.querySelector('[data-action="cancel-my-registration"]');
  const cssColor=value=>{const c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('2d');g.fillStyle=value;g.fillRect(0,0,1,1);return [...g.getImageData(0,0,1,1).data]};
  const luminance=rgb=>rgb.slice(0,3).map(x=>{x=x/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
  const contrast=btn=>{if(!btn)return null;const a=cssColor(getComputedStyle(btn).color),b=cssColor(getComputedStyle(btn).backgroundColor);if(b[3]!==255)return null;const l1=luminance(a),l2=luminance(b);return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);};
  const rectLines=x=>{const q=document.createRange();q.selectNodeContents(x);return q.getClientRects().length};
  const registeredRows=[...action.querySelectorAll('.tournament-v19-registered-row')].map(x=>{const a=x.querySelector('.label'),b=x.querySelector('.value');return {name:a.textContent,status:b.textContent,aligned:r(a).top<=r(b).bottom&&r(b).top<=r(a).bottom,inside:r(a).left>=r(x).left-1&&r(b).right<=r(x).right+1}});
  const quota=[...detail.querySelectorAll('.tournament-v19-quota-progress')].map(x=>({label:x.getAttribute('aria-label'),value:x.value,max:x.max}));
  const box=btn=>btn?{x:r(btn).left,y:r(btn).top,bottom:r(btn).bottom,w:r(btn).width,h:r(btn).height,parentW:r(btn.parentElement).width,contrast:contrast(btn),color:getComputedStyle(btn).color}:null;
  const css=x=>x?getComputedStyle(x):null;
  return {theme:document.documentElement.dataset.bxhTheme,layout:{viewportHeight:scroll.clientHeight,scrollHeight:scroll.scrollHeight,scrollTop:scroll.scrollTop,detail:dimensions(detail),brand:dimensions(brand),brandText:dimensions(brandText),logo:dimensions(logo),eventHeading:dimensions(eventHeading),eventCopy:dimensions(eventCopy),dateTiles:dimensions(dateTiles),dateGap:dateTiles?r(dateTiles).top-r(eventCopy).bottom:null,posterGridArea:poster?getComputedStyle(poster).gridArea:null,headingPseudo:getComputedStyle(eventHeading,'::before').content,headingPseudoDisplay:getComputedStyle(eventHeading,'::before').display,panels:panelStyles,bottomPane:getComputedStyle(detail).backgroundImage},brandGroupWidth:r(brandText).right-r(logo).left,brandLeft:r(logo).left,brandBottom:r(brand).bottom,brandBorder:getComputedStyle(brand).borderTopWidth,brandBackground:getComputedStyle(brand).backgroundColor,brandPlate:getComputedStyle(brand).backgroundImage,logoHeight:r(logo).height,brandWordSize:getComputedStyle(brandText.querySelector('strong')).fontSize,subtitleSize:getComputedStyle(brandText.querySelector('span')).fontSize,posterVisible:!!poster&&poster.complete&&poster.naturalWidth>0,posterTop:poster?r(poster).top:null,posterBottom:poster?r(poster).bottom:null,posterRight:poster?r(poster).right:null,eventCopyLeft:r(eventCopy).left,eventCopyTop:r(eventCopy).top,sectionTop:r(detail).top,gradient:getComputedStyle(detail).backgroundImage,shellBackground:getComputedStyle(shell).backgroundImage,shellBackgroundSize:getComputedStyle(shell).backgroundSize,quota,registeredRows,primary:box(primary),child:box(child),cancel:box(cancel),visibleDay:visibleDay&&getComputedStyle(visibleDay).display!=='none'?(visibleDay===day?getComputedStyle(day,'::before').content.replace(/^"|"$/g,''):zeroDay.textContent):null,dayWidth:visibleDay&&getComputedStyle(visibleDay).display!=='none'?r(visibleDay).width:0,numeric:numeric.map(x=>({text:x.textContent,unit:x.dataset.clockUnit,w:r(x).width,lines:rectLines(x),inside:r(x).left>=r(clock).left-1&&r(x).right<=r(clock).right+1})),zeroIcon:clock&&getComputedStyle(clock,'::before').content,logoLoaded:logo.complete&&logo.naturalWidth>0&&logo.naturalHeight>0,logoW:logo.naturalWidth,logoH:logo.naturalHeight,logoSrc:logo.getAttribute('src').startsWith('data:image/png;base64,'),viewTop:r(scroll).top,brandTop:r(brand).top,brandRight:r(brand).right,viewRight:r(scroll).right,titleTop:r(title).top,scrollOverflow:scroll.scrollWidth-scroll.clientWidth,status:badge.dataset.registrationViewStatus,badgeLabel:badge.textContent,buttonActions:[...action.querySelectorAll('button[data-action]:not([disabled])')].map(x=>x.dataset.action),day:day&&!day.hidden?day.textContent:'',clock:clock?.textContent||'',clockMessage:clockBox?.dataset.clockMessage||'',expired:clockBox?.dataset.expired||'',clockLines:clock?range.getClientRects().length:0,clockInside:!clock||r(clock).left>=r(clockBox).left-1&&r(clock).right<=r(clockBox).right+1,clockNumeric:css(clock)?.fontVariantNumeric||'',clockColor:css(clock)?.color||'',clockFont:css(clock)?.fontFamily||'',badgeColor:css(badge).color,background:css(brand).backgroundColor,refreshes:window.v19Visual.getRefreshes()};
 });
}
// Assertions are individually collected. Conditions have not been weakened.
// A failed assertion cannot prevent another independently runnable check.
const states=['crossday','dayBoundary','oneSecond','zero','open','waitlist-open','closed','registered'];
function errorText(e){return {name:e?.name||'Error',message:String(e?.message||e).slice(0,1200)}}
function fail(sample,kind,label,e){
 const item={theme:sample.theme,width:sample.width,state:sample.state,kind,label,...errorText(e)};
 report.failures.push(item);sample.failures.push(report.failures.length-1); // index into report.failures
 if(kind==='ASSERTION_FAILED'){sample.failed++;report.totals.failed++}
 else if(kind==='NOT_RUN'){sample.notRun++;report.totals.notRun++}
 else{sample.errors++;report.totals.errors++}
}
function collect(sample,fn,label=fn.toString()){
 try{fn();sample.passed++;report.totals.passed++}
 catch(e){fail(sample,e?.code==='ERR_ASSERTION'?'ASSERTION_FAILED':'ERROR',label,e)}
}
function sampleRecord(theme,width,state){return {theme,width,state,passed:0,failed:0,errors:0,notRun:0,failures:[],status:'NOT_RUN',metrics:null,screenshots:[]}}
function baseChecks(row,width,theme,T){
 const check=(fn,label)=>collect(T,fn,label);
 check(()=>assert(row.brandBorder==='0px'&&row.brandBackground==='rgba(0, 0, 0, 0)'&&row.brandPlate==='none','brand plate/border'));
 check(()=>assert(row.logoHeight>=44&&row.logoHeight<=48,'logo height'));
 check(()=>assert(row.brandLeft>=0&&row.brandLeft<=18,'brand left position'));
 check(()=>assert(row.brandGroupWidth>row.logoHeight&&row.brandLeft+row.brandGroupWidth<=row.viewRight+1,'brand group within viewport'));
 if(width===390)row.brandTarget180to195=row.brandGroupWidth>=180&&row.brandGroupWidth<=195;
 check(()=>assert(row.posterVisible&&Math.abs(row.posterTop-row.eventCopyTop)<=2&&row.posterRight<=row.eventCopyLeft+1,'poster/title alignment'));
 check(()=>assert(row.gradient.includes('linear-gradient'),'content gradient missing'));
 check(()=>assert.deepEqual(row.quota.map(x=>[x.label,x.max]),[['正取名額使用量',16],['備取名額使用量',8]]));
 check(()=>assert.equal(row.quota[1].value,3));
 if(theme==='noel'){
  check(()=>{
   // Computed CSS may omit the second auto in each background-size layer.
   // Require exactly the original gradient + Noel portrait, in that order.
   const layers=row.shellBackgroundSize.split(',').map(s=>s.trim().replace(/\s+/g,' '));
   const background=/^linear-gradient\((?:[^()]|\([^()]*\))*\),\s*url\("([^"]+)"\)$/.exec(row.shellBackground);
   assert(background&&/\/assets\/noel\.webp\?v=20261216$/.test(background[1])&&layers.length===2&&/^(?:auto|auto auto)$/.test(layers[0])&&/^(?:100%|100% auto)$/.test(layers[1]),'original Noel portrait scale');
  });
  check(()=>assert(row.sectionTop>=width*.42,'Noel shared art space insufficient'));
 }
 check(()=>assert.equal(row.theme,theme));
 check(()=>assert(row.logoLoaded&&row.logoSrc,'authentic source logo failed to decode'));
 check(()=>assert(row.logoW===logoBytes.readUInt32BE(16)&&row.logoH===logoBytes.readUInt32BE(20),'unexpected logo dimensions'));
 check(()=>assert(row.brandTop>=row.viewTop-1&&row.titleTop>=row.viewTop-1,'header clipped'));
 check(()=>assert(row.brandRight<=row.viewRight+1,'brand overflow'));
 check(()=>assert(row.scrollOverflow<=1,'horizontal overflow'));
}
function stateChecks(row,state,T){
 const check=(fn,label)=>collect(T,fn,label);
 if(state==='crossday'){
  check(()=>assert.equal(row.status,'scheduled'));check(()=>assert.equal(row.day,'2天'));check(()=>assert.equal(row.clock,'03:25:45'));check(()=>assert.equal(row.visibleDay,'02'));
  check(()=>assert.deepEqual(row.numeric.map(x=>[x.text,x.unit]),[['03','時'],['25','分'],['45','秒']]));check(()=>assert.equal(row.numeric.length,3));
  check(()=>assert(row.numeric.every(x=>x.lines===1&&x.inside&&Math.abs(x.w-row.dayWidth)<=2),'four equal numeric columns'));
  check(()=>assert(row.clockInside));check(()=>assert.match(row.clockNumeric,/tabular-nums/));check(()=>assert.equal(row.buttonActions.length,0));
 }else if(state==='dayBoundary'){
  check(()=>assert.equal(row.day,''));check(()=>assert.equal(row.clock,'23:59:59'));check(()=>assert.equal(row.visibleDay,'00'));check(()=>assert.equal(row.numeric.length,3));
  check(()=>assert(row.numeric.every(x=>x.lines===1&&x.inside&&Math.abs(x.w-row.dayWidth)<=2),'four visible numeric columns at day boundary'));check(()=>assert(row.clockInside));
 }else if(state==='oneSecond'){
  check(()=>assert.equal(row.clock,'00:00:01'));check(()=>assert.equal(row.visibleDay,'00'));check(()=>assert.equal(row.numeric.length,3));check(()=>assert(row.numeric.every(x=>x.lines===1&&x.inside)));check(()=>assert(row.clockInside));
 }else if(state==='zero'){
  check(()=>assert.equal(row.clock,'時間已到，確認報名狀態中…'));check(()=>assert.equal(row.clockMessage,'true'));check(()=>assert.equal(row.expired,'true'));check(()=>assert.equal(row.refreshes,1));check(()=>assert.equal(row.buttonActions.length,0));
  check(()=>assert.equal(row.visibleDay,null));check(()=>assert.equal(row.numeric.length,0));check(()=>assert(row.zeroIcon.includes('◷')));
 }else{
  check(()=>assert.equal(row.status,state==='registered'?'open':state));
  check(()=>assert.equal(row.buttonActions.includes('submit-tournament-registration'),state!=='closed'));
  if(state==='open'||state==='waitlist-open'){
   check(()=>assert(row.primary&&row.child&&Math.abs(row.primary.w-row.primary.parentW)<=1&&Math.abs(row.child.w-row.child.parentW)<=1&&row.child.y>=row.primary.bottom-1,'full-width stacked player/child actions'));
   if(row.primary)check(()=>assert(row.primary.contrast>=4.5,'primary CTA contrast'));
   else fail(T,'NOT_RUN','primary CTA contrast',new Error('primary button not found'));
  }else if(state==='registered'){
   check(()=>assert.equal(row.registeredRows.length,2));check(()=>assert(row.registeredRows.every(x=>x.aligned&&x.inside),'participant and status row'));
   check(()=>assert(row.child&&Math.abs(row.child.w-row.child.parentW)<=1&&row.child.contrast>=4.5,'registered child full-width CTA'));check(()=>assert(row.cancel&&row.cancel.h>=44,'cancel touch target'));check(()=>assert(!row.primary));
  }
 }
}
function selectedScreenshot(theme,width,state){
 return state==='crossday'&&(theme==='gold'||theme==='noel'||(width===390&&['directive','three-gods'].includes(theme)))||
        state==='zero'&&theme==='noel'&&width===390||
        theme==='gold'&&width===390&&['open','registered'].includes(state);
}
async function capture(page,T,name){
 if(!output)return;
 if(report.artifactBytes>=cap-3000000){fail(T,'NOT_RUN','screenshot '+name,new Error('evidence cap reserve reached; measurements retained'));return;}
 try{write(name,await page.screenshot({type:'png'}));T.screenshots.push(name)}
 catch(e){fail(T,'ERROR','screenshot '+name,e)}
}
async function observe(page,theme,width,state,T){
 let row;
 try{row=await stats(page);T.metrics=row}
 catch(e){fail(T,'ERROR','read rendered DOM measurements',e);T.status='ERROR';return}
 baseChecks(row,width,theme,T);stateChecks(row,state,T);
 if(selectedScreenshot(theme,width,state)||T.failed||T.errors||T.notRun)await capture(page,T,theme+'-'+width+'-'+state+'.png');
 // Capture the same rendered screen's true bottom for optical review, even if
 // an unrelated assertion failed. No new pass conditions are inferred from it.
 if(width===390&&['gold','directive','noel'].includes(theme)&&state==='registered'){
  try{
   T.bottom=await page.locator('.auth-scroll').evaluate(el=>{el.scrollTop=el.scrollHeight;return {scrollTop:el.scrollTop,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight}});
   await capture(page,T,theme+'-'+width+'-bottom.png');
   await page.locator('.auth-scroll').evaluate(el=>{el.scrollTop=0});
  }catch(e){fail(T,'ERROR','measure/capture actual bottom scroll',e)}
 }
 T.status=T.errors||T.notRun?'ERROR':T.failed?'FAIL':'PASS';
}
// A-only scroll evidence deliberately does not change the original 288-sample verdict.
 const scrollThemes=['gold','directive','noel','gundam'];
 const scrollRows=scrollThemes.flatMap(theme=>report.widths.map(width=>({theme,width,status:'NOT_RUN',checks:[],metrics:{},errors:[]})));
 report.scrollA={scope:'isolated browser scroll fence; not physical iOS Safari',rows:scrollRows,summary:null};
 async function observeScrollFence(page,T){
  function check(label,fn){try{fn();T.checks.push({label,status:'PASS'})}catch(e){T.checks.push({label,status:'FAIL',...errorText(e)})}}
  function problem(label,e){T.errors.push({label,...errorText(e)})}
  const snapshot=()=>page.evaluate(()=>{
   const shell=document.querySelector('.auth-shell.tournament-v19-registration-shell');
   const scroll=shell.querySelector(':scope > .auth-scroll'),art=shell.querySelector(':scope > .auth-bg-layer');
   const r=art.getBoundingClientRect(),sheet=getComputedStyle(shell);
   return {outerOverflow:sheet.overflowY,outerOverscroll:sheet.overscrollBehaviorY,innerOverflow:getComputedStyle(scroll).overflowY,innerOverscroll:getComputedStyle(scroll).overscrollBehaviorY,nativePan:getComputedStyle(scroll).touchAction,
    artInert:[art,...art.querySelectorAll('*')].every(n=>getComputedStyle(n).pointerEvents==='none'),
    pseudoInert:['::before','::after'].every(p=>getComputedStyle(shell,p).pointerEvents==='none'),
    sheet:[r.x,r.y,r.width,r.height],outerTop:shell.scrollTop,documentTop:window.scrollY,top:scroll.scrollTop,height:scroll.clientHeight,extent:scroll.scrollHeight};
  });
  const fixed=(a,b)=>a.sheet.every((v,i)=>Math.abs(v-b.sheet[i])<=1)&&b.outerTop===0&&b.documentTop===0;
  try{
   await page.evaluate(()=>window.v19Visual.renderScrollFenceState());
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));for(const a of document.getAnimations()){try{Number.isFinite(a.effect.getComputedTiming().endTime)?a.finish():a.cancel();}catch{}}});
   const scroll=page.locator('.auth-shell.tournament-v19-registration-shell > .auth-scroll');
   T.metrics.start=await snapshot();
   const a=T.metrics.start;
   check('exactly inner vertical scroll owner; overscroll fences',()=>assert(a.outerOverflow==='hidden'&&a.outerOverscroll==='none'&&a.innerOverflow==='auto'&&a.innerOverscroll==='none'&&a.nativePan==='pan-y'));
   check('decorative layers and pseudo art not hit targets',()=>assert(a.artInert&&a.pseudoInert));
   check('long genuine detail starts scrollable and clear',()=>assert(a.extent>a.height&&a.top===0&&a.outerTop===0&&a.documentTop===0));
   try{
    await page.mouse.move(T.width/2,Math.min(310,a.height/2));
    await page.mouse.wheel(0,-650);await page.waitForTimeout(80);
    T.metrics.topEdge=await snapshot();
    check('top overscroll does not displace background or parent',()=>assert(fixed(a,T.metrics.topEdge)&&T.metrics.topEdge.top===0));
   }catch(e){problem('top edge input',e)}
   try{
    await page.mouse.wheel(0,460);
    await page.waitForFunction(()=>document.querySelector('.auth-shell.tournament-v19-registration-shell > .auth-scroll').scrollTop>0,null,{timeout:3000});
    T.metrics.middle=await snapshot();
    check('ordinary wheel scroll advances content only',()=>assert(T.metrics.middle.top>0&&fixed(a,T.metrics.middle)));
   }catch(e){problem('ordinary inner scroll',e)}
   try{
    await scroll.evaluate(n=>{n.scrollTop=n.scrollHeight;});
    await page.mouse.move(T.width/2,Math.min(310,a.height/2));await page.mouse.wheel(0,650);await page.waitForTimeout(80);
    T.metrics.bottomEdge=await snapshot();
    check('bottom remains reachable and background fixed',()=>assert(Math.abs(T.metrics.bottomEdge.top-(T.metrics.bottomEdge.extent-T.metrics.bottomEdge.height))<=2&&fixed(a,T.metrics.bottomEdge)));
   }catch(e){problem('bottom edge input',e)}
   try{
    const cancel=page.locator('.tournament-v12-action [data-action="cancel-my-registration"]:enabled');
    const count=await cancel.count();
    check('registered cancel is still present',()=>assert.equal(count,1));
    if(count===1){
     // Trial click verifies real hit target/actionability without invoking any transaction.
     await cancel.click({trial:true,timeout:3000});
     const bounds=await cancel.boundingBox();
     check('cancel remains at least 44px',()=>assert(bounds&&bounds.height>=44));
     check('cancel is actionable without transaction',()=>true);
    }
   }catch(e){problem('registered cancel actionability',e)}
  }catch(e){problem('scroll-fence fixture/measurement',e)}
  T.status=T.errors.length?'ERROR':T.checks.length!==9||T.checks.some(x=>x.status==='FAIL')?'FAIL':'PASS';
  console.log('SCROLL_A sample',JSON.stringify(T));
 }
 const batch=sampleRecord('batch',0,'summary');
try{
 for(const theme of themes)for(const width of report.widths){
  const pair={theme,width,samples:Object.fromEntries(states.map(state=>[state,sampleRecord(theme,width,state)])),noelAssetServed:false};
  report.rows.push(pair);
  let context,page;
  try{
   context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
   page=await context.newPage();
    await context.route('**/*',async route=>{
     const u=new URL(route.request().url());
     if(u.href==='https://firebasestorage.googleapis.com/v0/b/bxh-arena.firebasestorage.app/o/room-posters%2FV19-SYNTHETIC.svg')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="90" height="120"><rect width="90" height="120" fill="#25303d"/><text x="45" y="55" text-anchor="middle" fill="#f4d48b" font-size="14">BXH</text><text x="45" y="73" text-anchor="middle" fill="white" font-size="9">SYNTHETIC</text></svg>'});
     if(u.origin!==origin){report.blockedExternal.push(u.origin);return route.abort();}
     if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html data-bxh-theme="'+theme+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+links.map(x=>'<link rel="stylesheet" href="'+x+'">').join('')+'</head><body></body></html>'});
     const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)),type=types[path.extname(file).toLowerCase()];
     if(!file.startsWith(root+path.sep)||!type||!fs.existsSync(file)||!fs.statSync(file).isFile()){report.missingLocal.push(u.pathname);return route.abort();}
     if(u.pathname==='/assets/noel.webp')pair.noelAssetServed=true;
     return route.fulfill({contentType:type,body:fs.readFileSync(file)});
    });

   await page.goto(origin+'/',{waitUntil:'load'});
   await page.addScriptTag({content:sources});
  }catch(e){
   for(const T of Object.values(pair.samples))fail(T,'NOT_RUN','page/context setup',e);
   if(context)try{await context.close()}catch(err){fail(batch,'ERROR','close failed setup context',err)}
   continue;
  }
  try{
   let scheduled=false;
   try{await page.evaluate(()=>window.v19Visual.renderState('scheduled'));scheduled=true}
   catch(e){fail(pair.samples.crossday,'NOT_RUN','render scheduled',e)}
   if(scheduled)await observe(page,theme,width,'crossday',pair.samples.crossday);
   for(const state of ['dayBoundary','oneSecond','zero']){
    const T=pair.samples[state];
    if(!scheduled){fail(T,'NOT_RUN','scheduled setup failed',new Error('no scheduled DOM'));continue}
    try{
     await page.evaluate(s=>{const v=window.v19Visual;if(s==='dayBoundary')v.setClock(v.open-86399000);else if(s==='oneSecond')v.setClock(v.open-1000);else{v.setClock(v.open);v.setClock(v.open+1000)}},state);
    }catch(e){fail(T,'NOT_RUN','apply clock transition',e);continue}
    await observe(page,theme,width,state,T);
   }
   for(const state of ['open','waitlist-open','closed','registered']){
    const T=pair.samples[state];
    try{await page.evaluate(s=>window.v19Visual.renderState(s),state)}catch(e){fail(T,'NOT_RUN','render independently requested state',e);continue}
    await observe(page,theme,width,state,T);
    if(state==='registered'){
     const A=scrollRows.find(x=>x.theme===theme&&x.width===width);
     if(A)await observeScrollFence(page,A);
    }
   }
  }catch(e){
   fail(batch,'ERROR','unexpected pair execution error '+theme+'/'+width,e);
   for(const T of Object.values(pair.samples))if(T.status==='NOT_RUN'&&!T.notRun)fail(T,'NOT_RUN','pair interrupted',e);
  }finally{try{await context.close()}catch(e){fail(batch,'ERROR','close pair context',e)}}
  console.log('VISUAL sample',theme,width,Object.fromEntries(states.map(x=>[x,pair.samples[x].status])));
 }
 collect(batch,()=>assert.equal(report.rows.length,36));
 collect(batch,()=>assert(!report.missingLocal.some(x=>/\.css$/i.test(x)),'shipped stylesheet missing'));
}catch(e){fail(batch,'ERROR','unexpected visual matrix error',e)}
finally{
 const expected=themes.length*report.widths.length*states.length,seen=report.rows.flatMap(p=>Object.values(p.samples));
 for(const theme of themes)for(const width of report.widths)if(!report.rows.some(x=>x.theme===theme&&x.width===width)){
  const pair={theme,width,noelAssetServed:false,samples:Object.fromEntries(states.map(state=>[state,sampleRecord(theme,width,state)]))};report.rows.push(pair);
  for(const T of Object.values(pair.samples))fail(T,'NOT_RUN','matrix interrupted before setup',new Error('not executed'));
 }
 for(const pair of report.rows)for(const T of Object.values(pair.samples))if(T.status==='NOT_RUN'&&!T.notRun)fail(T,'NOT_RUN','no completed observation',new Error('not executed'));
 report.blockedExternal=[...new Set(report.blockedExternal)];report.missingLocal=[...new Set(report.missingLocal)];
 const samples=report.rows.flatMap(p=>Object.values(p.samples));report.summary={expectedSamples:expected,observedSamples:samples.filter(T=>T.metrics!==null).length,sampleStatuses:samples.reduce((o,T)=>(o[T.status]=(o[T.status]||0)+1,o),{}),...report.totals,passedAll:report.totals.failed===0&&report.totals.errors===0&&report.totals.notRun===0&&samples.length===expected&&samples.every(T=>T.status==='PASS')};
 console.log('VISUAL aggregate',JSON.stringify(report.summary));
  for(const T of scrollRows)if(T.status==='NOT_RUN')T.errors.push({label:'scroll-fence scene not executed',message:'original context setup or registered observation was interrupted'});
  report.scrollA.summary={expectedSamples:12,observedSamples:scrollRows.filter(T=>T.metrics.start).length,sampleStatuses:scrollRows.reduce((o,T)=>(o[T.status]=(o[T.status]||0)+1,o),{}),passedAll:scrollRows.length===12&&scrollRows.every(T=>T.status==='PASS')};
  console.log('SCROLL_A aggregate',JSON.stringify(report.scrollA.summary));
 if(output){
  let bytes=Buffer.from(JSON.stringify(report));
  if(report.artifactBytes+bytes.length>cap){
   // Preserve complete evidence, not truncated metrics, if unusually large.
   bytes=require('node:zlib').gzipSync(bytes);
   const pointer=Buffer.from(JSON.stringify({summary:report.summary,fullMeasurements:'measurements.json.gz',encoding:'gzip',note:'Complete measurements compressed to stay within the existing evidence cap.'}));
   assert(report.artifactBytes+bytes.length<=cap,'visual evidence cap');
   assert(report.artifactBytes+bytes.length+pointer.length<=cap,'visual evidence cap including index');
   fs.writeFileSync(path.join(output,'measurements.json.gz'),bytes);fs.writeFileSync(path.join(output,'measurements.json'),pointer);
  }else{assert(report.artifactBytes+bytes.length<=cap,'visual evidence cap');fs.writeFileSync(path.join(output,'measurements.json'),bytes);}
 }
}
assert(report.summary.passedAll,'visual matrix has failed, errored or not-run observations; inspect measurements.json');
 assert(report.scrollA.summary.passedAll,'A scroll fence has failed, errored or not-run observations; inspect scrollA in measurements.json');
console.log('PASS 36 skin/width pairs; eight samples each; real embedded logo and countdown renderer/tick; external requests blocked. Synthetic room/context; not full live product or role authorization.');
}
module.exports={run};
