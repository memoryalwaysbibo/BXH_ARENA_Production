'use strict';
// V19 independent visual-only check. Fixed product browser renderer and CSS,
// synthetic room and clock, no Firebase/remote runtime, no product writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const pin='1fddcdcdbe30417d3aaeb2c22e0d19eea189c665'; // source base; candidate blobs below
const core=read('modules/main-app/core.js'),hash=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
assert.equal(hash(core),'799c63c9b4953fb07a1bf6ce58a45d491e4fb36e');
assert.equal(hash(read('client-entrance-theme.css')),'709e73c755085d35273ba24cc5a462020a83eb74');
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
window.v19Visual={renderState,setClock:n=>{clock=n;tickRegistrationCountdowns();},open,start,getRefreshes:()=>refreshes};
`;
const sources=[logo[0],labels[0],read('modules/main-app/registration-utils.js'),
 'const {normalizeRegistrationStatusValue,normalizeDateTime,registrationCountdownText,registrationCountdownUrgency}=window.BXHRegistrationUtils;',
 ...['authShellOpen','authBrandHeader','registrationDetailCountdownParts','renderRegistrationCountdown','tickRegistrationCountdowns','getEffectiveRegistrationStatus','renderTournamentDetailBrand','renderTournamentDetailScreen'].map(fn),synthetic].join('\n');
async function run(browser,outputDir){
const output=outputDir?path.resolve(outputDir,'v19-final-visual'):null;if(output)fs.mkdirSync(output,{recursive:true});
const report={pin,coreBlob:hash(core),cssBlob:hash(read('client-entrance-theme.css')),logoSha,themes,widths:[320,390,430],rows:[],blockedExternal:[],missingLocal:[],artifactBytes:0};
const cap=12*1000*1000,origin='https://v19-visual.invalid';
const types={'.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.gif':'image/gif','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.ico':'image/x-icon'};
const write=(file,bytes)=>{assert(report.artifactBytes+bytes.length<cap-1000000,'visual artifact cap');if(output){fs.writeFileSync(path.join(output,file),bytes);report.artifactBytes+=bytes.length;}};
async function stats(page){
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));for(const a of document.getAnimations()){try{Number.isFinite(a.effect.getComputedTiming().endTime)?a.finish():a.cancel();}catch{}}});
 return page.evaluate(()=>{
  const el=s=>document.querySelector(s),r=x=>x.getBoundingClientRect(),scroll=el('.auth-scroll'),brand=el('.tournament-detail-brand'),logo=el('.tournament-v19-brand-logo'),title=el('.tournament-v12-title .panel-title'),badge=el('.tournament-v19-status'),action=el('.tournament-v12-action'),clock=el('.registration-clock-value'),day=el('.registration-clock-day'),clockBox=el('[data-registration-detail-clock]');
  const range=document.createRange();if(clock)range.selectNodeContents(clock);
  const shell=el('.tournament-v19-registration-shell'),detail=el('.tournament-v12-detail'),brandText=el('.tournament-v19-brand-text'),poster=el('.arena-entry-cover'),eventCopy=el('.tournament-v19-event-copy'),zeroDay=el('.registration-clock-zero-day');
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
  return {theme:document.documentElement.dataset.bxhTheme,brandGroupWidth:r(brandText).right-r(logo).left,brandLeft:r(logo).left,brandBottom:r(brand).bottom,brandBorder:getComputedStyle(brand).borderTopWidth,brandBackground:getComputedStyle(brand).backgroundColor,brandPlate:getComputedStyle(brand).backgroundImage,logoHeight:r(logo).height,brandWordSize:getComputedStyle(brandText.querySelector('strong')).fontSize,subtitleSize:getComputedStyle(brandText.querySelector('span')).fontSize,posterVisible:!!poster&&poster.complete&&poster.naturalWidth>0,posterTop:poster?r(poster).top:null,posterBottom:poster?r(poster).bottom:null,posterRight:poster?r(poster).right:null,eventCopyLeft:r(eventCopy).left,eventCopyTop:r(eventCopy).top,sectionTop:r(detail).top,gradient:getComputedStyle(detail).backgroundImage,shellBackground:getComputedStyle(shell).backgroundImage,shellBackgroundSize:getComputedStyle(shell).backgroundSize,quota,registeredRows,primary:box(primary),child:box(child),cancel:box(cancel),visibleDay:visibleDay&&getComputedStyle(visibleDay).display!=='none'?(visibleDay===day?getComputedStyle(day,'::before').content.replace(/^"|"$/g,''):zeroDay.textContent):null,dayWidth:visibleDay&&getComputedStyle(visibleDay).display!=='none'?r(visibleDay).width:0,numeric:numeric.map(x=>({text:x.textContent,unit:x.dataset.clockUnit,w:r(x).width,lines:rectLines(x),inside:r(x).left>=r(clock).left-1&&r(x).right<=r(clock).right+1})),zeroIcon:clock&&getComputedStyle(clock,'::before').content,logoLoaded:logo.complete&&logo.naturalWidth>0&&logo.naturalHeight>0,logoW:logo.naturalWidth,logoH:logo.naturalHeight,logoSrc:logo.getAttribute('src').startsWith('data:image/png;base64,'),viewTop:r(scroll).top,brandTop:r(brand).top,brandRight:r(brand).right,viewRight:r(scroll).right,titleTop:r(title).top,scrollOverflow:scroll.scrollWidth-scroll.clientWidth,status:badge.dataset.registrationViewStatus,badgeLabel:badge.textContent,buttonActions:[...action.querySelectorAll('button[data-action]:not([disabled])')].map(x=>x.dataset.action),day:day&&!day.hidden?day.textContent:'',clock:clock?.textContent||'',clockMessage:clockBox?.dataset.clockMessage||'',expired:clockBox?.dataset.expired||'',clockLines:clock?range.getClientRects().length:0,clockInside:!clock||r(clock).left>=r(clockBox).left-1&&r(clock).right<=r(clockBox).right+1,clockNumeric:css(clock)?.fontVariantNumeric||'',clockColor:css(clock)?.color||'',clockFont:css(clock)?.fontFamily||'',badgeColor:css(badge).color,background:css(brand).backgroundColor,refreshes:window.v19Visual.getRefreshes()};
 });
}
function baseChecks(row,width,theme){assert(row.brandBorder==='0px'&&row.brandBackground==='rgba(0, 0, 0, 0)'&&row.brandPlate==='none','brand plate/border');assert(row.logoHeight>=44&&row.logoHeight<=48,'logo height');assert(row.brandLeft>=0&&row.brandLeft<=18,'brand left position');assert(row.brandGroupWidth>row.logoHeight&&row.brandLeft+row.brandGroupWidth<=row.viewRight+1,'brand group within viewport');if(width===390)row.brandTarget180to195=row.brandGroupWidth>=180&&row.brandGroupWidth<=195;assert(row.posterVisible&&Math.abs(row.posterTop-row.eventCopyTop)<=2&&row.posterRight<=row.eventCopyLeft+1,'poster/title alignment');assert(row.gradient.includes('linear-gradient'),'content gradient missing');assert.deepEqual(row.quota.map(x=>[x.label,x.max]),[['正取名額使用量',16],['備取名額使用量',8]]);assert.equal(row.quota[1].value,3);if(theme==='noel'){assert(row.shellBackground.includes('noel.webp')&&row.shellBackgroundSize.includes('100% auto'),'original Noel portrait scale');assert(row.sectionTop>=width*.42,'Noel shared art space insufficient');}assert.equal(row.theme,theme);assert(row.logoLoaded&&row.logoSrc,'authentic source logo failed to decode');assert(row.logoW===logoBytes.readUInt32BE(16)&&row.logoH===logoBytes.readUInt32BE(20),'unexpected logo dimensions');assert(row.brandTop>=row.viewTop-1&&row.titleTop>=row.viewTop-1,'header clipped');assert(row.brandRight<=row.viewRight+1,'brand overflow');assert(row.scrollOverflow<=1,'horizontal overflow');}
 try{
  for(const theme of themes)for(const width of report.widths){
   const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
   try{
    const page=await context.newPage();
    await context.route('**/*',async route=>{
     const u=new URL(route.request().url());
     if(u.href==='https://firebasestorage.googleapis.com/v0/b/bxh-arena.firebasestorage.app/o/room-posters%2FV19-SYNTHETIC.svg')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="90" height="120"><rect width="90" height="120" fill="#25303d"/><text x="45" y="55" text-anchor="middle" fill="#f4d48b" font-size="14">BXH</text><text x="45" y="73" text-anchor="middle" fill="white" font-size="9">SYNTHETIC</text></svg>'});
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
    assert.equal(row.status,'scheduled');assert.equal(row.day,'2天');assert.equal(row.clock,'03:25:45');assert.equal(row.visibleDay,'02');assert.deepEqual(row.numeric.map(x=>[x.text,x.unit]),[['03','時'],['25','分'],['45','秒']]);assert.equal(row.numeric.length,3);assert(row.numeric.every(x=>x.lines===1&&x.inside&&Math.abs(x.w-row.dayWidth)<=2),'four equal numeric columns');assert(row.clockInside);assert.match(row.clockNumeric,/tabular-nums/);assert.equal(row.buttonActions.length,0);
    if(output&&(theme==='gold'||theme==='noel'||(width===390&&['directive','three-gods'].includes(theme))))write(theme+'-'+width+'-crossday.png',await page.screenshot({type:'png'}));
    const samples={crossday:row};
    await page.evaluate(()=>window.v19Visual.setClock(window.v19Visual.open-86399000));
    row=await stats(page);baseChecks(row,width,theme);assert.equal(row.day,'');assert.equal(row.clock,'23:59:59');assert.equal(row.visibleDay,'00');assert.equal(row.numeric.length,3);assert(row.numeric.every(x=>x.lines===1&&x.inside&&Math.abs(x.w-row.dayWidth)<=2),'four visible numeric columns at day boundary');assert(row.clockInside);samples.dayBoundary=row;
    await page.evaluate(()=>window.v19Visual.setClock(window.v19Visual.open-1000));
    row=await stats(page);baseChecks(row,width,theme);assert.equal(row.clock,'00:00:01');assert.equal(row.visibleDay,'00');assert(row.numeric.every(x=>x.lines===1&&x.inside));assert(row.clockInside);samples.oneSecond=row;
    await page.evaluate(()=>{window.v19Visual.setClock(window.v19Visual.open);window.v19Visual.setClock(window.v19Visual.open+1000);});
    row=await stats(page);baseChecks(row,width,theme);assert.equal(row.clock,'時間已到，確認報名狀態中…');assert.equal(row.clockMessage,'true');assert.equal(row.expired,'true');assert.equal(row.refreshes,1);assert.equal(row.buttonActions.length,0);assert.equal(row.visibleDay,null);assert.equal(row.numeric.length,0);assert(row.zeroIcon.includes('◷'));samples.zero=row;
    if(output&&theme==='noel'&&width===390)write(theme+'-'+width+'-zero.png',await page.screenshot({type:'png'}));
    for(const state of ['open','waitlist-open','closed','registered']){
     await page.evaluate(s=>window.v19Visual.renderState(s),state);
     row=await stats(page);baseChecks(row,width,theme);assert.equal(row.status,state==='registered'?'open':state);
     assert.equal(row.buttonActions.includes('submit-tournament-registration'),state!=='closed');
     if(state==='open'||state==='waitlist-open'){
      assert(row.primary&&row.child&&Math.abs(row.primary.w-row.primary.parentW)<=1&&Math.abs(row.child.w-row.child.parentW)<=1&&row.child.y>=row.primary.bottom-1,'full-width stacked player/child actions');assert(row.primary.contrast>=4.5,'primary CTA contrast');
     }else if(state==='registered'){
      assert.equal(row.registeredRows.length,2);assert(row.registeredRows.every(x=>x.aligned&&x.inside),'participant and status row');assert(row.child&&Math.abs(row.child.w-row.child.parentW)<=1&&row.child.contrast>=4.5,'registered child full-width CTA');assert(row.cancel&&row.cancel.h>=44,'cancel touch target');assert(!row.primary);
     }
     samples[state]=row;
     if(output&&theme==='gold'&&width===390&&['open','registered'].includes(state))write(theme+'-'+width+'-'+state+'.png',await page.screenshot({type:'png'}));
    }
    report.rows.push({theme,width,samples});
    console.log('PASS visual sample',theme,width);
   }finally{await context.close();}
  }
  assert.equal(report.rows.length,36);
  assert(!report.missingLocal.some(x=>/\.css$/i.test(x)),'shipped stylesheet missing');
  console.log('PASS 36 skin/width pairs; eight samples each; real embedded logo and countdown renderer/tick; external requests blocked. Synthetic room/context; not full live product or role authorization.');
 }finally{
  report.blockedExternal=[...new Set(report.blockedExternal)];report.missingLocal=[...new Set(report.missingLocal)];
  if(output){const bytes=Buffer.from(JSON.stringify(report,null,2));assert(report.artifactBytes+bytes.length<=cap,'visual evidence cap');fs.writeFileSync(path.join(output,'measurements.json'),bytes);}
 }
}
module.exports={run};
