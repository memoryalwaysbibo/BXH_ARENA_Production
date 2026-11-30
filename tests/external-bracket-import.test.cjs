'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const {validatePlan}=require('../modules/main-app/external-bracket-import.js');
function fixture(n=155){
 const players=Array.from({length:n+5},(_,i)=>({id:'p'+i,checkedIn:i<n}));
 const state={id:'room',cloudCode:'BXH-TEST',startedAt:null,archiveStatus:'ongoing',registrationRosterRevision:241,qrCheckinRevision:234,bracketDraw:{id:'old'},meta:{formatType:'single',battleMode:'individual',checkinRequired:true},players,matches:[]};
 const size=2**Math.ceil(Math.log2(n)),matches=[];
 let pid=0;
 for(let r=0;r<Math.log2(size);r++)for(let i=0;i<size/2**(r+1);i++){
 const x=r===0?{type:'player',playerId:'p'+pid++}:null;
 const y=r===0&&i<n-size/2?{type:'player',playerId:'p'+pid++}:null;
 matches.push({round:r,indexInRound:i,bracket:'SE',a:x,b:y,isBye:!!x&&!y,completed:!!x&&!y,winnerId:x&&!y?x.playerId:null});
 }
 const plan={type:'bxh-single-elimination-start-preview-v1',previewOnly:true,roomCode:state.cloudCode,roomId:state.id,registrationRosterRevision:241,qrCheckinRevision:234,expectedExistingDrawId:'old',bracketSize:size,participantCount:n,matches};
 return {plan,state};
}
test('155 participants with 101 byes validate exact leaf positions',()=>{const {plan,state}=fixture();const result=validatePlan(plan,state);a.equal(result.size,256);a.equal(result.participants,155);a.equal(result.leaves.filter(x=>x===null).length,101);});
test('refuses duplicate player or different eligible roster',()=>{const {plan,state}=fixture();plan.matches[1].a.playerId=plan.matches[0].a.playerId;a.throws(()=>validatePlan(plan,state),{code:'external-import-roster'});});
test('rejects started tournament and prior actual results',()=>{const {plan,state}=fixture();state.startedAt=1;a.throws(()=>validatePlan(plan,state),{code:'external-import-real-play'});state.startedAt=null;state.matches=[{isBye:false,scoreA:1}];a.throws(()=>validatePlan(plan,state),{code:'external-import-real-play'});});
test('rejects a stale draw revision and incorrect room',()=>{const {plan,state}=fixture();plan.expectedExistingDrawId='changed';a.throws(()=>validatePlan(plan,state),{code:'external-import-stale'});plan.roomId='different';a.throws(()=>validatePlan(plan,state),{code:'external-import-room'});});
test('rejects imported scores',()=>{const {plan,state}=fixture();plan.matches[0].scoreA=4;a.throws(()=>validatePlan(plan,state),{code:'external-import-real-play'});});
test('does not update original state or plan',()=>{const {plan,state}=fixture();const before=JSON.stringify([plan,state]);validatePlan(plan,state);a.equal(JSON.stringify([plan,state]),before);});
const {checkPrestartCourtReplacement}=require('../modules/main-app/external-bracket-import.js');
function courtFixture(){
 const {plan,state}=fixture();
 state.meta.stations=6;
 state.courtRetirementPlan={status:'completed',targetCount:6,revision:2,courts:{},expansionHeldIds:[]};
 state.matches=[{id:'old-match',isBye:false,scoreA:0,scoreB:0,status:'ready'}];
 state.courtAssignments={court1:{currentMatchId:'old-match',status:'ready',lockedAt:null}};
 const after=JSON.parse(JSON.stringify(state));
 after.matches=plan.matches.map((m,i)=>({...m,id:'new-'+i,station:i%6+1}));
 for(const m of after.matches)if(m.round>0){
  const refs=[0,1].map(side=>after.matches.find(x=>x.round===m.round-1&&x.indexInRound===m.indexInRound*2+side)?.winnerId||null);
  [m.a,m.b]=refs.map(id=>id?{type:'player',playerId:id}:null);
 }
 after.bracketSize=256;after.bracketDraw={id:'new',actorUid:'admin',revision:2};
 after.courtAssignments={court1:{currentMatchId:'new-0',status:'ready',lockedAt:null}};
 return {state,after,profile:{role:'super_admin',active:true}};
}
test('quiescent completed retirement plan permits a reviewed pre-start replacement',()=>{const {state,after,profile}=courtFixture();a.equal(checkPrestartCourtReplacement(state,after,profile,'admin').participants,155);});
test('court replacement refuses unauthorized role and inactive player',()=>{const {state,after,profile}=courtFixture();a.throws(()=>checkPrestartCourtReplacement(state,after,{...profile,role:'player'},'admin'),{code:'external-import-admin-required'});a.throws(()=>checkPrestartCourtReplacement(state,after,{...profile,active:false},'admin'),{code:'external-import-admin-required'});});
test('court replacement refuses active lock, dispatch, retirement, or stale roster',()=>{for(const [patch,code] of [
 [(s)=>s.courtAssignments.court1.lockedAt=1,'external-import-active-court'],
 [(s)=>s.matches[0].dispatchRevision=1,'external-import-dispatch'],
 [(s)=>s.courtRetirementPlan.status='draining','external-import-court-plan'],
 [(s)=>s.registrationRosterRevision++,'external-import-stale'],
 [(s)=>s.matches[0].scoreA=1,'external-import-real-play']]){
 const {state,after,profile}=courtFixture();patch(state);a.throws(()=>checkPrestartCourtReplacement(state,after,profile,'admin'),{code});
}});
test('new court refs must belong to the new draw',()=>{const {state,after,profile}=courtFixture();after.courtAssignments.court1.currentMatchId='old-match';a.throws(()=>checkPrestartCourtReplacement(state,after,profile,'admin'),{code:'external-import-new-court'});});

test('rejects fabricated later-round participant',()=>{const {state,after,profile}=courtFixture();after.matches.find(m=>m.round===2).a={type:'player',playerId:'p0'};a.throws(()=>checkPrestartCourtReplacement(state,after,profile,'admin'),{code:'external-import-propagation'});});
test('placement changes only the unplayed native draw and clears its forecasts',()=>{
 const {plan,state}=fixture();const {applyPlacement}=require('../modules/main-app/external-bracket-import.js');
 const position=validatePlan(plan,state);state.bracketSize=plan.bracketSize;state.drawnAt=12;state.matches=plan.matches.map((m,i)=>({...m,id:'fresh-'+i}));state.courtAssignments={court1:{currentMatchId:'fresh-1'}};
 const roster=JSON.stringify(state.players),ids=state.matches.map(m=>m.id);applyPlacement(state,position);
 a.equal(JSON.stringify(state.players),roster);a.deepEqual(state.matches.map(m=>m.id),ids);a.deepEqual(state.courtAssignments,{});
 a.deepEqual(state.matches.filter(m=>m.round===0).flatMap(m=>[m.a?.playerId||null,m.b?.playerId||null]),position.leaves);
 a.equal(state.matches.filter(m=>m.isBye&&m.completed).length,101);
 a.equal(state.matches.filter(m=>!m.isBye&&m.completed).length,0);
});

for(const count of [155,160,192]){
 test(count+' entrants: exact unique placement and no imported real results',()=>{
  const {plan,state}=fixture(count);const placement=validatePlan(plan,state);
  a.equal(placement.participants,count);a.equal(placement.size,256);
  a.equal(placement.leaves.filter(x=>x===null).length,256-count);
  a.equal(new Set(placement.leaves.filter(Boolean)).size,count);
  state.players[0].checkedIn=false;state.players[count].checkedIn=true;
  a.throws(()=>validatePlan(plan,state),{code:'external-import-roster'});
 });
}
const {fromChallongeSlots}=require('../modules/main-app/external-bracket-import.js');
function challongeFixture(n){
 const {state,plan}=fixture(n),placement=validatePlan(plan,state);
 const input={type:'challonge-reviewed-slots-v1',previewOnly:true,roomCode:state.cloudCode,roomId:state.id,registrationRosterRevision:state.registrationRosterRevision,qrCheckinRevision:state.qrCheckinRevision,expectedExistingDrawId:state.bracketDraw.id,bracketSize:placement.size,slots:placement.leaves.map(id=>id?'ext-'+id:null),mapping:placement.leaves.filter(Boolean).map(playerId=>({challongeId:'ext-'+playerId,playerId}))};
 return {input,state,placement};
}
for(const n of [155,160,192])test(`Challonge reviewed slot map preserves ${n} placements and BYEs without scores`,()=>{
 const {input,state,placement}=challongeFixture(n),before=JSON.stringify([input,state]);
 const plan=fromChallongeSlots(input,state);a.deepEqual(validatePlan(plan,state),placement);
 a.equal(JSON.stringify([input,state]),before);a.ok(plan.matches.every(m=>!('scoreA' in m)&&!('winnerId' in m)));
});
test('Challonge interchange rejects stale, unmapped, duplicate, unused and result-bearing inputs',()=>{
 for(const [patch,error] of [
  [i=>i.qrCheckinRevision++,'external-import-stale'],
  [i=>i.slots[0]='missing','challonge-slot'],
  [i=>i.slots[1]=i.slots[0],'challonge-slot'],
  [i=>i.mapping[1].playerId=i.mapping[0].playerId,'challonge-mapping'],
  [i=>i.mapping.push({challongeId:'unused',playerId:'unused'}),'challonge-unused-mapping'],
  [i=>i.results=[],'challonge-format']
 ]){const {input,state}=challongeFixture(155);patch(input);a.throws(()=>fromChallongeSlots(input,state),{code:error});}
});
test('external-import role gate is fail-closed even without a court retirement plan',()=>{
 const {requireAdministrator}=require('../modules/main-app/external-bracket-import.js');
 a.doesNotThrow(()=>requireAdministrator({role:'super_admin',active:true}));
 for(const profile of [null,{role:'admin',active:true},{role:'super_admin',active:false},{role:'super_admin',active:true,isTestAccount:true},{role:'super_admin',active:true,accountStatus:'frozen'}])a.throws(()=>requireAdministrator(profile),{code:'external-import-admin-required'});
});
const {fromChallongeExport}=require('../modules/main-app/external-bracket-import.js');
function graphFixture(n){
 const {input,state,placement}=challongeFixture(n);const participants=input.mapping.map(x=>({participant:{id:x.challongeId,name:'同名'}})),matches=[],byeSlots={};
 let seq=0;
 function build(round,offset){
  if(round===0)return {player:input.slots[offset],match:null};
  const left=build(round-1,offset),right=build(round-1,offset+2**(round-1));
  if(!left.player||!right.player)return {player:left.player||right.player,match:null,byeSide:left.player?0:1};
  const key='match-'+(++seq),winner=left.player;
  const m={id:key,round,player1_id:left.player,player2_id:right.player,player1_prereq_match_id:left.match,player2_prereq_match_id:right.match,winner_id:winner,state:'complete',scores_csv:'4-2'};
  if(round===2)for(const [i,x] of [left,right].entries())if(!x.match)byeSlots[key+':'+(i+1)]=x.byeSide;
  matches.push({match:m});return {player:winner,match:key};
 }
 build(Math.log2(input.bracketSize),0);
 const source={...input,type:'challonge-reviewed-export-v1',participants,matches,mapping:input.mapping,byeSlots};delete source.slots;
 return {source,state,placement};
}
for(const n of [155,160,192])test(`reviewed Challonge export graph ${n} participants and ${n-1} outcomes preserves exact leaves`,()=>{
 const {source,state,placement}=graphFixture(n),before=JSON.stringify([source,state]);source.matches.reverse();const sorted=JSON.stringify([source,state]);
 const r=fromChallongeExport(source,state);a.deepEqual(validatePlan(r.plan,state),placement);a.equal(r.completedCount,n-1);a.equal(r.results.length,n-1);a.ok(r.results.every(x=>x.originalScores==='4-2'));a.equal(JSON.stringify([source,state]),sorted);a.notEqual(before,sorted);
 a.ok(r.plan.matches.every(m=>!('scoreA' in m)&&!('winnerId' in m)));
});
test('reviewed export rejects missing bye side, incorrect advancement, duplicate graph, stale roster',()=>{
 for(const [mutate,code] of [[x=>delete x.byeSlots[Object.keys(x.byeSlots)[0]],'challonge-export-bye'],[x=>x.matches.at(-1).match.player1_id='wrong','challonge-export-propagation'],[x=>x.matches.push(x.matches[0]),'challonge-export-match'],[x=>x.qrCheckinRevision++,'external-import-stale']]){
 const {source,state}=graphFixture(155);mutate(source);a.throws(()=>fromChallongeExport(source,state),{code});}
});
