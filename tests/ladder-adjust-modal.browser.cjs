'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright':'playwright');
const core=fs.readFileSync('modules/main-app/core.js','utf8');
function fragment(a,b){const x=core.indexOf(a),y=core.indexOf(b,x+1);assert(x>=0&&y>x);return core.slice(x,y);}
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});try{
 for(const width of [430,1280]){const page=await browser.newPage({viewport:{width,height:932}});await page.setContent('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="app"></div>');
 await page.addStyleTag({content:fs.readFileSync('modules/main-css/core-competition.css','utf8')});
 await page.addScriptTag({content:`
 let pendingModal=null,ladderSelectedUid=null,ladderPublicLoaded=true,ladderAdminLogsLoaded=true,myLadderProfileCache=null,adminDisplayName='admin',userProfile={displayName:'admin'},calls=[],toast='',release;
 const ladderPublicData={control:{currentSeason:'S1'},players:[{uid:'p1',playerName:'測試玩家',seasonPoints:100,careerPoints:200}]};
 const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');const isAdminTierOrAbove=()=>true,currentAuthUid=()=> 'admin',showToast=m=>toast=m,loadLadderPublic=async()=>{},loadLadderAdminLogs=async()=>{},shouldBindLobbyInput=()=>true;
 window.cloudSync={adjustLadderPoints:async(...args)=>{calls.push(args);return await new Promise(r=>release=r);}};
 ${fragment('function ladderAdjustmentValue(','function renderLadderSeasonHistory(')}
 ${fragment('function renderModal(){','/* ==== tab: history ====')}
 function render(){document.querySelector('#app').innerHTML='<button data-action="ladder-adjust-select" data-uid="p1">更正積分</button>'+renderModal();${fragment('  if(pendingModal?.type==="ladder-adjust"){','  const modalConfirmBtn = document.getElementById("modal-confirm-btn");')}}
 function handleAction(action,target){${fragment('  if(action==="ladder-adjust-select"){','  if(action==="ladder-new-season"){')}
 if(action==='modal-confirm'&&pendingModal?.type==='ladder-adjust')void submitLadderAdjustment(pendingModal);if(action==='modal-cancel'&&!pendingModal?.confirmBusy)closeModal();}
 document.addEventListener('click',e=>{const target=e.target.closest('[data-action]');if(target)handleAction(target.dataset.action,target);});render();`});
 await page.getByRole('button',{name:'更正積分',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.waitFor();await dialog.getByLabel('更正後賽季積分').fill('90');await dialog.getByLabel('更正原因（必填）').fill('測試回收');assert.match(await dialog.locator('#ladder-adjust-delta').innerText(),/-10 PT/);
 await page.evaluate(()=>render());assert.equal(await dialog.getByLabel('更正後賽季積分').inputValue(),'90');assert.equal(await dialog.getByLabel('更正原因（必填）').inputValue(),'測試回收');
 await dialog.getByRole('button',{name:'確認更正'}).click();await page.waitForFunction(()=>calls.length===1);assert(await dialog.locator('#modal-confirm-btn').isDisabled());await page.evaluate(()=>handleAction('modal-confirm',{}));assert.equal(await page.evaluate(()=>calls.length),1);await page.evaluate(()=>release({ok:true}));await dialog.waitFor({state:'hidden'});assert.match(await page.evaluate(()=>toast),/更正完成/);await page.close();console.log('PASS ladder adjustment modal '+width+'px');
 }
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
