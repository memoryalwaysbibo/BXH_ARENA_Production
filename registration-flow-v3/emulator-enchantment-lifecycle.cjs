'use strict';
// Local-only integration against the explicitly pinned existing enchantment source.
// Uses actual cloud pushUpdate with emulator admin transport, not client Rules/Auth or browser.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs'),vm=require('node:vm');
const {randomBytes}=require('node:crypto');
const {createRoomHandler}=require('./create-room.cjs');
const {createApi}=require('./api.cjs');
const {createSummarySync}=require('./summary-sync.cjs');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8198');
assert.equal(process.env.GCLOUD_PROJECT,'demo-bxh-registration-v3');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const db=getFirestore(initializeApp({projectId:process.env.GCLOUD_PROJECT}));
const source=process.env.BXH_ENCHANTMENT_SOURCE_DIR;
const qr=process.env.BXH_QR_SOURCE_DIR;
assert(source&&qr,'Pinned local source directories required');
const {createEnchantmentService}=require(path.resolve(source,'enchantment-service.js'));
const rules=require(path.resolve(source,'enchantment-score-core.js'));
const {createCheckinHandler}=require(path.resolve(qr,'firebase-callable.cjs'));
function drawUsingExistingGenerator(state){
 const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
 const part=(a,b)=>{const i=core.indexOf(a),j=core.indexOf(b,i+a.length);assert(i>=0&&j>i);return core.slice(i,j);};
 const ctx={state,window:{},shuffle:players=>players.slice(),showToast:message=>{throw Error(message);},syncMatchStatuses(){},uid:(()=>{let n=0;return ()=> 'match'+(++n);})()};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../modules/main-app/match-utils.js'),'utf8'),ctx);
 Object.assign(ctx,ctx.window.BXHMatchUtils);
 const source=[
  part('function singleElimScheduleTier(', 'function singleElimBronzeGatePhase('),
  part('function getMatch(id){','function resetBracketBeforeStart('),
  part('function tournamentEligiblePlayers(', 'function isPlayerInBracket('),
  part('function generateSingleElim(){','function generateDoubleElim(){')
 ].join('\n');
 vm.runInNewContext(source,ctx);
 assert.equal(ctx.generateSingleElim(),true);
 assert.equal(state.bracketSize,4);assert.equal(state.matches.length,3);
 return structuredClone(state.matches);
}
function cloudWriter(admin,client=null){
 const cloud=fs.readFileSync(path.join(__dirname,'../modules/cloud/cloud-runtime.js'),'utf8');
 const slice=(a,b)=>{const i=cloud.indexOf(a),j=cloud.indexOf(b,i+a.length);assert(i>=0&&j>i);return cloud.slice(i,j);};
 const plain=x=>JSON.parse(JSON.stringify(x));
 const transport=client?{
  doc:(_db,...parts)=>client.doc(parts.join('/')),
  runTransaction:(_db,fn)=>client.runTransaction(async tx=>await fn({get:async ref=>{const s=await tx.get(ref);return {exists:()=>s.exists,data:()=>s.data()};},
    set:(ref,patch,options)=>tx.set(ref,plain(patch),options),update:(ref,patch)=>tx.update(ref,plain(patch))}))
 }:{doc:(_db,...parts)=>db.doc(parts.join('/')),
   runTransaction:(_db,fn)=>db.runTransaction(async tx=>await fn({get:async ref=>{const s=await tx.get(ref);return {exists:()=>s.exists,data:()=>s.data()};},
    set:(ref,patch,options)=>tx.set(ref,plain(patch),options),update:(ref,patch)=>tx.update(ref,plain(patch))}))};
 const ctx={window:{BXHBracketCommit:require('../modules/main-app/bracket-commit.js'),BXHQrCheckinFence:require('../modules/main-app/qr-checkin-fence.js')},
  console,dbHandle:db,cloudEnabled:true,authHandle:{currentUser:{uid:admin}},userProfile:{role:'super_admin',active:true},USERS_COLLECTION:'users',
  currentUserUidForWrites:()=>admin,currentUserDisplayNameForWrites:()=> 'Synthetic admin',isPartnerOrganizerMode:()=>false,isEventStaffMode:()=>false,
  buildPublicEventInfo:s=>s.eventInfo||{},fx:transport};
 vm.runInNewContext(slice('  function computeTournamentPhase(', '  function currentUserUidForWrites('),ctx);
 const a=cloud.indexOf('    async pushUpdate('),b=cloud.indexOf('\n    },',a);
 vm.runInNewContext('api={'+cloud.slice(a,b+6)+'}',ctx);
 return {api:ctx.api,context:ctx,bracket:ctx.window.BXHBracketCommit};
}
let testEnv;
async function main(){
 const suffix=randomBytes(5).toString('hex'),admin='admin-'+suffix,players=['a','b','c','d'].map(x=>x+'-'+suffix);
 const now=Date.now(),eventDate=new Date(now+86400000).toISOString().slice(0,10);
 const b=db.batch();
 b.set(db.doc('users/'+admin),{active:true,role:'super_admin'});
 b.set(db.doc('systemConfig/qrCheckin'),{enabled:true,writerGuardsVerified:true,scope:'all-eligible',generalAvailabilityVerified:true,staffManualCheckinEnabled:true});
 for(const uid of players)b.set(db.doc('users/'+uid),{active:true,role:'player',realName:uid,phone:'000',profileCompleted:true});
 await b.commit();
 const created=await createRoomHandler({db})({auth:{uid:admin},app:{},data:{name:'Synthetic V3 enchantment',location:'Emulator',capacity:4,stations:1,eventDate,startAt:'23:59',registrationOpenAt:now-1000,registrationCloseAt:now+3600000,cancellationDeadline:now+3600000,operationId:'create-'+suffix,playMode:'enchantment',checkinRequired:true}});
 const code=created.code,room=db.doc('tournaments/'+code),pub=db.doc('publicTournaments/'+code);
 const api=createApi({db}),reg=(uid,action,extra={})=>api({auth:{uid},app:{},data:{code,action,...extra}});
 await reg(admin,'publishRoom');
 for(const uid of players){const h=await reg(uid,'join',{operationId:'join-'+uid});assert.equal(h.status,'pending_review');await reg(admin,'approve',{registrationId:uid,expectedAttemptId:h.attemptId,operationId:'approve-'+uid});}
 await createSummarySync({db})(code);
 const checkin=createCheckinHandler(db,()=> 'synthetic-local-test-only');
 let s=JSON.parse((await room.get()).data().data);
 assert.equal(s.meta.enchantmentPilot,true);assert.equal(s.players.length,4);
 for(const p of s.players){
  assert.equal(p.checkedIn,false);
  await checkin({auth:{uid:admin},data:{code,playerId:p.id,action:'manual',operationId:'checkin-'+p.registrationUid}});
 }
 s=JSON.parse((await room.get()).data().data);
 let view=JSON.parse((await pub.get()).data().bracketView);
 assert(s.players.every(p=>p.checkedIn));assert(view.players.every(p=>p.checkedIn));
 if(process.env.BXH_RULES_SOURCE){
  const {initializeTestEnvironment}=require('@firebase/rules-unit-testing');
  testEnv=await initializeTestEnvironment({projectId:process.env.GCLOUD_PROJECT,firestore:{host:'127.0.0.1',port:8198,rules:fs.readFileSync(process.env.BXH_RULES_SOURCE,'utf8')}});
 }
 const writer=cloudWriter(admin,testEnv?.authenticatedContext(admin).firestore()),baseSignature=writer.bracket.signature(s);
 // Pairing generator comes from production core; deterministic shuffle and
 // UI status callbacks are isolated. Commit and start use real pushUpdate.
 const matches=drawUsingExistingGenerator(s);
 const expectedChampion=matches[0].a.playerId,expectedRunnerUp=matches[1].a.playerId;
 assert.equal(new Set(matches.slice(0,2).flatMap(m=>[m.a.playerId,m.b.playerId])).size,4);
 s.bracketDraw={id:'draw-'+suffix};
 const draw=await writer.api.pushUpdate(code,s,{bracketCommit:{baseSignature}});
 assert.equal(draw?.committed,true,writer.context.window.__BXH_LAST_CLOUD_ERROR_CODE);
 assert.equal((await reg(admin,'syncSummary')).changed,false);
 await assert.rejects(reg(players[0],'syncSummary'),/permission-denied/);
 s=JSON.parse((await room.get()).data().data);
 const startSignature=writer.bracket.signature(s);
 s.startedAt=now;s.courtAssignments={court1:{currentMatchId:matches[0].id,nextMatchId:matches[1].id,status:'in_progress'}};
 s.meta.registrationStatus='started';
 const stale=structuredClone(s);stale.registrationRosterRevision=0;
 assert.equal(await writer.api.pushUpdate(code,stale,{bracketStartSignature:startSignature}),false);
 assert.equal(await writer.api.pushUpdate(code,s,{bracketStartSignature:startSignature}),true,writer.context.window.__BXH_LAST_CLOUD_ERROR_CODE);
 for(const ref of [room,pub]){const d=(await ref.get()).data();assert.equal(d.tournamentPhase,'live');assert.equal(d.registrationFlowVersion,3);assert.equal(d.waitlistCapacity,0);assert.equal(d.confirmedCount,4);}
 const service=createEnchantmentService(db),play=(uid,matchId,action,extra={})=>service({auth:{uid},data:{code,matchId,action,...extra}});
 const scores=[];
 for(const m of matches){
  const current=JSON.parse((await room.get()).data().data),actual=current.matches.find(x=>x.id===m.id);
  assert(actual.a&&actual.b);
  const [a,b]=[actual.a,actual.b].map(side=>current.players.find(p=>p.id===side.playerId).registrationUid);
  let r=await play(admin,m.id,'start');
  for(let n=0;n<10&&r.state.phase!=='awaiting-result';n++){
   const round=r.state.round;
   r=await play(a,m.id,'draw',{round,version:r.version});assert.equal(r.state.cards.B,null);
   r=await play(b,m.id,'draw',{round,version:r.version});assert.equal(r.state.phase,'ready-to-score');
   // Select a neutral synthetic outcome; server computes actual score from dealt cards.
   const type=Object.keys(rules.BASE).find(x=>rules.CARDS[r.state.cards.A].type!==x&&rules.CARDS[r.state.cards.B].type!==x);
   r=await play(admin,m.id,'score',{round,version:r.version,winner:'A',type});
  }
  assert.equal(r.state.phase,'awaiting-result');assert(r.state.scores.A>=5);
  r=await play(admin,m.id,'confirm',{version:r.version});assert.equal(r.state.phase,'completed');
  scores.push({matchId:m.id,scoreA:r.state.scores.A,scoreB:r.state.scores.B});
 }
 s=JSON.parse((await room.get()).data().data);view=JSON.parse((await pub.get()).data().bracketView);
 assert(s.matches.every(m=>m.completed));assert(view.matches.every(m=>m.completed));
 assert.equal(s.championId,view.championId);assert.equal(s.runnerUpId,view.runnerUpId);
 assert.equal(s.championId,expectedChampion);assert.equal(s.runnerUpId,expectedRunnerUp);
 assert.equal((await room.collection('enchantmentMatches').get()).size,3);
 console.log(JSON.stringify({ok:true,players:4,matches:scores,registration:'V3 actual handlers',checkin:'existing QR manual handler',draw:'existing pairing generator with deterministic shuffle and UI callbacks omitted',start:testEnv?'actual pushUpdate with authenticated emulator client and reviewed Rules':'actual pushUpdate transaction with emulator admin transport; UI callbacks omitted',scoreAndAdvancement:'pinned enchantment service',scope:'Firestore emulator; no production, real Auth/App Check, browser, or automatic archive settlement'},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(testEnv)await testEnv.cleanup();await db.terminate();});
