(function(root){
'use strict';
// Pure validation for a reviewed, pre-start import. No network or writes.
const fail=code=>{throw Object.assign(new Error(code),{code});};
const requireValue=(ok,code)=>{if(!ok)fail(code);};
const played=m=>!m.isBye&&(m.completed||m.startedAt||m.completedAt||m.confirmedAt||m.winnerId||m.loserId||
 Number(m.scoreA||0)!==0||Number(m.scoreB||0)!==0||(m.log||[]).length||(m.faultActions||[]).length||
 ['in_progress','paused','completed'].includes(m.status));
function validatePlan(plan,state){
 requireValue(plan?.type==='bxh-single-elimination-start-preview-v1'&&plan.previewOnly===true,'external-import-format');
 requireValue(plan.roomCode===state.cloudCode&&plan.roomId===state.id,'external-import-room');
 requireValue(!state.startedAt&&!['completed','archived'].includes(state.archiveStatus)&&!(state.matches||[]).some(played),'external-import-real-play');
 requireValue(state.meta?.formatType==='single'&&state.meta?.battleMode==='individual','external-import-format');
 requireValue(Number(plan.registrationRosterRevision)===Number(state.registrationRosterRevision)&&Number(plan.qrCheckinRevision)===Number(state.qrCheckinRevision)&&plan.expectedExistingDrawId===state.bracketDraw?.id,'external-import-stale');
 const roster=(state.players||[]).filter(p=>!state.meta.checkinRequired||p.checkedIn===true).map(p=>p.id);
 requireValue(roster.length>=2&&roster.length<=2048&&new Set(roster).size===roster.length,'external-import-roster');
 const size=2**Math.ceil(Math.log2(roster.length));
 requireValue(plan.bracketSize===size&&plan.participantCount===roster.length&&Array.isArray(plan.matches)&&plan.matches.length===size-1,'external-import-size');
 const by=new Map();
 for(const m of plan.matches){
  requireValue(Number.isInteger(m.round)&&m.round>=0&&m.round<Math.log2(size)&&Number.isInteger(m.indexInRound)&&m.indexInRound>=0&&m.indexInRound<size/2**(m.round+1)&&m.bracket==='SE','external-import-node');
  const k=m.round+':'+m.indexInRound;requireValue(!by.has(k),'external-import-duplicate-node');by.set(k,m);
  requireValue(!played(m)&&(!m.isBye||m.round===0),'external-import-real-play');
 }
 const leaves=[];
 for(let i=0;i<size/2;i++){
  const m=by.get('0:'+i);requireValue(!!m,'external-import-node');
  const refs=[m.a,m.b];
  for(const x of refs)requireValue(x==null||(x.type==='player'&&typeof x.playerId==='string'),'external-import-slot');
  const a=refs[0]?.playerId||null,b=refs[1]?.playerId||null;
  requireValue(a||b,'external-import-double-bye');
  requireValue(m.isBye===!(a&&b),'external-import-bye');
  leaves.push(a,b);
 }
 const ids=leaves.filter(Boolean);
 requireValue(ids.length===roster.length&&new Set(ids).size===roster.length&&roster.every(id=>ids.includes(id)),'external-import-roster');
 // Round-zero placement is the authoritative input. All later slots are
 // reconstructed from it by the existing single-elimination generator.
 return {size,leaves,participants:ids.length};
}
// Normalized reviewed Challonge leaf-slot interchange. No seed/name guessing,
// result import, network access or dependence on a vendor's current CSV layout.
function fromChallongeSlots(input,state){
 const allowed=['type','previewOnly','roomCode','roomId','registrationRosterRevision','qrCheckinRevision','expectedExistingDrawId','bracketSize','slots','mapping'];
 requireValue(input?.type==='challonge-reviewed-slots-v1'&&input.previewOnly===true&&Object.keys(input).every(k=>allowed.includes(k)),'challonge-format');
 requireValue(Number.isInteger(input.bracketSize)&&input.bracketSize>=2&&input.bracketSize<=2048&&Number.isInteger(Math.log2(input.bracketSize))&&Array.isArray(input.slots)&&input.slots.length===input.bracketSize&&Array.isArray(input.mapping),'challonge-size');
 const id=v=>typeof v==='string'&&v.length>0&&v.length<=128;
 const mapping=new Map(),internal=new Set();
 for(const entry of input.mapping){
  requireValue(entry&&Object.keys(entry).length===2&&id(entry.challongeId)&&id(entry.playerId)&&!mapping.has(entry.challongeId)&&!internal.has(entry.playerId),'challonge-mapping');
  mapping.set(entry.challongeId,entry.playerId);internal.add(entry.playerId);
 }
 const seen=new Set(),slots=input.slots.map(slot=>{
  if(slot===null)return null;
  requireValue(id(slot)&&mapping.has(slot)&&!seen.has(slot),'challonge-slot');seen.add(slot);
  return {type:'player',playerId:mapping.get(slot)};
 });
 requireValue(seen.size===mapping.size,'challonge-unused-mapping');
 const matches=[];
 for(let r=0;r<Math.log2(input.bracketSize);r++)for(let i=0;i<input.bracketSize/2**(r+1);i++){
  const a=r===0?slots[2*i]:null,b=r===0?slots[2*i+1]:null;
  matches.push({bracket:'SE',round:r,indexInRound:i,a,b,isBye:r===0&&!(a&&b)});
 }
 const plan={type:'bxh-single-elimination-start-preview-v1',previewOnly:true,roomCode:input.roomCode,roomId:input.roomId,registrationRosterRevision:input.registrationRosterRevision,qrCheckinRevision:input.qrCheckinRevision,expectedExistingDrawId:input.expectedExistingDrawId,bracketSize:input.bracketSize,participantCount:seen.size,matches};
 validatePlan(plan,state);return plan;
}
// Reviewed wrapper of Challonge v1 participant/match JSON exports. The
// prerequisite graph, not names, seeds or CSV row ordering, defines positions.
// Outcomes are preview-only; historical correction remains a separate workflow.
function fromChallongeExport(input,state){
 const fields=['type','previewOnly','roomCode','roomId','registrationRosterRevision','qrCheckinRevision','expectedExistingDrawId','bracketSize','participants','matches','mapping','byeSlots'];
 requireValue(input?.type==='challonge-reviewed-export-v1'&&input.previewOnly===true&&Object.keys(input).every(k=>fields.includes(k)),'challonge-export-format');
 const size=input.bracketSize,depth=Math.log2(size);
 requireValue(Number.isInteger(depth)&&depth>=1&&depth<=11&&Array.isArray(input.participants)&&Array.isArray(input.matches)&&Array.isArray(input.mapping)&&input.participants.length<=size&&input.matches.length<=size-1,'challonge-export-size');
 const id=x=>{requireValue((typeof x==='string'&&x.length>0&&x.length<=128)||(Number.isSafeInteger(x)&&x>0),'challonge-export-id');return String(x);};
 const optional=x=>x==null?null:id(x);
 const entrants=new Set(),by=new Map(),children=new Set();
 for(const wrapper of input.participants){const p=wrapper?.participant;requireValue(p&&p.id!=null,'challonge-export-participant');const key=id(p.id);requireValue(!entrants.has(key),'challonge-export-participant');entrants.add(key);}
 for(const wrapper of input.matches){const m=wrapper?.match;requireValue(m&&Number.isInteger(m.round)&&m.round>=1&&m.round<=depth,'challonge-export-round');const key=id(m.id);requireValue(!by.has(key),'challonge-export-match');by.set(key,m);for(const side of [1,2]){const child=optional(m['player'+side+'_prereq_match_id']);if(child!==null){requireValue(!children.has(child)&&m['player'+side+'_is_prereq_match_loser']!==true,'challonge-export-graph');children.add(child);}}}
 const roots=[...by.keys()].filter(k=>!children.has(k));requireValue(roots.length===1&&by.get(roots[0]).round===depth,'challonge-export-graph');
 const visited=new Set(),slots=Array(size).fill(null),results=[],usedByeSlots=new Set();
 requireValue(input.byeSlots&&typeof input.byeSlots==='object'&&!Array.isArray(input.byeSlots),'challonge-export-bye');
 function walk(key,round,offset){
  const m=by.get(key);requireValue(m&&m.round===round&&!visited.has(key),'challonge-export-graph');visited.add(key);
  const actual=[optional(m.player1_id),optional(m.player2_id)];
  for(let side=0;side<2;side++){
   const child=optional(m['player'+(side+1)+'_prereq_match_id']),pos=offset+side*2**(round-1),player=actual[side];
   if(child!==null){requireValue(round>1,'challonge-export-graph');const winner=walk(child,round-1,pos);requireValue(player===winner,'challonge-export-propagation');}
   else{requireValue((round===1||round===2)&&player!==null&&entrants.has(player),'challonge-export-slot');if(round===2){const reviewKey=key+':'+(side+1),leaf=input.byeSlots[reviewKey];requireValue(Object.hasOwn(input.byeSlots,reviewKey)&&(leaf===0||leaf===1),'challonge-export-bye');usedByeSlots.add(reviewKey);slots[pos+leaf]=player;}else slots[pos]=player;}
  }
  const winner=optional(m.winner_id);requireValue(winner===null||actual.includes(winner),'challonge-export-winner');
  if(winner!==null)requireValue(actual.every(x=>x!==null)&&actual[0]!==actual[1]&&m.state==='complete','challonge-export-winner');
  requireValue(m.state!=='complete'||winner!==null,'challonge-export-winner');
  const scores=m.scores_csv??null;requireValue(scores===null||(typeof scores==='string'&&scores.length<=512),'challonge-export-score');
  results.push({externalMatchId:key,round,indexInRound:offset/2**round,player1Id:actual[0],player2Id:actual[1],winnerId:winner,originalScores:scores});
  return winner;
 }
 walk(roots[0],depth,0);
 requireValue(usedByeSlots.size===Object.keys(input.byeSlots).length,'challonge-export-bye');
 const occupied=slots.filter(x=>x!==null);requireValue(visited.size===by.size&&occupied.length===entrants.size&&new Set(occupied).size===entrants.size&&occupied.every(x=>entrants.has(x)),'challonge-export-roster');
 const normalized={type:'challonge-reviewed-slots-v1',previewOnly:true,roomCode:input.roomCode,roomId:input.roomId,registrationRosterRevision:input.registrationRosterRevision,qrCheckinRevision:input.qrCheckinRevision,expectedExistingDrawId:input.expectedExistingDrawId,bracketSize:size,slots,mapping:input.mapping};
 const plan=fromChallongeSlots(normalized,state);
 return {plan,results,completedCount:results.filter(x=>x.winnerId!==null).length,sourceParticipantCount:entrants.size};
}
// An explicit administrator import is a new, versioned draw, never a score
// write. A quiescent pre-start court plan can be retained while its forecasts
// are rebuilt. Active dispatch or retirement must use their normal workflow.
function requireAdministrator(profile){
 requireValue(profile?.role==='super_admin'&&profile.active===true&&!profile.isTestAccount&&!profile.deleted&&!['deleted','disabled','frozen'].includes(profile.accountStatus),'external-import-admin-required');
}
function checkPrestartCourtReplacement(before,after,profile,actorUid){
 requireAdministrator(profile);
 requireValue(!(before.matches||[]).some(m=>m.dispatchRevision),'external-import-dispatch');
 return checkForecastReplacement(before,after,actorUid);
}
// Role authorization for an external import remains distinct from validating a
// native redraw. Both must retain the current completed physical court plan.
function checkForecastReplacement(before,after,actorUid){
 requireValue(before.id===after.id&&before.cloudCode===after.cloudCode&&after.bracketDraw?.actorUid===actorUid,'external-import-room');
 requireValue(!before.startedAt&&!after.startedAt&&before.archiveStatus==='ongoing'&&after.archiveStatus==='ongoing'&&!(before.matches||[]).some(played)&&!(after.matches||[]).some(played),'external-import-real-play');
 requireValue(JSON.stringify(before.players)===JSON.stringify(after.players)&&before.registrationRosterRevision===after.registrationRosterRevision&&before.qrCheckinRevision===after.qrCheckinRevision,'external-import-stale');
 const plan=before.courtRetirementPlan;
 requireValue(plan?.status==='completed'&&JSON.stringify(plan)===JSON.stringify(after.courtRetirementPlan)&&Number(plan.targetCount)===Number(before.meta.stations)&&Number(after.meta.stations)===Number(before.meta.stations),'external-import-court-plan');
 requireValue(!(plan.expansionHeldIds||[]).length&&Object.values(plan.courts||{}).every(c=>!(c.holdIds||[]).length&&c.status!=='draining'),'external-import-court-held');
 requireValue(!Object.keys(before.forcedCourtExits||{}).length&&!Object.keys(after.forcedCourtExits||{}).length,'external-import-court-exit');
 requireValue(![...(before.matches||[]),...(after.matches||[])].some(m=>m.forceDetached||m.callPass||m.skippedAt||m.skipManualOnly||m.offlinePendingSync||m.resumeQueuedAt||(m.skipWaitFor||[]).length||m.passReturn||m.refereeSeatScoreRevision),'external-import-dispatch');
 requireValue(!(after.matches||[]).some(m=>m.dispatchRevision||m.dispatchPriorityAt||!Number.isInteger(m.station)||m.station<1||m.station>Number(after.meta.stations)),'external-import-new-court');
 requireValue(Object.values(before.courtAssignments||{}).every(c=>!c.lockedBy&&!c.lockedAt&&['ready','idle','pending'].includes(c.status||'idle')),'external-import-active-court');
 const ids=new Set((after.matches||[]).map(m=>m.id));
 const oldIds=new Set((before.matches||[]).map(m=>m.id));
 requireValue([...ids].every(id=>typeof id==='string'&&id&&!oldIds.has(id)),'external-import-new-court');
 const matchById=new Map(after.matches.map(m=>[m.id,m]));
 requireValue(ids.size===after.matches.length&&Object.entries(after.courtAssignments||{}).every(([key,c])=>{
  const station=Number(key.replace(/^court/,''));
  return Number.isInteger(station)&&station>0&&station<=Number(after.meta.stations)&&!c.lockedBy&&!c.lockedAt&&['ready','idle','pending'].includes(c.status||'idle')&&[c.currentMatchId,c.nextMatchId].every(id=>!id||matchById.get(id)?.station===station);
 }),'external-import-new-court');
 const roster={...before,registrationRosterRevision:before.registrationRosterRevision??0,qrCheckinRevision:before.qrCheckinRevision??0};
 const input={type:'bxh-single-elimination-start-preview-v1',previewOnly:true,roomId:before.id,roomCode:before.cloudCode,registrationRosterRevision:roster.registrationRosterRevision,qrCheckinRevision:roster.qrCheckinRevision,expectedExistingDrawId:before.bracketDraw?.id,bracketSize:after.bracketSize,participantCount:(before.players||[]).filter(p=>!before.meta.checkinRequired||p.checkedIn===true).length,matches:after.matches};
 const verified=validatePlan(input,roster);
 const nodes=new Map(after.matches.map(m=>[m.round+':'+m.indexInRound,m]));
 for(const m of after.matches){
  const a=m.a?.playerId||null,b=m.b?.playerId||null;
  if(m.round===0){
   const expected=m.isBye?(a||b):null;
   requireValue((m.winnerId||null)===expected&&Boolean(m.completed)===m.isBye&&!m.loserId,'external-import-bye');
  }else{
   const expectedA=nodes.get((m.round-1)+':'+(m.indexInRound*2))?.winnerId||null;
   const expectedB=nodes.get((m.round-1)+':'+(m.indexInRound*2+1))?.winnerId||null;
   requireValue(a===expectedA&&b===expectedB&&!m.winnerId&&!m.completed,'external-import-propagation');
  }
 }
 return verified;
}
function applyPlacement(state,placement){
 requireValue(!state.startedAt&&state.bracketSize===placement.size&&state.matches.length===placement.size-1&&!(state.matches||[]).some(played),'external-import-new-draw');
 for(const m of state.matches){
  const a=m.round===0?placement.leaves[m.indexInRound*2]:null,b=m.round===0?placement.leaves[m.indexInRound*2+1]:null;
  const bye=m.round===0&&!(a&&b);
  Object.assign(m,{a:a?{type:'player',playerId:a}:null,b:b?{type:'player',playerId:b}:null,isBye:bye,completed:bye,winnerId:bye?(a||b):null,loserId:null,status:bye?'completed':'pending',scoreA:0,scoreB:0,log:[],faultActions:[],startedAt:null,completedAt:bye?state.drawnAt:null,resultMethod:null,confirmedAt:null,confirmedBy:null});
 }
 // Forecasts belong to the freshly generated draw, not to actual play.
 state.courtAssignments={};
}
const api={validatePlan,fromChallongeSlots,fromChallongeExport,requireAdministrator,played,checkPrestartCourtReplacement,checkForecastReplacement,applyPlacement};
if(typeof module==='object'&&module.exports)module.exports=api;else root.BXHExternalBracketImport=api;
})(typeof window==='object'?window:null);
