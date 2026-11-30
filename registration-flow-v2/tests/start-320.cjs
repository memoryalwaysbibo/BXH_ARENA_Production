'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {db,FieldValue,handlers,service,seed}=require('./harness.cjs');
const bracket=require('../../modules/main-app/bracket-commit.js');
const {createQueuedPromotion}=require('../backend/management.cjs');
const {createPromotionHandler}=require('../../registration-promotion/functions/service.cjs');
const {createCheckinHandler}=require('../../qr-checkin/backend/firebase-callable.cjs');
const {createStartHandler,createDrawHandler}=require('../backend/lifecycle.cjs');

const root=path.resolve(__dirname,'../..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const core=read('modules/main-app/core.js'), cloud=read('modules/cloud/cloud-runtime.js');
const clone=value=>JSON.parse(JSON.stringify(value));
function block(source,start,end){
 const from=source.indexOf(start),to=source.indexOf(end,from+start.length);
 assert(from>=0&&to>from,start);
 return source.slice(from,to);
}
async function finishWithTrustedScoring({code,tr,pr,admin,courts,size,started}){
 // The registration/start harness has already asserted the isolated demo project
 // and emulator host; these accounts and room are synthetic fixture-only data.
 const C=require('../../referee-seats/functions/core.cjs');
 const {createScoringHandler}=require('../../referee-seats/functions/scoring-service.cjs');
 const uids=Array.from({length:courts},(_,i)=>code+'-ref-'+(i+1));
 const model={version:1,revision:1,requests:{},courts:Object.fromEntries(uids.map((uid,i)=>[String(i+1),{revision:1,main:{uid,name:'Fixture Ref '+(i+1)},backup1:null,backup2:null}]))};
 const batch=db.batch();
 batch.set(db.doc('systemConfig/refereeSeatsV1'),{enabled:true,perCourtScoringVerified:true});
 uids.forEach(uid=>batch.set(db.doc('users/'+uid),{active:true,role:'staff',realName:uid}));
 batch.update(tr,{createdBy:admin,assignedStaffUids:uids,refereeSeatsV1:model,...C.project(model,admin,courts)});
 await batch.commit();
 const scoring=createScoringHandler(db);let current=started,commands=0,played=0,replays=0;
 const roster=JSON.stringify(started.players),pointsBefore=(await db.collection('ladderTransactions').get()).size;
 assert.equal(pointsBefore,0,'full-flow fixture must not have existing point transactions');
 async function command(matchId,action,extra={}){
  const m=current.matches.find(m=>m.id===matchId),station=m.station;
  const req={auth:{uid:uids[station-1]},data:{code,action,operationId:'p0-full-score-op-'+(++commands),station,matchId,expectedCourtRevision:1,expectedScoreRevision:m.refereeSeatScoreRevision||0,expectedDispatchRevision:m.dispatchRevision||0,playerAId:m.a.playerId,playerBId:m.b.playerId,...extra}};
  const result=await scoring(req);assert(result.ok);current=result.state;
  if(commands===1){const replay=await scoring(req);assert.equal(replay.scoreRevision,result.scoreRevision);current=replay.state;replays++;}
 }
 while(!current.championId){
  assert(played<size+1,'full-flow dispatch stalled');
  const assigned=Object.values(current.courtAssignments).map(c=>current.matches.find(m=>m.id===c.currentMatchId)).filter(m=>m&&!m.completed&&m.status==='in_progress');
  assert(assigned.length,'no playable court before champion');assert.equal(new Set(assigned.map(m=>m.id)).size,assigned.length);
  const m=assigned[(played*7+3)%assigned.length];
  await command(m.id,'score',{side:'A',finish:'extreme'});await command(m.id,'score',{side:'A',finish:'spin'});await command(m.id,'confirm');played++;
 }
 const [room,mirror,audit,receipts,points]=await Promise.all([tr.get(),pr.get(),tr.collection('refereeScoreAudit').get(),tr.collection('refereeScoreOperations').get(),db.collection('ladderTransactions').get()]);
 const saved=JSON.parse(room.data().data),published=JSON.parse(mirror.data().bracketView);
 assert.equal(played,size);assert.equal(commands,3*size);assert.equal(replays,1);
 assert.equal(audit.size,commands);assert.equal(receipts.size,commands);assert.equal(points.size,pointsBefore);
 assert.equal(JSON.stringify(saved.players),roster);assert.equal(saved.matches.filter(m=>!m.isBye&&!m.completed).length,0);
 assert.equal(saved.startedAt,started.startedAt);assert.equal(saved.bracketDraw.id,started.bracketDraw.id);
 assert.equal(saved.registrationRosterRevision,started.registrationRosterRevision);assert.equal(saved.qrCheckinRevision,started.qrCheckinRevision);
 assert.equal(room.data().qrCheckinRevision,mirror.data().qrCheckinRevision);
 for(const key of ['championId','runnerUpId','thirdId','fourthId']){assert(saved[key]);assert.equal(published[key],saved[key]);}
 assert.equal(new Set([saved.championId,saved.runnerUpId,saved.thirdId,saved.fourthId]).size,4);
 assert.equal(saved.ladderPointsAwarded,undefined);
 const matches=st=>st.matches.map(m=>[m.id,m.winnerId??null,m.loserId??null,m.scoreA??null,m.scoreB??null,!!m.completed]);
 assert.deepEqual(matches(saved),matches(published));
 return {played,commands,replays,auditReceipts:audit.size,pointsWrites:0};
}
const round=Math.round;
const elapsed=since=>round(performance.now()-since);

async function run(){
 const size=Number(process.env.BXH_START_SIZE||320);
 assert([155,160,192,320].includes(size),'unsupported isolated start size');
 const bracketSize=2**Math.ceil(Math.log2(size));
 const courts=size===320?12:6;
 const full=process.env.BXH_START_FULL==='1';
 const {code,ids}=await seed(size+1,size,8);
 const entrants=ids.slice(0,size), admin=ids[size], promoted=entrants.at(-1);
 const tr=db.doc('tournaments/'+code), pr=db.doc('publicTournaments/'+code);
 const reg=id=>tr.collection('registrations').doc(id);
 const now=Date.now(), players=entrants.slice(0,size-1).map((id,index)=>({
  id:'reg_'+id,name:'Fixture '+index,source:'online',registrationUid:id,registrationId:id,checkedIn:index<size-2
 }));
 const runtime={id:'start-320',cloudCode:code,updatedAt:now,meta:{
  name:'Start fixture',formatType:'single',battleMode:'individual',eventAuthority:'official',stations:courts,registrationEnabled:true,bronzeMatch:full,
  registrationCapacity:size,registrationAutoFillEnabled:false,checkinRequired:true
 },players,waitlistPlayers:[],matches:[],archiveStatus:'ongoing',registrationRosterRevision:0,
 courtAssignments:{court1:{currentMatchId:null,nextMatchId:null,status:'idle',lockedBy:admin,lockedAt:now}}};
 const publicMirror=vm.runInNewContext(block(cloud,'  function buildPublicMirrorFields(state){','\n  function currentUserUidForWrites()')+'\nbuildPublicMirrorFields',{buildPublicEventInfo:()=>({})});
 const common={eventAuthority:'official',confirmedCount:size-1,waitlistCount:1};
 const batch=db.batch();
 batch.update(tr,{...common,data:JSON.stringify(runtime),ownerUid:admin,registrationQueueVersion:2});
 batch.update(pr,{...common,bracketView:JSON.stringify(publicMirror(runtime)),registrationRosterSyncBackendEnabled:true});
 batch.update(db.doc('users/'+admin),{role:'admin'});
 batch.set(db.doc('systemConfig/qrCheckin'),{enabled:true,writerGuardsVerified:true,roomCodes:[code]});
 entrants.forEach((id,index)=>batch.set(reg(id),{uid:id,displayName:'Fixture '+index,status:index<size-1?'confirmed':'waitlist',createdAt:now}));
 await batch.commit();

 const checkIn=createCheckinHandler(db,()=> 'start-320-emulator-only-secret');
 const qr=(uid,data)=>checkIn({auth:{uid},data:{code,...data}});
 assert.equal((await qr(admin,{action:'configure',enabled:true})).enabled,true);

 let clock=now, failOnce=true;
 const worker=service({
  requireRoomOwnership:true,
  clock:()=>clock,
  beforeExecute:async job=>{if(job.payload.action==='configure'&&failOnce){failOnce=false;throw Error('fixture-transient-error');}},
  handlers:{...handlers,promotion:createQueuedPromotion({
   roster:handlers.roster,promote:store=>createPromotionHandler(store,{timestamp:()=>FieldValue.serverTimestamp(),allowUnseatedOfficial:true})
  })}
 });
 const configure={code,route:'roster',operationId:'start320-retry-config',payload:{code,action:'configure',intent:'admin',enabled:true,operationId:'start320-retry-config'}};
 const promotion={code,route:'promotion',operationId:'start320-late-promotion',payload:{code,action:'promote',intent:'admin',registrationId:promoted,expandBy:0,operationId:'start320-late-promotion'}};

 const timings=[],notices=[];
 let startWrites=0, drawn=0, modal, eventResolve, startRequest, firstDrawRequest;
 const options={db,enabled:async requested=>requested===code};
 const start=createStartHandler(options), draw=createDrawHandler(options);
 const drawData=snapshot=>({code,roomId:snapshot.id,baseDrawId:snapshot.bracketDraw?.id??null,
  rosterRevision:snapshot.registrationRosterRevision,operationId:'draw-320-operation-'+(drawn+1)});
 const startData=snapshot=>({code,roomId:snapshot.id,drawId:snapshot.bracketDraw.id,
  rosterRevision:snapshot.registrationRosterRevision,operationId:'start-320-operation'});
 const observed=()=>new Promise(resolve=>{eventResolve=resolve;});
 const emit=value=>eventResolve?.(value);
 const measure=async(label,fn)=>{
  const at=performance.now();
  try{return await fn();}finally{timings.push({label,ms:elapsed(at)});}
 };
 const rosterReadCount=()=>timings.filter(x=>x.label==='roster-readback').length;
 const readBracket=()=>measure('bracket-read',async()=>{
  const [a,b]=await db.getAll(tr,pr);
  return {ok:true,data:JSON.parse(a.data().data),publicData:JSON.parse(b.data().bracketView)};
 });
 const verifier=bracket.create({key:code,state:()=>c.state,cloud:()=>true,current:()=>true,read:readBracket});
 const controller={verify:verifier.verify,begin:async()=>{
  const request={auth:{uid:admin},data:drawData(c.state)};
  const replayed=await Promise.all([draw(request),draw(request)]);
  assert.equal(replayed.filter(result=>result.replayed===true).length,1);
  assert.equal(replayed[0].drawId,replayed[1].drawId);
  if(!drawn)firstDrawRequest=request;
  const latest=await readBracket();
  assert.equal(bracket.signature(latest.data),bracket.signature(latest.publicData));
  assert.equal(latest.publicData.bracketDraw,undefined);
  assert.equal(latest.data.courtAssignments.court1.lockedBy,admin);
  assert.equal(latest.publicData.courtAssignments.court1.lockedBy,undefined);
  assert.equal(latest.data.bracketDraw.id,replayed[0].drawId);
  c.state=latest.data;drawn++;
 }};
 const c=vm.createContext({
  state:clone(runtime),window:{BXHBracketCommit:bracket,cloudSync:{
   getPublicTournamentFull:()=>measure('roster-room-read',async()=> (await pr.get()).data()),
   listRegistrationsForAdmin:()=>measure('roster-registrations-read',async()=> (await tr.collection('registrations').get()).docs.map(d=>({...d.data(),registrationId:d.id}))),
   joinRoom:()=>measure('roster-readback',async()=>({ok:true,data:JSON.parse((await tr.get()).data().data)}))
  }},
  activeTab:'people',console,adminRegistrationsCache:null,publicTournamentsCache:null,myRegistrationsCache:null,peopleRosterBusy:false,
  BATTLE_MODE_LABELS:{individual:'個人戰'},FORMAT_LABELS:{single:'單淘汰'},PLAY_MODE_LABELS:{},Date,
  cloneStateForSave:clone,captureRegistrationRosterContext:()=>({code,roomId:runtime.id}),requireRegistrationRosterContext(){},
  registrationRosterContextIsCurrent:()=>true,peopleOnsiteWaitlistManaged:()=>false,isCommunityQuickRegistration:()=>false,
  isCommunityRoomOwner:()=>false,
  computeRegistrationStatus:()=> 'open',touchCommunityActivity(){},cloudAvailable:()=>true,
  enqueueCloudStateWrite:()=>{throw Error('unexpected-browser-write');},
  applyRemoteState:snapshot=>{c.state=snapshot;},
  scheduledTournamentStartMs:()=>null,offerAdminOperationalOverride:()=>false,mapRegistrationError:e=>e.message,
  noteAdminOperationalFailure(){},resetAdminRegistrationsCache(){},render(){},saveRecord:async()=>true,
  openModal(value){modal=value;emit({kind:'modal',title:value.title});},
  showToast(message,error){notices.push({message,error:!!error});emit({kind:'toast',message,error:!!error});},
  bracketCommitController:()=>controller,
  rebuildCourtAssignments(){},rebuildPropagationSingle(){},syncMatchStatuses(){},
  saveState:async()=>{
   startWrites++;
   const snapshot=clone(c.state);
   try{
    startRequest={auth:{uid:admin},data:startData(snapshot)};
    const results=await measure('start-write-and-concurrent-retry',()=>Promise.all([start(startRequest),start(startRequest)]));
    assert.equal(results.filter(result=>result.replayed===true).length,1);
    assert.equal(results[0].startedAt,results[1].startedAt);
    c.state=(await readBracket()).data;
    return results.every(result=>result.ok);
   }
   catch(e){c.window.__BXH_LAST_CLOUD_ERROR_CODE=e.message;return false;}
  }
 });
 const family=read('family-ui.js'), utilities=read('modules/main-app/match-utils.js');
 vm.runInContext([
  utilities.split('\n').find(line=>line.startsWith('function sameStringSet(')),
  block(family,'function mergeFamilyOnlineRoster(','async function chooseFamilyRegistrationToCancel('),
  block(core,'function currentBracketParticipantIds(','/* ==== render helpers ==== */'),
  block(core,'function tournamentEligiblePlayers(','function isPlayerInBracket('),
  block(core,'async function refreshBackendRegistrationRoster(','async function loadAdminRegistrationRows('),
  block(core,'async function verifyBracketBeforeStart(','function currentRoundLabelForBoard('),
  'function clickStart(){const action="start-tournament";'+block(core,'  if(action==="start-tournament"){','  if(action==="reset-bracket"){')+'}'
 ].join('\n'),c);
 // The production promotion handler owns the last waitlist seat before drawing.
 await worker.enqueue(admin,promotion);
 await measure('promotion-before-draw',()=>worker.drain(code));
 const promotedResult=(await worker.status(admin,code,promotion.operationId)).operation;
 assert.equal(promotedResult.state,'completed',JSON.stringify(promotedResult));
 c.state=(await readBracket()).data;
 const beforeDraw={auth:{uid:admin},data:drawData(c.state)};
 await assert.rejects(createDrawHandler({db})(beforeDraw),/registration-queue-disabled/);
 await assert.rejects(draw({...beforeDraw,data:{...beforeDraw.data,matches:[]}}),/invalid-operation/);
 await assert.rejects(draw({...beforeDraw,auth:{uid:promoted}}),/permission-denied/);
 await measure('initial-draw',()=>controller.begin());
 assert.equal(c.currentBracketParticipantIds().size,size-2);
 assert.equal(c.state.matches.length,bracketSize-1);
 assert.equal((await tr.get()).data().bracketSize,bracketSize);
 assert.equal(c.state.matches.filter(match=>match.isBye).length,bracketSize-size+2);
 assert.equal(new Set(c.state.matches.map(match=>match.id)).size,bracketSize-1);

 const tooLate={...promotion,operationId:'start320-locked-promotion',payload:{...promotion.payload,operationId:'start320-locked-promotion'}};
 await worker.enqueue(admin,configure);
 await worker.enqueue(admin,tooLate);
 await measure('queue-first-attempt',()=>worker.drain(code));
 const [blocked,behind]=await Promise.all([worker.status(admin,code,configure.operationId),worker.status(admin,code,tooLate.operationId)]);
 assert.equal(blocked.operation.state,'queued');
 assert.equal(behind.operation.state,'queued');
 assert.equal((await worker.drain(code)).processed,0);
 const staleStart={auth:{uid:admin},data:startData(c.state)};
 await assert.rejects(start(staleStart),/registration-queue-pending/);
 await assert.rejects(draw({auth:{uid:admin},data:drawData(c.state)}),/registration-queue-pending/);

 let event=observed();
 await measure('first-start-click-to-confirmation',async()=>{c.clickStart();assert.equal((await event).title,'確認開始賽事');});
 const firstConfirm=modal.onConfirm;
 clock+=1001;
 await measure('queue-retry-after-draw',()=>worker.drain(code));
 const refused=(await worker.status(admin,code,tooLate.operationId)).operation;
 assert.equal(refused.reason,'bracket-locked');
 const {token}=await qr(admin,{action:'status'});
 assert.ok(token);
 const late=entrants.slice(-2);
 const receipts=await measure('late-qr-check-in',()=>Promise.all(late.map(uid=>qr(uid,{action:'scan',token}))));
 assert.ok(receipts.every(receipt=>receipt.checkedIn===true&&!receipt.already));
 assert.equal((await qr(late[0],{action:'scan',token})).already,true);
 const audits=(await tr.collection('checkinAudit').where('action','==','scan').get()).docs.map(doc=>doc.data());
 assert.deepEqual(audits.map(audit=>audit.registrationId).sort(),late.slice().sort());
 const [afterQr,publicAfterQr]=await db.getAll(tr,pr);
 assert.equal(afterQr.data().registrationQueueVersion,2);
 assert.equal(afterQr.data().qrCheckinRevision,publicAfterQr.data().qrCheckinRevision);
 assert.equal(JSON.parse(publicAfterQr.data().bracketView).players.filter(player=>player.checkedIn).length,size);
 await assert.rejects(start(staleStart),/registration-roster-stale/);
 event=observed();
 await measure('confirm-with-stale-pairing',async()=>{firstConfirm();assert.match((await event).message,/名單又有異動/);});
 assert.equal(startWrites,0);
 assert.equal(c.eligibleRosterIds().size,size);

 await measure('redraw',()=>controller.begin());
 assert.equal(drawn,2);
 assert.equal(c.currentBracketParticipantIds().size,size);
 assert.equal(c.state.matches.filter(match=>match.isBye).length,bracketSize-size);
 const firstDraw=await createDrawHandler({db})(firstDrawRequest);
 assert.equal(firstDraw.replayed,true);
 assert.notEqual(firstDraw.drawId,c.state.bracketDraw.id);
 await assert.rejects(draw({auth:{uid:admin},data:{...drawData(c.state),baseDrawId:firstDraw.drawId}}),/bracket-version-conflict/);
 const validStart={auth:{uid:admin},data:startData(c.state)};
 await assert.rejects(start({...validStart,auth:{uid:late[0]}}),/permission-denied/);
 await assert.rejects(start({...validStart,data:{...validStart.data,drawId:'another-draw'}}),/bracket-version-conflict/);
 await assert.rejects(createStartHandler({db})(validStart),/registration-queue-disabled/);
 await reg(late[0]).update({status:'waitlist'});
 await assert.rejects(start(validStart),/registration-roster-stale/);
 await reg(late[0]).update({status:'confirmed'});
 await tr.update({eventDate:'2099-01-01',startAt:'14:00'});
 await assert.rejects(start(validStart),/early-start-confirmation-required/);
 await tr.update({eventDate:FieldValue.delete(),startAt:FieldValue.delete()});
 event=observed();
 const beforeStartReads=rosterReadCount();
 await measure('start-click-to-confirmation',async()=>{c.clickStart();assert.equal((await event).title,'確認開始賽事');});
 assert.equal(rosterReadCount()-beforeStartReads,1,'unchanged QR roster should require only one server snapshot');
 event=observed();
 const beforeConfirmReads=rosterReadCount();
 await measure('confirm-to-referee-tab-state',async()=>{modal.onConfirm();assert.match((await event).message,/賽事正式開始/);});
 assert.equal(rosterReadCount()-beforeConfirmReads,1);
 assert.equal(c.activeTab,'referee');assert.equal(startWrites,1);
 const [room,mirror]=await db.getAll(tr,pr);
 assert.equal(room.data().tournamentPhase,'live');
 assert.equal(mirror.data().tournamentPhase,'live');
 assert.equal(room.data().confirmedCount,size);
 const started=JSON.parse(room.data().data),publicStarted=JSON.parse(mirror.data().bracketView);
 assert.equal(started.rosterLocked,true);
 assert.equal(started.startedAt,publicStarted.startedAt);
 assert.equal(room.data().qrCheckinRevision,mirror.data().qrCheckinRevision);
 assert.equal(Object.values(started.courtAssignments).filter(court=>court.status==='in_progress').length,courts);
 assert.deepEqual(Object.values(publicStarted.courtAssignments).map(court=>court.currentMatchId),
  Object.values(started.courtAssignments).map(court=>court.currentMatchId));
 const replay=await createStartHandler({db})(startRequest);
 assert.deepEqual(replay,{ok:true,startedAt:started.startedAt,drawId:started.bracketDraw.id,replayed:true});
 await assert.rejects(start({...startRequest,data:{...startRequest.data,drawId:'modified-draw'}}),/operation-conflict/);
 await assert.rejects(start({...startRequest,data:{...startRequest.data,operationId:'another-start-operation'}}),/bracket-started/);
 assert.equal((await tr.collection('operationLog').get()).size,3);
 await assert.rejects(draw({auth:{uid:admin},data:drawData(started)}),/bracket-started/);
 await assert.rejects(worker.enqueue(admin,{...configure,operationId:'after-start-config',payload:{...configure.payload,operationId:'after-start-config'}}),/tournament-started/);
 assert.equal(notices.filter(x=>x.error).length,1);
 const scoring=full?await measure('trusted-scoring-to-final',()=>finishWithTrustedScoring({code,tr,pr,admin,courts,size,started})):null;
 return {scoring,scope:'Firestore Emulator with V2 ownership and trusted QR, draw and start handlers'+(full?' followed by trusted score transactions through bronze and final in the same room; no settlement':'')+'; UI state simulated, no browser Auth, App Check, production Rules or referee DOM',
  players:size,courtsConfigured:courts,matchedEntrants:c.currentBracketParticipantIds().size,draws:drawn,startWrites,lateQrAudits:audits.length,
  pendingOperationsDuringFirstClick:2,postDrawPromotion:refused.reason,staleStartMessage:notices.find(x=>x.error).message,timings};
}

const watchdog=setTimeout(()=>{console.error('start-320-test-timeout');process.exit(1);},process.env.BXH_START_FULL==='1'?540000:90000);
run().then(result=>{
 console.log(JSON.stringify(result,null,2));
 if(process.env.BXH_START_320_REPORT)fs.writeFileSync(process.env.BXH_START_320_REPORT,JSON.stringify(result,null,2)+'\n');
}).catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{clearTimeout(watchdog);await db.terminate();});
