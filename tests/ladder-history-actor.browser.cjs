'use strict';
// Exercise the actual secondary tab installer and click flow, not the fallback core table.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.join(__dirname,'..'),core=fs.readFileSync(path.join(root,'modules/main-app/core.js'),'utf8');
const helper=core.slice(core.indexOf('function ladderTransactionActorLabel('),core.indexOf('function renderLadderTransactionList('));
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
 try{
  for(const width of [430,1280]){
   const page=await browser.newPage({viewport:{width,height:932}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.abort());
   await page.setContent('<main id="app"></main>');
   await page.addScriptTag({content:`
    ${helper}
    let firebaseUser={uid:'admin'},userProfile={role:'super_admin'},ladderPublicData={control:{currentSeason:'S1'},players:[]},ladderAdminLogs=[],ladderAdminLogsLoaded=false;
    function isAdminTierOrAbove(){return userProfile.role==='super_admin';}
    function renderLadderLeaderboardPage(){return '<section class="ladder-hero">賽季資訊</section><section class="panel"><div class="panel-title">最近積分紀錄</div>舊表格</section>';}
    function render(){document.getElementById('app').innerHTML=renderLadderLeaderboardPage(isAdminTierOrAbove());}
    window.cloudSync={getLadderTransactions:async()=>[
      {seasonId:'S1',type:'event',actorName:'管理員甲',actorUid:'admin-uid',playerName:'選手甲',delta:100,eventName:'V3測試'},
      {seasonId:'S1',type:'event',actorName:'BXH AUTO',playerName:'選手乙',delta:10,eventName:'一般賽事'},
      {seasonId:'S1',type:'adjustment',actorName:'黑爸',playerName:'選手甲',delta:-100,reason:'回收測試積分'}]};
   `});
   await page.addScriptTag({path:path.join(root,'ladder-secondary-ui.js')});
   await page.evaluate(()=>render());await page.getByRole('button',{name:/近期積分紀錄/}).click();
   await page.getByText('V3測試',{exact:true}).waitFor();
   const table=page.locator('.ladder-history-table');
   assert.equal(await table.getByText('BXH AUTO',{exact:true}).count(),2);
   assert.equal(await table.getByText('黑爸',{exact:true}).count(),1);
   assert.doesNotMatch(await table.innerText(),/管理員甲|admin-uid|舊表格/);
   await page.evaluate(()=>{userProfile={role:'player'};render();});
   await table.getByText('V3測試',{exact:true}).waitFor();
   assert.doesNotMatch(await table.innerText(),/操作人|BXH AUTO|黑爸|管理員甲/);
   assert.deepEqual(errors,[]);await page.close();console.log('PASS actual ladder history tab '+width+'px');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
