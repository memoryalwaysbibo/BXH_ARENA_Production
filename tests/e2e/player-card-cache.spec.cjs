const {test,expect}=require('@playwright/test');
test.use({serviceWorkers:'block'});
test('name and emblem return before teamRead, cached badges stay local and account changes isolate the card',async({page})=>{
 const errors=[],hits=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/card-fixture',r=>r.fulfill({contentType:'text/html',body:'<main></main>'}));
 await page.route('**/assets/**',r=>{hits.push(r.request().url());return r.continue()});
 async function start(fresh,broken=false,warm=false){
  await page.goto('/card-fixture');
  for(const file of ['startup','card-art','player-card'])await page.addScriptTag({url:'/modules/main-app/'+file+'.js'});
  if(broken)await page.evaluate(()=>{BXHCardArt['assets/hunter-ranks/license-v911/b.png']='0'.repeat(64)});
  await page.evaluate(async({fresh,warm})=>{
   Object.assign(window,{isSuperAdmin:()=>true,topbarCloudIndicatorDescriptor:()=>({key:'local',label:'離線模式'}),uid:'one',currentAuthUid:()=>uid,esc:String,ROLE_ICON_PLAYER:'',
    ladderPublicLoaded:false,ladderPublicData:{players:[]},BXHTeamAdminPreview:{visible:()=>true},
    engagementSnapshot:fresh?{}:null,engagementSnapshotUid:'one',titleById:id=>({id,name:'競技場主'}),
    earnedTitleIds:()=>new Set(['host']),titleDisplayName:String,titleTierClass:()=>'',titleArtworkPath:()=>'assets/title-rare-host-30.webp'});
   if(fresh){BXHPlayerCard.local('rank',{n:1,b:'diamond'});BXHPlayerCard.local('grade',{tier:'b',label:'B 級獵人'})}
   window.draw=(props={})=>{
    document.querySelector('main').innerHTML=BXHPlayerCard.html({equippedTitleId:'host',...props},'<span></span>');
    BXHPlayerCard.hydrate();BXHStartup.observe();
   };
   if(warm){
    await BXHPlayerCard.prewarm(uid);
    window.firstMarkup=BXHPlayerCard.html({equippedTitleId:'host'},'<span></span>');
   }
   draw();
  },{fresh,warm});
 }
 async function checkPanel(ratio,count){
  const requests=hits.length;
  await page.evaluate(()=>BXHStartup.report());
  const dialog=page.locator('.bxh-diagnostics');
  await expect(dialog).toContainText(ratio);
  await expect(dialog).toContainText(count+' 次 · ');
  await dialog.locator('[data-refresh]').click();
  if(count===0)await expect(dialog).toContainText('0 次 · 0 B');
  expect(hits).toHaveLength(requests);
  await dialog.locator('header button').click();
 }
 const art=page.locator('.hc-art img'),team=page.locator('[data-card-team]');
 await start(true);
 await expect(art).toHaveCount(3);
 expect(hits).toHaveLength(3);
 await checkPanel("0%（0 / 3）",3);
 const src=await page.evaluate(()=>{
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d');ctx.fillRect(0,0,256,256);
  return c.toDataURL('image/webp');
 });
 const emblem=src.startsWith('data:image/webp')?src:'data:image/webp;base64,'+require('node:fs').readFileSync('assets/rank-badges/rank-diamond.webp').toString('base64');
 await page.evaluate(emblem=>BXHPlayerCard.updateTeam(uid,{name:'BXH',emblemSource:emblem}),emblem);
 await expect(team.locator('img')).toBeVisible();
 await expect(team).toHaveText('BXH');
 await page.evaluate(emblem=>{
  window.oldTeam=document.querySelector('[data-card-team] img');
  BXHPlayerCard.updateTeam(uid,{name:'BXH',emblemSource:emblem});
 },emblem);
 expect(await page.evaluate(()=>oldTeam===document.querySelector('[data-card-team] img'))).toBe(true);
 hits.length=0;
 await start(false,false,true);
 const first=await page.evaluate(()=>{
  const root=document.createElement('template');root.innerHTML=firstMarkup;
  return [root.content.querySelectorAll('.hc-art img').length,root.content.querySelector('[data-card-team]').textContent,!!root.content.querySelector('[data-card-team] img')];
 });
 expect(first).toEqual([3,'BXH',true]);
 await expect(art).toHaveCount(3);
 await expect(team).toHaveText('BXH');
 await expect(team.locator('img')).toBeVisible();
 expect(hits).toEqual([]);
 await checkPanel('100%（4 / 4）',0);
 await page.evaluate(()=>draw({titleDisplayEnabled:false}));
 await expect(page.locator('[data-card-title]')).toHaveText('我的稱號');
 await page.evaluate(()=>draw({equippedTitleId:'other'}));
 await expect(page.locator('[data-card-title]')).toHaveText('我的稱號');
 await page.evaluate(emblem=>{
  BXHPlayerCard.updateTeam(uid,{name:'former',emblemSource:emblem});
  uid='two';draw();
 },emblem);
 await expect(team).toHaveText('戰隊');
 await expect(art).toHaveCount(0);
 // A fresh team response can beat the cached emblem's asynchronous decode.
 await page.evaluate(async()=>{
  uid='one';
  const warming=BXHPlayerCard.prewarm(uid);
  draw();
  BXHPlayerCard.updateTeam(uid,{name:'新戰隊',preset:null});
  await warming;
 });
 await expect(team).toHaveText('新戰隊');
 await expect(team.locator('img')).toHaveCount(0);
 await page.evaluate(()=>BXHPlayerCard.updateTeam(uid,null));
 await expect(team).toHaveText('未加入');
 await expect(team.locator('img')).toHaveCount(0);
 await start(false,true,true);
 await expect(team).toHaveText('未加入');
 await expect(art).toHaveCount(3);
 await expect(page.locator('[data-card-grade] img')).toHaveAttribute('alt','B 級獵人');
 expect(hits.length).toBe(2);
 await checkPanel("67%（2 / 3）",2);
 expect(hits.every(url=>url.includes('0'.repeat(64)))).toBe(true);
 hits.length=0;
 await start(false);
 await expect(art).toHaveCount(3);
 expect(hits).toEqual([]);
 expect(errors).toEqual([]);
});

test('custom team versions skip transfers, recover the other slot and discard stale responses',async({page})=>{
 const image={contentType:'image/webp',base64:require('node:fs').readFileSync('assets/rank-badges/rank-diamond.webp').toString('base64')};
 await page.route('**/card-fixture',r=>r.fulfill({contentType:'text/html',body:'<main></main>'}));
 async function visit(){
  await page.goto('/card-fixture');
  await page.addScriptTag({url:'/modules/main-app/player-card.js'});
  await page.evaluate(async image=>{
   Object.assign(window,{currentAuthUid:()=>'qa',esc:String,ROLE_ICON_PLAYER:'',ladderPublicLoaded:false,
    ladderPublicData:{players:[]},BXHTeamAdminPreview:{visible:()=>true},calls:0,
    change:(v,name='BXH',id='t')=>BXHPlayerCard.updateTeam('qa',{id,name,preset:null,emblemVersion:v.repeat(64)},async teamId=>{
     if(teamId!==id)throw Error('wrong team');
     calls++;return {image,emblemVersion:v.repeat(64)};
    })});
   await BXHPlayerCard.prewarm('qa');
   document.querySelector('main').innerHTML=BXHPlayerCard.html({},'');
   BXHPlayerCard.hydrate();
  },image);
 }
 const team=page.locator('[data-card-team]');
 await visit();
 await page.evaluate(()=>change('a'));
 await expect(team.locator('img')).toBeVisible();
 expect(await page.evaluate(()=>calls)).toBe(1);
 await visit();
 await expect(team.locator('img')).toBeVisible();
 await page.evaluate(()=>change('a','改名'));
 await expect(team).toHaveText('改名');
 expect(await page.evaluate(()=>calls)).toBe(0);
 await page.evaluate(()=>change('b','更新'));
 expect(await page.evaluate(()=>calls)).toBe(1);
 await page.evaluate(()=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('bxh-card-art-v1');
  req.onsuccess=()=>{
   const tx=req.result.transaction('art','readwrite'),store=tx.objectStore('art'),key='team-preview:qa',read=store.get(key);
   read.onsuccess=()=>{
    const slots=read.result;slots[slots.active].hash='broken';store.put(slots,key);
   };
   tx.oncomplete=()=>{req.result.close();resolve()};tx.onabort=reject;
  };
 }));
 await visit();
 await expect(team).toHaveText('改名');
 await expect(team.locator('img')).toBeVisible();
 await page.evaluate(async()=>{
  const old=BXHPlayerCard.updateTeam('qa',{id:'t',name:'舊隊',preset:null,emblemVersion:'c'.repeat(64)},()=>new Promise(resolve=>window.finish=resolve));
  await change('d','新隊','other');
  finish(null);await old;
 });
 await expect(team).toHaveText('新隊');
 await visit();
 await expect(team).toHaveText('新隊');
 await page.evaluate(()=>BXHPlayerCard.updateTeam('qa',null));
 await visit();
 await expect(team).toHaveText('未加入');
 await expect(team.locator('img')).toHaveCount(0);
});
