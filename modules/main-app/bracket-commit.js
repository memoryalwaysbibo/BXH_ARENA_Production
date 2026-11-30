(function(root){
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
function signature(s={}){
 return JSON.stringify([s.drawnAt||null,s.bracketSize||0,s.meta?.formatType||'single',s.meta?.battleMode||'individual',
  (s.matches||[]).map(m=>[m.id,m.bracket,m.round,m.indexInRound,m.a?.playerId||null,m.b?.playerId||null,m.teamIds||null]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
}
// Read-only diagnostics from already-loaded private snapshots. Identity is
// always the canonical player ID, not a name or inferred roster position.
function detailedRoomDifference(local={},cloud={}){
 const index=(rows,key,project)=>{const by=new Map(),duplicates=[];for(const row of rows){if(!row||row[key]==null)continue;const id=String(row[key]);if(by.has(id)){duplicates.push(id);continue;}by.set(id,project(row));}return {by,duplicates};};
 const people=s=>index([...(s.players||[]).map(p=>({...p,rosterStatus:'confirmed'})),...(s.waitlistPlayers||[]).map(p=>({...p,rosterStatus:'waitlist'}))],'id',p=>({id:String(p.id),name:p.name??null,playerNo:p.playerNo??null,gameId:p.gameId??null,rosterStatus:p.rosterStatus,checkedIn:p.checkedIn===true}));
 const matches=s=>index(s.matches||[],'id',m=>m);
 const diff=(a,b,project=x=>x)=>{const changes=[];for(const id of new Set([...a.by.keys(),...b.by.keys()])){const before=a.by.has(id)?project(a.by.get(id)):null,after=b.by.has(id)?project(b.by.get(id)):null;if(JSON.stringify(before)!==JSON.stringify(after))changes.push({id,local:before,cloud:after});}return changes;};
 const a=people(local),b=people(cloud),m=matches(local),n=matches(cloud);
 const courts=s=>index(Object.entries(s.courtAssignments||{}).map(([id,c])=>({...c,id})),'id',c=>({currentMatchId:c.currentMatchId??null,nextMatchId:c.nextMatchId??null,status:c.status??null}));
 return {players:diff(a,b),pairings:diff(m,n,x=>({round:x.round??null,bracket:x.bracket??null,a:x.a?.playerId??null,b:x.b?.playerId??null,teamIds:x.teamIds??null})),dispatch:diff(m,n,x=>({station:x.station??null,revision:x.dispatchRevision??0,status:x.status??null})),courts:diff(courts(local),courts(cloud)),results:diff(m,n,x=>({scoreA:x.scoreA??null,scoreB:x.scoreB??null,completed:!!x.completed,winnerId:x.winnerId??null,loserId:x.loserId??null,confirmedAt:x.confirmedAt??null})),duplicatePlayerIds:{local:a.duplicates,cloud:b.duplicates},duplicateMatchIds:{local:m.duplicates,cloud:n.duplicates},updatedAt:{local:local.updatedAt??null,cloud:cloud.updatedAt??null},drawId:{local:local.bracketDraw?.id??null,cloud:cloud.bracketDraw?.id??null}};
}
// Present private diagnostics as grouped, escaped side-by-side values, without a write.
function renderConflictDetails(details={},revisions=[],labels=['現場','雲端']){
 const escape=v=>String(v??'未記錄').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const names={name:'姓名',playerNo:'參賽編號',gameId:'遊戲 ID',rosterStatus:'正備取',checkedIn:'報到',round:'輪次',bracket:'樹狀圖區域',a:'選手 A ID',b:'選手 B ID',teamIds:'隊伍 ID',station:'裁判台',revision:'派場版本',status:'狀態',currentMatchId:'目前場次',nextMatchId:'下一場次',scoreA:'A 比分',scoreB:'B 比分',completed:'已完成',winnerId:'勝方 ID',loserId:'敗方 ID',confirmedAt:'確認時間'};
 const format=(k,v)=>k==='checkedIn'?(v?'已報到':'未報到'):k==='rosterStatus'?({confirmed:'正取',waitlist:'備取'}[v]||v):typeof v==='boolean'?(v?'是':'否'):Array.isArray(v)?v.join('、'):v;
 const value=o=>o==null?'無此資料':Object.entries(o).filter(([k])=>k!=='id').map(([k,v])=>escape(names[k]||k)+'：'+escape(format(k,v))).join('<br>');
 const row=(id,l,c)=>'<tr><th scope="row" style="overflow-wrap:anywhere">'+escape(id)+'</th><td style="overflow-wrap:anywhere">'+l+'</td><td style="overflow-wrap:anywhere">'+c+'</td></tr>';
 const table=rows=>'<div style="overflow-x:auto"><table style="width:100%;table-layout:fixed;text-align:left"><thead><tr><th>識別碼／欄位</th><th>'+escape(labels[0])+'</th><th>'+escape(labels[1])+'</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
 const groups=[['players','名單及報到'],['pairings','配對'],['dispatch','動態派場'],['courts','裁判台'],['results','比分及賽果']];
 const sections=groups.map(([key,label])=>{const rows=details[key]||[];return '<details><summary>'+label+'（'+rows.length+' 筆）</summary>'+(rows.length?table(rows.map(x=>row(x.id,value(x.local),value(x.cloud)))):'<p>無差異</p>')+'</details>';});
 const meta=[row('最後更新時間',escape(details.updatedAt?.local),escape(details.updatedAt?.cloud)),row('抽籤 ID',escape(details.drawId?.local),escape(details.drawId?.cloud)),...revisions.map(x=>row(x.field,escape(x.local),escape(x.cloud)))];
 for(const [k,label] of [['duplicatePlayerIds','重複選手 ID'],['duplicateMatchIds','重複場次 ID']]){const d=details[k]||{};if(d.local?.length||d.cloud?.length)meta.push(row(label,escape((d.local||[]).join('、')||'無'),escape((d.cloud||[]).join('、')||'無')));}
 return '<section aria-label="資料差異明細"><p>以唯一識別碼比較，不以同名或人數判定相同。</p>'+sections.join('')+'<details><summary>版本及最後更新時間</summary>'+table(meta)+'</details></section>';
}
// Build only a reviewed attendance patch. Any other disagreement must use
// its owning workflow; never turn a local snapshot into a broad overwrite.
function planAttendanceResolution(details,mode,selections={}){
 if(!['cloud','local','merge'].includes(mode))throw Error('invalid-resolution-mode');
 const changes=[],unresolved=[],unsupported=[];
 if(mode==='cloud')return {mode,changes,unresolved,unsupported};
 for(const row of details?.players||[]){
  const a=row.local,b=row.cloud;
  if(!a||!b||a.rosterStatus!=='confirmed'||b.rosterStatus!=='confirmed'||a.name!==b.name||a.playerNo!==b.playerNo||a.gameId!==b.gameId){unsupported.push({kind:'roster',id:row.id});continue;}
  if(a.checkedIn===b.checkedIn)continue;
  const chosen=mode==='local'?'local':selections[row.id];
  if(!['local','cloud'].includes(chosen)){unresolved.push(row.id);continue;}
  if(chosen==='local')changes.push({playerId:row.id,expectedCheckedIn:b.checkedIn,checkedIn:a.checkedIn});
 }
 if(details?.drawId&&details.drawId.local!==details.drawId.cloud)unsupported.push({kind:'drawId',id:details.drawId.cloud});
 for(const k of ['pairings','dispatch','courts','results'])for(const row of details?.[k]||[])unsupported.push({kind:k,id:row.id});
 for(const k of ['duplicatePlayerIds','duplicateMatchIds'])for(const id of [...(details?.[k]?.local||[]),...(details?.[k]?.cloud||[])])unsupported.push({kind:k,id});
 return {mode,changes,unresolved,unsupported};
}
// Compare the pending client roster with a fresh private server read. Never
// decide that a rejected draw can commit merely because its counts match.
function rosterDifference(local={},remote={}){
 const byId=players=>new Map((players||[]).filter(p=>p&&p.id!=null).map(p=>[String(p.id),p]));
 const a=byId(local.players),b=byId(remote.players),names=items=>items.slice(0,8).map(p=>String(p.name||p.id||'未知選手'));
 const onlyCloud=[...b].filter(([id])=>!a.has(id)).map(([,p])=>p);
 const onlyLocal=[...a].filter(([id])=>!b.has(id)).map(([,p])=>p);
 const checkin=[...b].filter(([id,p])=>a.has(id)&&Boolean(a.get(id).checkedIn)!==Boolean(p.checkedIn)).map(([,p])=>p);
 const fields=['registrationRosterRevision','qrCheckinRevision','onsiteWaitlistRuntimeRevision','entrySelectionRevision','callRevision','teamResultRevision'];
 const revisions=fields.filter(k=>Number(local[k]||0)!==Number(remote[k]||0)).map(k=>({field:k,local:Number(local[k]||0),cloud:Number(remote[k]||0)}));
 const pairingChanged=!!(local.bracketDraw?.id&&remote.bracketDraw?.id&&signature(local)!==signature(remote));
 const details=detailedRoomDifference(local,remote);
 const changed=['players','pairings','dispatch','courts','results'].some(k=>details[k].length)||[details.duplicatePlayerIds,details.duplicateMatchIds].some(x=>x.local.length||x.cloud.length)||details.drawId.local!==details.drawId.cloud;
 if(!onlyCloud.length&&!onlyLocal.length&&!checkin.length&&!revisions.length&&!pairingChanged&&!changed)return null;
 return {localCount:a.size,cloudCount:b.size,onlyCloud:{count:onlyCloud.length,names:names(onlyCloud)},onlyLocal:{count:onlyLocal.length,names:names(onlyLocal)},checkin:{count:checkin.length,names:names(checkin)},revisions,pairingChanged,details};
}
// The pre-start individual single-elimination draw is defined by its round-zero
// placements, not by later propagated entrants or count alone.
function prestartRosterMatches(roster,draw){
 if(draw.meta?.formatType!=='single'||draw.meta?.battleMode!=='individual')return true;
 if(roster.meta?.formatType!==draw.meta.formatType||roster.meta?.battleMode!==draw.meta.battleMode||
    Boolean(roster.meta.checkinRequired)!==Boolean(draw.meta.checkinRequired))return false;
 const eligible=(roster.players||[]).filter(p=>p&&(!roster.meta.checkinRequired||p.checkedIn===true)).map(p=>p.id);
 const paired=(draw.matches||[]).filter(m=>m.bracket==='SE'&&m.round===0).flatMap(m=>[m.a?.playerId,m.b?.playerId]).filter(id=>id!=null);
 const valid=ids=>ids.every(id=>typeof id==='string'&&id.length>0)&&new Set(ids).size===ids.length;
 return eligible.length>=2&&valid(eligible)&&valid(paired)&&eligible.length===paired.length&&
    JSON.stringify(eligible.slice().sort())===JSON.stringify(paired.slice().sort());
}
// A redraw may replace only the exact unplayed forecast reviewed when the
// operation was generated. This fingerprint is distinct from the draw itself.
function courtForecastSignature(state={}){
 const fields=['id','station','dispatchRevision','dispatchPriorityAt','retirementMoves','forceDetached','offlinePendingSync','callPass','skippedAt','skipManualOnly','skipWaitFor','resumeQueuedAt','passReturn','refereeSeatScoreRevision','status','startedAt','completedAt','confirmedAt','confirmedBy','scoreA','scoreB','log','faultActions'];
 const rows=(state.matches||[]).map(m=>fields.map(k=>m[k]??null)).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
 return JSON.stringify([state.meta?.stations,state.courtRetirementPlan||null,state.forcedCourtExits||{},state.courtAssignments||{},rows]);
}
function publicForecastSignature(s={}){
 const matches=(s.matches||[]).map(m=>[m.id,m.station??null,m.status||'pending']).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
 const courts=Object.entries(s.courtAssignments||{}).map(([key,c])=>[key,c?.currentMatchId||null,c?.nextMatchId||null,c?.status||'idle']).sort((a,b)=>a[0].localeCompare(b[0]));
 const roster=(s.players||[]).map(p=>[p.id,p.checkedIn===true]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
 return JSON.stringify([matches,courts,roster,Number(s.meta?.stations||1),s.startedAt||null]);
}
// P0-07: cancel only an unused draw. Clear dynamic references, never reset
// registration, fixed court configuration, or settlement/audit fields.
const cancelFields={bracketSize:0,matches:[],drawnAt:null,currentMatchId:null,championId:null,runnerUpId:null,thirdId:null,fourthId:null,gfMatchId:null,gfResetMatchId:null,bronzeMatchId:null,rrRounds:0,lbChampionDesc:null,courtAssignments:{},celebrationShown:false,rosterLocked:false};
function cancelSnapshot(base){
 if(base.startedAt||base.archiveStatus!=='ongoing'||base.ladderPointsAwarded||base.ladderAwardedAt||base.championId||base.runnerUpId||base.thirdId||base.fourthId||base.completedAt||!(!base.settlementPhase||base.settlementPhase==='idle'))throw Error('bracket-started');
 if(!base.bracketSize&&!(base.matches||[]).length)throw Error('bracket-not-drawn');
 if((base.matches||[]).some(m=>m.scoreA||m.scoreB||m.log?.length||m.faultActions?.length||m.confirmedAt||m.confirmedBy||m.refereeSeatScoreRevision||(!m.isBye&&(m.completed||m.startedAt||m.winnerId||m.loserId))||['in_progress','paused'].includes(m.status)||m.forceDetached||m.offlinePendingSync||m.callPass||m.skippedAt||m.passReturn))throw Error('bracket-reset-real-play');
 if(Object.keys(base.forcedCourtExits||{}).length||Object.values(base.courtAssignments||{}).some(c=>c.lockedAt||c.lockedBy||!['idle','pending','ready'].includes(c.status||'idle'))||base.courtRetirementPlan&&(base.courtRetirementPlan.status!=='completed'||base.courtRetirementPlan.expansionHeldIds?.length||Object.values(base.courtRetirementPlan.courts||{}).some(c=>c.holdIds?.length||c.status==='draining')))throw Error('court-dispatch-stale');
 return {...clone(base),...clone(cancelFields)};
}
function assertCancellation(remote,incoming,options){
 const expected=cancelSnapshot(remote);
 if(!options.bracketCommit.baseCourtSignature||courtForecastSignature(remote)!==options.bracketCommit.baseCourtSignature)throw Error('court-dispatch-stale');
 if((remote.bracketDraw?.id??null)!==options.bracketCommit.baseDrawId)throw Error('bracket-version-conflict');
 if(!incoming.bracketDraw?.cancelled||incoming.startedAt||incoming.id!==remote.id||!incoming.bracketDraw.id)throw Error('invalid-bracket-commit');
 for(const field of [...Object.keys(cancelFields),'players','waitlistPlayers','registrationRosterRevision','qrCheckinRevision','courtRetirementPlan','forcedCourtExits','ladderPointsAwarded','ladderAwardedAt','ladderSeasonId','settlementPhase','settlementAttempt'])if(JSON.stringify(expected[field])!==JSON.stringify(incoming[field]))throw Error('bracket-roster-changed');
 if(Number(incoming.meta?.stations||1)!==Number(remote.meta?.stations||1))throw Error('court-lifecycle-stale');
}
function assertWrite(remote,incoming,options={}){
 const same=remote.bracketDraw?.id&&remote.bracketDraw.id===incoming.bracketDraw?.id;
 if(options.bracketCommit){
  if(same){if(signature(remote)!==signature(incoming))throw Error('bracket-version-conflict');return 'already-committed';}
  if(remote.startedAt||remote.archiveStatus==='completed')throw Error('bracket-started');
  if(signature(remote)!==options.bracketCommit.baseSignature)throw Error('bracket-version-conflict');
  if(!incoming.bracketDraw?.id||incoming.startedAt)throw Error('invalid-bracket-commit');
  if(options.bracketCommit.cancel===true){assertCancellation(remote,incoming,options);return 'write';}
  if(incoming.bracketDraw.cancelled)throw Error('invalid-bracket-commit');
  if(!options.adminOperationalOverride&&!prestartRosterMatches(remote,incoming))throw Error('bracket-roster-changed');
 }else if(remote.bracketDraw?.id&&!same)throw Error('bracket-version-conflict');
 if(remote.startedAt&&!incoming.startedAt)throw Error('bracket-started');
 if(!remote.startedAt&&incoming.startedAt&&options.bracketStartSignature!==signature(remote))throw Error('bracket-version-conflict');
 if(!remote.startedAt&&incoming.startedAt&&!options.adminOperationalOverride&&
    !prestartRosterMatches(remote,incoming))throw Error('bracket-roster-changed');
 return 'write';
}
function create(ctx){
 let busy=false,pending=null,error='',result='',phase='',inFlightWrite=null;
 let difference=null;
 let phaseAt=0,timings=[],cancelRetry=null;
 function progress(next){
  const now=Date.now();if(phaseAt)timings.push({phase,elapsedMs:now-phaseAt});
  phase=next;phaseAt=now;
  try{ctx.trace?.({phase,timings:timings.slice()});}catch{}
  if(ctx.current())ctx.changed();
 }
 const key='bxh-bracket-pending-v1:'+ctx.key;
 try{const saved=JSON.parse(ctx.storage?.getItem(key)||'null');if(saved?.snapshot?.bracketDraw?.id&&saved.baseSignature){pending=saved;result='failed';error=saved.dispatchConflict||saved.rosterConflict||'pending-upload-unconfirmed';}}catch{}
 function keep(){if(pending){if(!ctx.storage)throw Error('pending-storage-unavailable');ctx.storage.setItem(key,JSON.stringify(pending));}else ctx.storage?.removeItem(key);}
 const deadline=(p,budget=Infinity)=>Promise.race([p,new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error('confirmation-timeout')),Math.min(ctx.timeoutMs||20000,budget));p.finally(()=>clearTimeout(timer)).catch(()=>{});})]);
 function matches(result,snapshot){return (!pending?.adminOperationalOverride||result?.data?.adminOperationOverrides?.some(r=>r.id===pending.adminOperationalOverride.id))&&result?.ok===true&&result.data?.id===snapshot.id&&signature(result.data)===signature(snapshot)&&signature(result.publicData)===signature(snapshot)&&publicForecastSignature(result.data)===publicForecastSignature(result.publicData)&&result.data.bracketDraw?.id===snapshot.bracketDraw?.id;}
 // A UI deadline cannot cancel a Firestore transaction. Reconcile its eventual
 // outcome read-only; never generate or submit another draw from this callback.
 async function reconcileLate(candidate){
  if(busy||pending!==candidate||!ctx.current())return;
  busy=true;progress('confirming');
  try{
   const latest=await deadline(ctx.read());
   if(!ctx.current()||pending!==candidate)return;
   if(!latest?.data?.startedAt&&latest?.data?.archiveStatus!=='completed'&&matches(latest,candidate.snapshot)){
    ctx.apply(latest.data);pending=null;keep();error='';result='success';progress('success');ctx.success();
   }
  }catch{}finally{busy=false;if(ctx.current())ctx.changed();}
 }
 async function retry(firstSubmission=false){
  if(busy||!pending||!ctx.current())return false;
  // A definitive dispatch/lifecycle rejection cannot be fixed by resending
  // the saved pairing. Reconcile read-only, even after a page reload.
  if(pending.dispatchConflict||pending.rosterConflict){await discard();return false;}
  busy=true;error='';result='';difference=null;phaseAt=0;timings=[];
  let lateWrite=null,cancelled=false,confirmedByTransaction=false;
  let stopWaiting;
  const stop=new Promise(resolve=>{stopWaiting=resolve;});
  cancelRetry=()=>{cancelled=true;stopWaiting();};
  const wait=promise=>Promise.race([promise,stop]).then(value=>{
   if(cancelled)throw Error('upload-cancelled');
   return value;
  });
  const feedbackUntil=Date.now()+(ctx.minimumFeedbackMs??(ctx.cloud()?2000:0));
  const waitForFeedback=()=>wait(new Promise(resolve=>setTimeout(resolve,Math.max(0,feedbackUntil-Date.now()))));
  ctx.changed();
  try{
   keep();
   if(ctx.cloud()){
    // Drain earlier state saves before starting the draw's network budget.
    // No draw write is enqueued if this independent queue wait expires.
    progress('waiting');
    try{if(ctx.waitForWrites)await wait(deadline(Promise.resolve(ctx.waitForWrites())));}
    catch(e){if(e.message==='confirmation-timeout')throw Error('queue-wait-timeout');throw e;}
    // Also serialize explicit retries with a transaction that outlived its UI.
    if(inFlightWrite){
     try{await wait(deadline(inFlightWrite));}catch(e){if(e.message==='confirmation-timeout')throw Error('queue-wait-timeout');}
    }
    if(cancelled||!ctx.current())return false;
    const expires=Date.now()+(ctx.totalTimeoutMs??25000);
    const run=fn=>{const remaining=expires-Date.now();if(remaining<=0)throw Error('confirmation-timeout');return wait(deadline(fn(),remaining));};
    const pause=async attempt=>{await wait(new Promise(resolve=>setTimeout(resolve,(ctx.confirmationDelayMs??500)*attempt)));if(!ctx.current())throw Error('stale-context');};
    const competing=latest=>latest?.ok===true&&!matches(latest,pending.snapshot)&&
     latest.data.bracketDraw?.id!==pending.snapshot.bracketDraw.id&&
     (signature(latest.data)!==pending.baseSignature||latest.data.startedAt);
    async function readUntil(accept){
     let latest={ok:false};
     for(let attempt=0;attempt<3;attempt++){
      if(!ctx.current())throw Error('stale-context');
      try{latest=await run(()=>ctx.read());}catch(e){if(cancelled||e.message==='confirmation-timeout')throw e;latest={ok:false};}
      if(accept(latest)||competing(latest))return latest;
      if(attempt<2)await pause(attempt+1);
     }
     return latest;
    }
    // A new draw has no earlier write to reconcile. The transaction checks
    // its base pairing, room state and roster against the server itself.
    let latest=null;
    if(!firstSubmission){
     progress('checking');
     latest=await readUntil(value=>value?.ok===true);
    }
    if(cancelled||!ctx.current())return false;
    for(let attempt=0;!matches(latest,pending.snapshot);attempt++){
     if(latest&&!latest.ok)throw Error('cloud-readback-unconfirmed');
     if(competing(latest)){
      ctx.apply(latest.data);pending=null;keep();
      throw Error('bracket-version-conflict');
     }
     if(latest&&(signature(latest.data)!==pending.baseSignature||latest.data.startedAt))throw Error('bracket-version-conflict');
     // Both attempts use the persisted operation ID and identical pairing.
     // The transaction still rejects a concurrent draw/start or stale roster.
     let writeError=null,acknowledged=false;
     try{
      if(pending.adminOperationalOverride&&!ctx.authorizeOverride?.(pending.adminOperationalOverride))throw Error('admin-override-not-authorized');
      progress('writing');
      acknowledged=await run(()=>{
       const promise=Promise.resolve(ctx.write(clone(pending.snapshot),{bracketCommit:{baseSignature:pending.baseSignature,...(pending.cancelBracket?{cancel:true,baseDrawId:pending.baseDrawId}:{}),...(pending.baseCourtSignature?{baseCourtSignature:pending.baseCourtSignature}:{})},...(pending.externalBracketImport?{externalBracketImport:true}:{}),...(pending.adminOperationalOverride?{adminOperationalOverride:pending.adminOperationalOverride}:{})}));
       inFlightWrite=promise;
       promise.finally(()=>{if(inFlightWrite===promise)inFlightWrite=null;}).catch(()=>{});
       lateWrite=promise;return promise;
      });
     }catch(e){writeError=e;}
     // A Firestore rejection is definitive for this transaction.
     if(['permission-denied','firestore/permission-denied'].includes(writeError?.code))throw Error('permission-denied');
     if(cancelled||!ctx.current())return false;
     if(acknowledged?.committed===true&&matches(acknowledged,pending.snapshot)){
      const local=ctx.state();
      const versionFields=['updatedAt','registrationRosterRevision','qrCheckinRevision','onsiteWaitlistRuntimeRevision','callRevision','entrySelectionRevision','teamResultRevision'];
      if(!local.startedAt&&local.archiveStatus!=='completed'&&
         versionFields.every(field=>Number(acknowledged.data[field]||0)>=Number(local[field]||0))){
       confirmedByTransaction=true;
       latest=acknowledged;
       break;
      }
     }
     const failureCode=ctx.writeFailureCode?.()||writeError?.code||writeError?.message||'';
     if(acknowledged===false&&!writeError&&['court-dispatch-stale','court-lifecycle-stale','court-exit-stale'].includes(failureCode)){pending.dispatchConflict=failureCode;}
     if(acknowledged===false&&!writeError&&(failureCode==='bracket-roster-changed'||pending.cancelBracket&&['registration-roster-stale','qr-checkin-state-stale'].includes(failureCode)))pending.rosterConflict=failureCode;
     keep();if(cancelled||!ctx.current())return false;
     // Never flash failure while a committed private/public readback is settling.
     progress('confirming');latest=await readUntil(value=>matches(value,pending.snapshot));
     if(matches(latest,pending.snapshot))break;
     if(competing(latest)){ctx.apply(latest.data);pending=null;keep();throw Error('bracket-version-conflict');}
     if(pending.dispatchConflict||pending.rosterConflict)throw Error(pending.dispatchConflict||pending.rosterConflict);
     const canRebase=pending.adminOperationalOverride&&ctx.authorizeOverride?.(pending.adminOperationalOverride)&&
      ctx.rebaseOverride&&['registration-roster-stale','qr-checkin-state-stale','call-state-stale'].includes(failureCode)&&
      acknowledged===false&&!writeError&&latest?.ok&&signature(latest.data)===pending.baseSignature&&!latest.data.startedAt;
     if(canRebase){pending.snapshot=clone(ctx.rebaseOverride(latest.data,pending.snapshot,pending.adminOperationalOverride));keep();}
     const canRefreshNormal=!pending.cancelBracket&&!pending.adminOperationalOverride&&ctx.rebaseRosterFence&&
      ['registration-roster-stale','qr-checkin-state-stale'].includes(failureCode)&&
      acknowledged===false&&!writeError&&latest?.ok&&signature(latest.data)===pending.baseSignature&&!latest.data.startedAt;
     if(canRefreshNormal){
      const refreshed=ctx.rebaseRosterFence(latest.data,pending.snapshot);
      if(refreshed){pending.snapshot=clone(refreshed);keep();}
      else {pending.rosterConflict='bracket-roster-changed';keep();throw Error('bracket-roster-changed');}
     }
     const permanent=!canRebase&&!canRefreshNormal&&/permission-denied|unauthenticated|stale|managed|bracket-version-conflict|bracket-started|bracket-roster-changed/.test(failureCode);
     // Only retry a rejected write after an authoritative unchanged-base read.
     // A timeout/unknown acknowledgement or a committed draw is read-only recovery.
     if(attempt>=(pending.adminOperationalOverride?2:1)||acknowledged!==false||writeError||permanent||!latest?.ok||
       signature(latest.data)!==pending.baseSignature||latest.data.startedAt)
      throw writeError||Error(failureCode||'cloud-readback-unconfirmed');
     await pause(1);
    }
    if(cancelled||!ctx.current())return false;
    ctx.apply(latest.data);
   }else{
    if(await ctx.local(pending.snapshot)!==true)throw Error('local-save-unconfirmed');
    if(cancelled||!ctx.current())return false;ctx.apply(pending.snapshot);
   }
   if(!confirmedByTransaction)await waitForFeedback();
   if(cancelled||!ctx.current())return false;
   pending=null;keep();result='success';progress('success');ctx.success();return true;
  }catch(e){
   if(cancelled)return false;
   try{if(e.message!=='permission-denied')await waitForFeedback();}catch{return false;}
   error=e.message||'cloud-save-unconfirmed';result='failed';
   if(ctx.cloud()&&pending&&/stale|conflict|roster-changed/.test(error)){
    try{const current=await deadline(ctx.read(),5000);if(ctx.current()&&current?.ok&&current.data?.id===pending.snapshot.id)
     difference=rosterDifference(pending.snapshot,current.data);}catch{}
   }
   try{ctx.trace?.({phase,error,elapsedMs:Date.now()-phaseAt,timings:timings.slice()});}catch{}
   return false;
  }
  finally{
   cancelRetry=null;
   busy=false;
   if(cancelled)await discard();
   if(pending&&error==='confirmation-timeout'&&lateWrite){
    const candidate=pending;
    lateWrite.then(()=>reconcileLate(candidate),()=>reconcileLate(candidate)).catch(()=>{});
   }
   if(ctx.current())ctx.changed();
  }
 }
 async function begin(options={}){
  if(busy||pending||!ctx.current())return false;
  const override=options.adminOperationalOverride;
  if(override&&!ctx.authorizeOverride?.(override))return false;
  error='';result='';difference=null;
  const base=ctx.state();if(base.startedAt||base.archiveStatus==='completed')return false;
  let snapshot;try{snapshot=options.cancelBracket?cancelSnapshot(base):ctx.generate(options);}catch(e){error=e.message;result='failed';ctx.changed();return false;}if(!snapshot)return false;
  const id=ctx.operationId(),at=Date.now();
  snapshot.updatedAt=Math.max(at,Number(base.updatedAt||0)+1);
  snapshot.bracketDraw={id,revision:Number(base.bracketDraw?.revision||0)+1,at,actorUid:ctx.actorUid,...(options.cancelBracket?{cancelled:true}:{})};
  snapshot.bracketDrawHistory=[...(base.bracketDrawHistory||[]),snapshot.bracketDraw].slice(-20);
  pending={baseSignature:signature(base),baseCourtSignature:courtForecastSignature(base),snapshot:clone(snapshot),...(options.cancelBracket?{cancelBracket:true,baseDrawId:base.bracketDraw?.id??null}:{}),...(options.externalBracketPlan?{externalBracketImport:true}:{}),...(override?{adminOperationalOverride:clone(override)}:{})};
  try{keep();}catch{error='pending-storage-unavailable';result='failed';ctx.changed();return false;}
  return retry(!override);
 }
 async function discard(){
  if(!pending||!ctx.current())return;
  if(busy){cancelRetry?.();return;}
  busy=true;ctx.changed();
  try{
   if(ctx.cloud()){const latest=await deadline(ctx.read());if(!latest?.ok||latest.data?.id!==pending.snapshot.id||!latest.publicData||signature(latest.data)!==signature(latest.publicData)||
    ((pending.dispatchConflict||pending.rosterConflict)&&publicForecastSignature(latest.data)!==publicForecastSignature(latest.publicData))||
    // The production public whitelist intentionally omits bracketDraw (it
    // contains the actor UID). Compare public pairing structure; only check
    // the operation ID when a projection explicitly includes it.
    (latest.publicData.bracketDraw?.id!=null&&latest.data.bracketDraw?.id!==latest.publicData.bracketDraw.id))throw Error('cloud-readback-unconfirmed');
    if(!ctx.current())return;ctx.apply(latest.data);}
   pending=null;keep();error='';result='';
  }catch(e){error=e.message;}
  finally{busy=false;if(ctx.current())ctx.changed();}
 }
 async function renewOverride(approval){
  const prior=pending?.adminOperationalOverride;
  if(busy||!prior||!ctx.current()||!ctx.authorizeOverride?.(approval)||approval.id!==prior.id||
   approval.operation!==prior.operation||JSON.stringify([...(approval.participantIds||[])].sort())!==JSON.stringify([...(prior.participantIds||[])].sort()))return false;
  pending.adminOperationalOverride=clone(approval);keep();return retry();
 }
 function selection(){
  const ids=[...new Set((pending?.snapshot.matches||[]).flatMap(m=>[m.a?.playerId,m.b?.playerId]).filter(Boolean).map(String))];
  return ids.map(id=>({id,name:(pending.snapshot.players||[]).find(p=>String(p.id)===id)?.name||id}));
 }
 async function forceSubmit(approval){
  if(busy||!pending||pending.dispatchConflict||pending.rosterConflict||!ctx.current()||!ctx.authorizeOverride?.(approval)||approval.operation!=='draw-bracket')return false;
  const ids=selection().map(p=>p.id).sort(),approved=[...(approval.participantIds||[])].sort();
  if(JSON.stringify(ids)!==JSON.stringify(approved)||ids.length<2)return false;
  if(pending.adminOperationalOverride&&pending.adminOperationalOverride.id!==approval.id)return false;
  busy=true;error='';ctx.changed();let resume=false;
  try{
   // Read before promoting: a lost acknowledgement must not create a second draw.
   const latest=await deadline(ctx.read());
   if(!ctx.current())throw Error('stale-context');
   if(!ctx.authorizeOverride?.(approval))throw Error('admin-override-not-authorized');
   if(!latest?.ok)throw Error('cloud-readback-unconfirmed');
   if(latest.data.id!==pending.snapshot.id)throw Error('admin-override-room-changed');
   if(latest.data.startedAt||latest.data.archiveStatus==='completed')throw Error('bracket-started');
   if(matches(latest,pending.snapshot)){
    ctx.apply(latest.data);pending=null;keep();result='success';ctx.success();return true;
   }
   // A private commit awaiting its public mirror is read-only recovery.
   if(latest.data.bracketDraw?.id===pending.snapshot.bracketDraw.id)throw Error('cloud-readback-unconfirmed');
   if(signature(latest.data)!==pending.baseSignature)throw Error('bracket-version-conflict');
   if(latest.data.onsiteWaitlistServerOwned===true&&latest.data.onsiteWaitlistFinalized!==true)throw Error('onsite-waitlist-managed');
   const known=new Set((latest.data.players||[]).map(p=>String(p.id)));
   if(ids.some(id=>!known.has(id)))throw Error('admin-override-roster-changed');
   if(!ctx.rebaseOverride)throw Error('admin-override-rebase-unavailable');
   const rebased=clone(ctx.rebaseOverride(latest.data,clone(pending.snapshot),approval));
   if(signature(rebased)!==signature(pending.snapshot)||rebased.bracketDraw?.id!==pending.snapshot.bracketDraw.id||rebased.startedAt)
    throw Error('admin-override-pairing-changed');
   pending.snapshot=rebased;pending.adminOperationalOverride=clone(approval);keep();resume=true;
  }catch(e){error=e.code||e.message||'cloud-save-unconfirmed';result='failed';}
  finally{busy=false;if(ctx.current())ctx.changed();}
  return resume?retry():false;
 }
 // Shared read-only preview; never start, redraw or write cloud state.
 function previewToken(s){
  return JSON.stringify([s.id,s.bracketDraw?.id||null,signature(s),courtForecastSignature(s),publicForecastSignature(s),s.registrationRosterRevision,s.qrCheckinRevision,s.callRevision,s.onsiteWaitlistRuntimeRevision,s.entrySelectionRevision]);
 }
 async function readPrestartComparison(previous){
  const latest=await deadline(ctx.read());
  if(!ctx.current()||latest?.ok!==true||latest.data?.id!==previous.id||latest.data.startedAt||latest.data.archiveStatus!=='ongoing'||!latest.publicData)return null;
  const ok=signature(latest.data)===signature(latest.publicData)&&publicForecastSignature(latest.data)===publicForecastSignature(latest.publicData)&&
     (latest.publicData.bracketDraw?.id==null||latest.publicData.bracketDraw.id===latest.data.bracketDraw?.id);
  return {ok,data:latest.data,publicData:latest.publicData};
 }
 async function readVerifiedPrestart(previous){const latest=await readPrestartComparison(previous);return latest?.ok?latest.data:null;}
 async function inspectPrestart(){
  if(busy||pending||!ctx.current()||!ctx.cloud())return false;
  const previous=ctx.state();if(previous.startedAt)return false;
  busy=true;ctx.changed();
  try{
   const comparison=await readPrestartComparison(previous);if(!comparison)return false;
   if(!comparison.ok){
    const {data,publicData}=comparison,details=detailedRoomDifference(data,publicData);
    const revisions=['drawnAt','bracketSize','registrationRosterRevision','qrCheckinRevision'].map(field=>({field,local:data[field]??null,cloud:publicData[field]??null}));
    return {ok:false,reason:'public-private-conflict',details,revisions};
   }
   const latest=comparison.data;
   const eligible=(latest.players||[]).filter(p=>p&&(!latest.meta?.checkinRequired||p.checkedIn===true));
   const paired=new Set((latest.matches||[]).filter(m=>m.bracket==='SE'&&m.round===0).flatMap(m=>[m.a?.playerId,m.b?.playerId]).filter(Boolean));
   return {ok:true,token:previewToken(latest),changes:rosterDifference(previous,latest),eligible:eligible.length,paired:paired.size,
    rosterCurrent:prestartRosterMatches(latest,latest),drawId:latest.bracketDraw?.id??null,rosterRevision:latest.registrationRosterRevision??0,qrRevision:latest.qrCheckinRevision??0,
    courtCount:latest.meta?.stations||1,courtPlan:latest.courtRetirementPlan?.status||'none',lockedCourts:Object.values(latest.courtAssignments||{}).filter(c=>c.lockedAt||c.lockedBy).length};
  }catch{return false;}finally{busy=false;if(ctx.current())ctx.changed();}
 }
 async function refreshPrestart(expectedToken){
  if(busy||pending||!ctx.current()||!ctx.cloud())return false;
  const previous=ctx.state();if(previous.startedAt)return false;
  busy=true;ctx.changed();
  try{
   const latest=await readVerifiedPrestart(previous);if(!latest||(expectedToken&&previewToken(latest)!==expectedToken))return false;
   const changes=rosterDifference(previous,latest);ctx.apply(latest);error='';result='';difference=null;
   return {ok:true,changes};
  }catch{return false;}finally{busy=false;if(ctx.current())ctx.changed();}
 }
 return {begin,retry,discard,inspectPrestart,refreshPrestart,renewOverride,forceSubmit,selection,submit:()=>pending?retry():begin(),blocked:()=>busy||!!pending,busy:()=>busy,status:()=>({busy,pending:!!pending,canDiscard:!!pending&&(!busy||!!cancelRetry),error,result,phase,difference,dispatchConflict:pending?.dispatchConflict||null,rosterConflict:pending?.rosterConflict||null,timings:timings.slice(),override:pending?.adminOperationalOverride?clone(pending.adminOperationalOverride):null}),async verify(snapshot){
  if(busy||pending)return false;if(!ctx.cloud())return true;
  try{const latest=await deadline(ctx.read());return ctx.current()&&!busy&&!pending&&signature(ctx.state())===signature(snapshot)&&ctx.state().bracketDraw?.id===snapshot.bracketDraw?.id&&latest?.ok===true&&latest.data.id===snapshot.id&&!latest.data.startedAt&&latest.data.bracketDraw?.id===snapshot.bracketDraw?.id&&prestartRosterMatches(latest.data,snapshot)&&signature(latest.data)===signature(snapshot)&&signature(latest.publicData)===signature(snapshot)&&publicForecastSignature(latest.data)===publicForecastSignature(snapshot)&&publicForecastSignature(latest.data)===publicForecastSignature(latest.publicData);}catch{return false;}
 }};
}
function createServer(ctx){
 const key='bxh-v2-lifecycle:'+ctx.key;
 let pending=null,busy=false,error='',result='',phase='',action='draw',difference=null;
 try{
  const saved=JSON.parse(ctx.storage?.getItem(key)||'null');
  if(['draw','start','cancel'].includes(saved?.action)&&saved.data?.operationId&&saved.data.code===ctx.code&&saved.data.roomId===ctx.roomId){
   pending=saved;action=saved.action;error='confirmation-timeout';
  }
 }catch{}
 function clear(){pending=null;try{ctx.storage?.removeItem(key);}catch{}}
 async function readPair(){
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('confirmation-timeout')),ctx.readTimeoutMs??8000);});
  const latest=await Promise.race([Promise.resolve().then(ctx.read),timeout]).finally(()=>clearTimeout(timer));
  if(!ctx.current()||!latest?.ok||latest.data?.id!==ctx.roomId||!latest.publicData||
     signature(latest.data)!==signature(latest.publicData))throw Error('confirmation-timeout');
  return latest;
 }
 async function confirm(receipt,kind){
  // A server-only read can fail briefly even after the transaction has committed.
  // Keep the same operation pending and retry the read, never generating a new draw.
  const attempts=ctx.confirmationAttempts??3;
  for(let attempt=0;attempt<attempts;attempt++){
   try{
    const latest=await readPair();
    if(latest.data.bracketDraw?.id===receipt.drawId&&
       (kind!=='start'||latest.data.startedAt===receipt.startedAt&&latest.publicData.startedAt===receipt.startedAt)&&
       (kind!=='cancel'||latest.data.bracketDraw?.cancelled===true&&!latest.data.bracketSize&&!latest.publicData.bracketSize)){
     return latest;
    }
    if(Number(latest.data.bracketDraw?.revision||0)>Number(receipt.revision||0)&&kind!=='start'){
     ctx.apply(latest.data);clear();throw Error('bracket-version-conflict');
    }
   }catch(e){
    if(e.message!=='confirmation-timeout')throw e;
   }
   if(!ctx.current())return null;
   if(attempt+1<attempts)await new Promise(resolve=>setTimeout(resolve,(ctx.confirmationDelayMs??500)*(attempt+1)));
  }
  throw Error('confirmation-timeout');
 }
 async function retry(){
  if(busy||!pending||!ctx.current())return false;
  const {action:kind,data}=pending;
  busy=true;error='';result='';difference=null;phase='writing';ctx.changed();
  try{
   let receipt;
   for(let attempt=0;attempt<2;attempt++){
    try{receipt=await ctx.send(kind,data);break;}
    catch(e){
     if(!ctx.current())return false;
     if(attempt||!['functions/deadline-exceeded','functions/unavailable','functions/internal','functions/unknown'].includes(e.code))throw e;
     // The first call may have committed before its acknowledgement was lost.
     // Replaying the identical operation ID returns the original receipt.
    }
   }
   if(!ctx.current())return false;
   if(!receipt?.ok||!receipt.drawId||(kind==='start'&&!receipt.startedAt)||(kind==='cancel'&&receipt.cancelled!==true))throw Error('confirmation-timeout');
   phase='confirming';ctx.changed();
   const latest=await confirm(receipt,kind);
   if(!latest)return false;
   ctx.apply(latest.data);clear();result='success';ctx.success(kind);return true;
  }catch(e){
   if(!ctx.current())return false;
   if(['functions/failed-precondition','functions/invalid-argument','functions/not-found'].includes(e.code))clear();
   // A definitive authorization rejection must not be presented as a timeout.
   // Keep the pending operation ID; do not grant access or change retry semantics.
   const authorizationError=['permission-denied','functions/permission-denied','firestore/permission-denied'].includes(e.code)?'permission-denied':
    ['unauthenticated','functions/unauthenticated','firestore/unauthenticated'].includes(e.code)?'unauthenticated':'';
   error=authorizationError||(pending?'confirmation-timeout':e.details?.reason||e.message);result='failed';
   if(!pending&&['draw','cancel'].includes(kind)){
    try{const latest=await readPair();if(ctx.current()&&!latest.data.startedAt){
     difference=rosterDifference(ctx.state(),latest.data);
     if(difference)ctx.apply(latest.data);
    }}catch{}
   }
   return false;
  }finally{busy=false;if(ctx.current())ctx.changed();}
 }
 async function submit(kind,options={}){
  if(busy||!ctx.current()||options.adminOperationalOverride)return false;
  if(pending)return pending.action===kind?retry():false;
  const snapshot=ctx.state();action=kind;
  const data={code:ctx.code,roomId:ctx.roomId,rosterRevision:options.rosterRevision??snapshot.registrationRosterRevision??0,
   operationId:ctx.operationId(),...(kind==='cancel'?{baseDrawId:snapshot.bracketDraw?.id,cancel:true,baseCourtSignature:courtForecastSignature(snapshot)}:kind==='draw'?{baseDrawId:options.baseDrawId===undefined?(snapshot.bracketDraw?.id??null):options.baseDrawId}:
    {drawId:snapshot.bracketDraw?.id,confirmEarlyStart:options.confirmEarlyStart===true})};
  try{
   if(!ctx.storage)throw Error('pending-storage-unavailable');
   ctx.storage.setItem(key,JSON.stringify({action:kind,data}));pending={action:kind,data};
  }catch(e){error='pending-storage-unavailable';result='failed';ctx.changed();return false;}
  return retry();
 }
 return {server:true,begin:options=>submit(options?.cancelBracket?'cancel':'draw',options),start:confirmEarlyStart=>submit('start',{confirmEarlyStart}),
  retry,submit:()=>pending?retry():submit('draw'),blocked:()=>busy||!!pending,
  status:()=>({action,busy,pending:!!pending,error,result,phase,difference}),async verify(snapshot){
   if(busy||pending)return false;
   try{const latest=await readPair();return !busy&&!pending&&!latest.data.startedAt&&latest.data.bracketDraw?.id===snapshot.bracketDraw?.id&&signature(ctx.state())===signature(snapshot)&&signature(latest.data)===signature(snapshot);}
   catch{return false;}
  }};
}
const api={signature,cancelSnapshot,detailedRoomDifference,renderConflictDetails,planAttendanceResolution,rosterDifference,prestartRosterMatches,courtForecastSignature,assertWrite,create,createServer};if(typeof module==='object'&&module.exports)module.exports=api;else root.BXHBracketCommit=api;
})(typeof window==='object'?window:globalThis);



