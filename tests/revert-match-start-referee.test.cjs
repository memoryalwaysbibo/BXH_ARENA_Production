'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
const seatSource=fs.readFileSync(path.join(__dirname,'../modules/main-app/referee-seats.js'),'utf8');
function fn(name){const from=core.indexOf('function '+name+'('),to=core.indexOf('\nfunction ',from+1);assert(from>=0);return core.slice(from,to<0?undefined:to);}
function fixture(actor){
 const counters={subscribe:0,unsubscribe:0,save:0,finish:0};
 const model={version:1,revision:4,courts:{1:{revision:2,main:{uid:'main',name:'主裁甲',joinedAt:10},backup1:{uid:'aux',name:'輔裁乙',joinedAt:11}}},requests:{}};
 const c={currentAuthUid:()=>actor,activeTab:'referee',appPhase:'app',state:{id:'room',cloudCode:'BXH-TEST',meta:{eventAuthority:'official',stations:1,refereeSeatsV1:model},startedAt:100,bracketSize:2,matches:[{id:'old',a:{playerId:'a'},b:{playerId:'b'},scoreA:0,scoreB:0,status:'in_progress'}],courtAssignments:{court1:{currentMatchId:'old'}},updatedAt:100},pendingModal:null,courtRetirementBusy:false,
  remoteAppliedRoomId:'room',remoteAppliedAt:100,refereeAssignmentDraftEnabled:null,courtSwapDraft:null,cloudLastSyncAt:0,
  revertMatchStartEntry:()=>null,defaultState:id=>({id}),saveRecord:()=>{counters.save++;},isTournamentFullyDecided:()=>false,isCommunityQuickRegistration:()=>false,isCommunityRoomOwner:()=>false,finishTournament:async()=>{counters.finish++;},
  window:{cloudSync:{subscribeRefereeSeats:(code,listener)=>{assert.equal(code,'BXH-TEST');counters.subscribe++;return()=>counters.unsubscribe++;}},scrollY:0,scrollTo(){}},
  setTimeout:()=>0,clearTimeout:()=>{},esc:v=>String(v??'').replace(/[<>&"']/g,''),refereeBracketRoundtripNav:()=>'',courtAtmosphereStyle:()=>'',canOperateCurrentTournament:()=>false,
  POINT_LABELS:{spin:'旋轉',knockout:'擊飛',burst:'爆裂',extreme:'極限'},canOperateStation:()=>true,checkWinnerSide:()=>null,refereeUploadPending:()=>false,refereeUploadStatusHtml:()=>'<div class="ref-upload-status"></div>',refereeFaultWritePending:()=>false,refereeFaultCount:()=>0,refereeFaultLast:()=>null,refereeViewClass:()=>'',refereeCourtSwapButton:()=>'',matchStatusBarHtml:()=> '準備中',
  refereeStageLabel:()=> '第一輪',refereeDisplayForStation:()=> '裁判',stationCompletedCount:()=>0,refereeStationRestrictionEnabled:()=>true,canForceExitCourt:()=>false,canManageCourtRetirement:()=>false,
  playerName:id=>id,showToast:()=>{},reconcileCourtAssignments:()=>{}};
 vm.createContext(c);
 vm.runInContext(seatSource,c);
 for(const name of ['refereeStationStatus','refereeWorkstationHeader','refereeSwapControl','renderStandardRefereeDesk','renderRefereeScorePanel','refereeWaitingControls','renderWaitingRefereeCourt','applyRemoteState'])vm.runInContext(fn(name),c);
 c.render=()=>{
  c.window.BXHRefereeSeats.bind({state:()=>c.state,uid:()=>actor,eligible:()=>true,operator:()=>true,manager:()=>false,render:c.render,toast:()=>{}});
  c.html=c.state.bracketSize?c.refereeWorkstationHeader(c.state.matches[0],1):c.renderWaitingRefereeCourt(1);
 };
 return {c,counters,model};
}
for(const actor of ['main','aux'])test(actor+' retains existing seat subscription and login across authoritative waiting snapshot',()=>{
 const {c,counters,model}=fixture(actor);c.render();
 assert.match(c.html,/我的席位/);assert.equal(counters.subscribe,1);
 const remote=JSON.parse(JSON.stringify(c.state));
 Object.assign(remote,{startedAt:null,bracketSize:0,matches:[],courtAssignments:{},updatedAt:200,bracketDraw:{id:'reverted',revision:2,cancelled:true}});
 c.applyRemoteState(remote,true);
 assert.equal(c.state.startedAt,null);assert.equal(c.state.bracketSize,0);assert.equal(c.state.cloudCode,'BXH-TEST');assert.equal(c.activeTab,'referee');
 assert.deepEqual(JSON.parse(JSON.stringify(c.state.meta.refereeSeatsV1)),model);assert.equal(c.currentAuthUid(),actor);
 assert.match(c.html,/referee-workstation-waiting/);assert.match(c.html,/我的席位/);assert.match(c.html,/等待/);
 assert(!c.html.includes('data-action="score"'));assert.equal(counters.subscribe,1);assert.equal(counters.unsubscribe,0);assert.equal(counters.finish,0);
 // An older server snapshot cannot reintroduce the cleared schedule.
 c.applyRemoteState({...remote,startedAt:100,bracketSize:2,updatedAt:100,matches:[{id:'old'}]},true);
 assert.equal(c.state.startedAt,null);
});
