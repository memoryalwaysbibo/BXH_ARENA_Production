const {test,expect}=require('@playwright/test');
test.use({serviceWorkers:'block'});
test('name and emblem return before teamRead, cached badges stay local and account changes isolate the card',async({page})=>{
 const errors=[],hits=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/card-fixture',r=>r.fulfill({contentType:'text/html',body:'<main></main>'}));
 await page.route('**/assets/**',r=>{hits.push(r.request().url());return r.continue()});
 async function start(fresh,broken=false){
  await page.goto('/card-fixture');
  for(const file of ['card-art','player-card'])await page.addScriptTag({url:'/modules/main-app/'+file+'.js'});
  if(broken)await page.evaluate(()=>{BXHCardArt['assets/hunter-ranks/license-v911/b.png']='0'.repeat(64)});
  await page.evaluate(fresh=>{
   Object.assign(window,{uid:'one',currentAuthUid:()=>uid,esc:String,ROLE_ICON_PLAYER:'',
    ladderPublicLoaded:false,ladderPublicData:{players:[]},BXHTeamAdminPreview:{visible:()=>true},
    engagementSnapshot:fresh?{}:null,engagementSnapshotUid:'one',titleById:id=>({id,name:'競技場主'}),
    earnedTitleIds:()=>new Set(['host']),titleDisplayName:String,titleTierClass:()=>'',titleArtworkPath:()=>'assets/title-rare-host-30.webp'});
   if(fresh){BXHPlayerCard.local('rank',{n:1,b:'diamond'});BXHPlayerCard.local('grade',{tier:'b',label:'B 級獵人'})}
   window.draw=(props={})=>{
    document.querySelector('main').innerHTML=BXHPlayerCard.html({equippedTitleId:'host',...props},'<span></span>');
    BXHPlayerCard.hydrate();
   };
   draw();
  },fresh);
 }
 const art=page.locator('.hc-art img'),team=page.locator('[data-card-team]');
 await start(true);
 await expect(art).toHaveCount(3);
 expect(hits).toHaveLength(3);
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
 await start(false);
 await expect(art).toHaveCount(3);
 await expect(team).toHaveText('BXH');
 await expect(team.locator('img')).toBeVisible();
 expect(hits).toEqual([]);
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
 await page.evaluate(()=>{uid='one';draw();BXHPlayerCard.updateTeam(uid,null)});
 await expect(team).toHaveText('未加入');
 await expect(team.locator('img')).toHaveCount(0);
 await start(false,true);
 await expect(art).toHaveCount(3);
 await expect(page.locator('[data-card-grade] img')).toHaveAttribute('alt','B 級獵人');
 expect(hits.length).toBe(2);
 expect(hits.every(url=>url.includes('0'.repeat(64)))).toBe(true);
 hits.length=0;
 await start(false);
 await expect(art).toHaveCount(3);
 expect(hits).toEqual([]);
 expect(errors).toEqual([]);
});
