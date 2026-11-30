'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const runtime=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const {chromium}=require(runtime?runtime+'/playwright':'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:320,height:700}});
  await page.route('**/*',r=>r.abort());
  await page.setContent('<main id="diagnostics"></main>');
  await page.addScriptTag({content:fs.readFileSync(__dirname+'/../modules/main-app/bracket-commit.js','utf8')});
  await page.evaluate(()=>{
   const a={players:[{id:'same-01',name:'同名',playerNo:'01',gameId:'<img src=x>',checkedIn:true}],waitlistPlayers:[{id:'same-02',name:'同名',playerNo:'02'}],matches:[{id:'old',scoreA:0,station:1}]};
   const b={players:[{id:'same-02',name:'同名',playerNo:'02',checkedIn:true}],waitlistPlayers:[{id:'same-01',name:'同名',playerNo:'01'}],matches:[{id:'old',scoreA:1,station:2}]};
   document.querySelector('main').innerHTML=window.BXHBracketCommit.renderConflictDetails(window.BXHBracketCommit.detailedRoomDifference(a,b),[{field:'qrCheckinRevision',local:1,cloud:2}]);
  });
  await page.getByText('名單及報到（2 筆）',{exact:true}).click();
  assert.equal(await page.getByRole('rowheader',{name:'same-01'}).count(),1);
  assert.equal(await page.getByRole('rowheader',{name:'same-02'}).count(),1);
  assert.equal(await page.locator('img').count(),0);
  assert.equal(await page.getByText('遊戲 ID：<img src=x>',{exact:false}).isVisible(),true);
  await page.getByText('比分及賽果（1 筆）',{exact:true}).click();
  await page.getByText('版本及最後更新時間',{exact:true}).click();
  assert.equal(await page.getByRole('rowheader',{name:'qrCheckinRevision'}).isVisible(),true);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  console.log('PASS grouped read-only conflict details: same-name IDs, escaped values, scores, versions and narrow viewport');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
