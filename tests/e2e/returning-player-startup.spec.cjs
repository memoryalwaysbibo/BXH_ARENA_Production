const {test,expect}=require('@playwright/test');
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('returning lobby works before optional scripts and can retry a failed shop load',async({page})=>{
 // Give the full multi-screen flow more time, but bound each individual action.
 if(test.info().project.name==='iphone'){
  test.setTimeout(60000);
  page.setDefaultTimeout(10000);
 }
 const scripts=[],errors=[];
 let fail=true;
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>sessionStorage.setItem('bxh_prod_auth_view_v1',JSON.stringify({uid:'qa',mode:'player',phase:'player-center',playerTab:'home'})));
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.protocol==='blob:')return route.continue();
  if(u.hostname!=='127.0.0.1')return route.abort();
  if(u.pathname==='/modules/cloud/cloud-runtime.js')return route.fulfill({contentType:'text/javascript',body:'// isolated'});
  if(u.pathname.endsWith('.js'))scripts.push(u.pathname);
  if(u.pathname==='/commerce-ui.js'&&fail){fail=false;return route.abort()}
  return route.continue();
 });
 await page.goto('/?bxh_build=20261214.10&bxh_force=1');
 await page.waitForFunction(()=>window.BXHTeamFull&&window.BXHStartup);
 await page.evaluate(()=>{
  appPhase='player-center';currentRole=activeMode='player';playerActiveTab='home';
  firebaseUser={uid:'qa'};userProfile={uid:'qa',displayName:'測試',role:'player',active:true,realName:'測試',phone:'0000000000',profileCompleted:true};
  publicTournamentsCache=[];myRegistrationsCache=[];ladderPublicLoaded=true;
  window.engagementService={tournamentOperation:async()=>({ok:true,items:[],team:null})};
  render();
 });
 const tab=key=>page.locator('.player-shell [data-tab="'+key+'"]').first();
 await expect(page.locator('[data-lobby-root]')).toBeVisible();
 await page.locator('.hunter-card .account-badge').click();
 await expect(page.locator('.hc-drawer')).toBeVisible();
 await expect(page.locator('[data-action=startup-report]')).toHaveCount(0);
 await page.evaluate(()=>handleAction('startup-report',{}));
 expect(scripts.some(s=>s.includes('card-diagnostics'))).toBe(false);
 await page.locator('.pm-name button').click();
 expect(scripts.filter(p=>/commerce-ui|ladder-secondary|team-mount|version-archive/.test(p))).toEqual([]);
 await tab('shop').click();
 await page.locator('[data-action=retry-startup]').click();
 await page.waitForFunction(()=>window.BXHCommerce);
 await expect(page.locator('[data-loading-feature]')).toHaveCount(0);
 await tab('home').click();
 await page.locator('[data-card-team]').click();
 await expect(page.locator('.bxh-team-tabs [aria-current=page]')).toHaveText('我的戰隊');
 await tab('ladder').click();
 await expect(page.locator('.ranking-board-switch')).toBeVisible();
 await tab('home').click();
 await page.evaluate(()=>{userProfile.role='super_admin';render()});
 await page.locator('.hunter-card .account-badge').click();
 await page.locator('[data-action=startup-report]').click();
 await expect(page.getByText(/頁面開始至名片建立/).first()).toBeVisible();
 const dialog=page.locator('.bxh-diagnostics');
 await expect(dialog).toBeVisible();
 expect(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth&&d.getBoundingClientRect().bottom<=innerHeight)).toBe(true);
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.reportCopy=text}}}));
 await dialog.locator('[data-refresh]').click();
 await dialog.locator('[data-copy]').click();
 await expect(dialog.locator('[role=status]')).toHaveText('報告已複製');
 const report=await page.evaluate(()=>window.reportCopy);
 expect(report).toContain('A/B 圖片快取');
 expect(report).not.toMatch(/qa|測試|0000000000|https?:|data:image|blob:/);
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:null}));
 await dialog.locator('[data-copy]').click();
 await expect(dialog.locator('textarea')).toHaveValue(report);
 await page.evaluate(()=>{userProfile.role='player';render()});
 await expect(dialog).toHaveCount(0);
 await page.evaluate(()=>{userProfile.role='super_admin';pendingModal=null;currentRole='admin';appPhase='app';activeTab='version';render()});
 await expect(page.locator('.version-page')).toBeVisible();
 await expect(page.locator('.version-timeline').first()).toContainText('v14.3.42');
 expect(scripts.filter(p=>p==='/commerce-ui.js')).toHaveLength(2);
 for(const key of ['ladder-secondary-ui.js','team-mount.js','version-archive.js'])expect(scripts.filter(s=>s.endsWith('/'+key))).toHaveLength(1);
 expect(errors).toEqual([]);
});
