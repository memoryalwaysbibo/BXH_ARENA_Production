'use strict';
// Dedicated synthetic integration regression using existing authorized
// business paths unchanged. No official accounts, data, Rules or writes.
if(process.env.GCLOUD_PROJECT!=='demo-bxh-four-court-buckets'||process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8188')throw Error('Dedicated local demo emulator required');
const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const app=initializeApp({projectId:process.env.GCLOUD_PROJECT}),db=getFirestore(app);
const {createCheckinHandler}=require('../../qr-checkin/backend/firebase-callable.cjs');
const {createScoringHandler}=require('../../referee-seats/functions/scoring-service.cjs');
const {createBucketScoringHandler}=require('../../referee-seats/functions/bucket-scoring-service.cjs');
const {createBucketPublicProjection}=require('../../referee-seats/functions/bucket-public-projection.cjs');
const {fixture,request}=require('../../tests/four-court-buckets/trusted-fixture.cjs');
const B=require('../../referee-seats/functions/bucket-state.cjs');
const {inspectAttendance}=require('./attendance-readback.cjs');
const {inspectReview}=require('./confirmation-observation.cjs');
const legacy=process.env.BXH_AB_SCORE_MODEL==='legacy';
const stats=Object.fromEntries(['A','B'].map(k=>[k,{accepted:0,attempts:0,ms:[],rootWrites:0,rootBytes:0,otherWrites:0,otherBytes:0}]));
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
function observed(lane){
 return {projectId:db.projectId,doc:p=>db.doc(p),runTransaction:(fn,...options)=>db.runTransaction(tx=>{
  const m=stats[lane];m.attempts++;
  const wrapper=new Proxy(tx,{get(target,key){
   if(['set','update','create'].includes(key))return (ref,data,...args)=>{
    const root=/^(tournaments|publicTournaments)\/[^/]+$/.test(ref.path);
    if(root){m.rootWrites++;m.rootBytes+=bytes(data);}else{m.otherWrites++;m.otherBytes+=bytes(data);}
    return target[key](ref,data,...args);
   };
   const value=target[key];return typeof value==='function'?value.bind(target):value;
  }});
  return fn(wrapper);
 },...options)};
}
async function timed(lane,fn){
 const t=performance.now(),r=await fn();assert.equal(r.ok,true);
 stats[lane].accepted++;stats[lane].ms.push(performance.now()-t);return r;
}
async function run(){
 const codeA=legacy?'BXH-DEMOA2':'BXH-DEMOA1',codeB=legacy?'BXH-DEMOB2':'BXH-DEMOB1',a=db.doc('tournaments/'+codeA),ap=db.doc('publicTournaments/'+codeA),b=db.doc('tournaments/'+codeB),bp=db.doc('publicTournaments/'+codeB);
 const players=Array.from({length:8},(_,i)=>({id:'p'+i,name:'Synthetic '+i,source:'onsite',checkedIn:false}));
 const state={id:'synthetic-a',meta:{checkinRequired:true,name:'Synthetic A'},players,matches:[],registrationRosterRevision:0};
 const f=fixture(codeB,4,false),batch=db.batch();
 const {scoreStorage,...legacyRoom}=f.room;
 batch.set(a,{tournamentPhase:'waiting',data:JSON.stringify(state)});
 batch.set(ap,{tournamentPhase:'waiting',bracketView:JSON.stringify({meta:{},players:players.map(({id,name,checkedIn})=>({id,name,checkedIn})),registrationRosterRevision:0})});
 batch.set(db.doc('users/synthetic-manager'),{active:true,role:'admin',accountStatus:'normal'});
 batch.set(db.doc('systemConfig/qrCheckin'),{enabled:true,writerGuardsVerified:true,roomCodes:[codeA]});
 batch.set(db.doc('systemConfig/fourCourtScoreBuckets'),{enabled:true,automaticPublicProjectionEnabled:false});
 batch.set(db.doc('systemConfig/refereeSeatsV1'),{enabled:true,perCourtScoringVerified:true});
 batch.set(b,legacy?legacyRoom:f.room);batch.set(bp,{bracketView:JSON.stringify(f.state),visibility:'public',updatedAt:1});
 if(!legacy)for(const row of B.encode(f.state,f.room.scoreStorage))batch.set(b.collection('matchBuckets').doc(row.bucketId),row);
 for(let i=1;i<=4;i++)batch.set(db.doc('users/ref'+i),f.user);
 await batch.commit();
 const [aBefore,apBefore,bBefore,bpBefore]=await db.getAll(a,ap,b,bp);
 const review=()=>db.runTransaction(async tx=>{
  const [x,y]=await tx.getAll(a,ap),receipts=await tx.get(a.collection('checkinReceipts'));
  return {source:{room:codeA,roomId:state.id,privateDoc:x.data(),publicDoc:y.data()},receipts:receipts.docs.map(d=>({documentId:d.id,data:d.data()}))};
 },{readOnly:true});
 const beforeReview=await review();
 const checkin=createCheckinHandler(observed('A'),()=> 'synthetic-local-lab-secret');
 const scoring=legacy?createScoringHandler(observed('B')):createBucketScoringHandler(observed('B'));
 // Registration and scoring in different rooms, each operation strictly
 // follows its existing trusted domain handler and normal fixture role.
 const aTask=async()=>{
  for(let offset=0;offset<8;offset+=4)await Promise.all(players.slice(offset,offset+4).map((p,i)=>timed('A',()=>checkin({auth:{uid:'synthetic-manager'},data:{code:codeA,action:'manual',playerId:p.id,operationId:'synthetic-checkin-'+(offset+i)}}))));
 };
 const bTask=async()=>Promise.all(f.state.matches.map(async m=>{
  let current=structuredClone(f.state);
  for(let i=0;i<2;i++){
   const data=request(current,f.room,m.id,i?'undo':'score','synthetic-score-'+m.id+'-'+i,i?{}:{side:'A',finish:'spin'});
   const res=await timed('B',()=>scoring({auth:{uid:'ref'+m.station},data}));
   current=legacy?res.state:B.materialize(f.state,f.room.scoreStorage,res.buckets,B.route(m.station,f.room.scoreStorage.courtCount));
  }
 }));
 await Promise.all([aTask(),bTask()]);
 const [aa,apa,bb,bpa]=await db.getAll(a,ap,b,bp);
 assert(!aa.updateTime.isEqual(aBefore.updateTime));assert(!apa.updateTime.isEqual(apBefore.updateTime));
 assert.equal(bb.updateTime.isEqual(bBefore.updateTime),!legacy);assert.equal(bpa.updateTime.isEqual(bpBefore.updateTime),!legacy);
 const next=JSON.parse(aa.data().data),mirror=JSON.parse(apa.data().bracketView);
 assert(next.players.every(p=>p.checkedIn===true));assert(mirror.players.every(p=>p.checkedIn===true));
 assert.equal(mirror.registrationRosterRevision,next.registrationRosterRevision);
 const received=await a.collection('checkinReceipts').get();
 assert.equal(received.size,8);
 const attendance=inspectAttendance({room:codeA,players:next.players,receipts:received.docs.map(d=>({documentId:d.id,data:d.data()}))});
 assert.equal(attendance.status,'matched');
 assert.equal((await a.collection('checkinAudit').get()).size,8);
 const buckets=legacy?[]:(await b.collection('matchBuckets').get()).docs.map(s=>s.data());
 const final=legacy?JSON.parse(bb.data().data):B.materialize(f.state,f.room.scoreStorage,buckets);
 assert(final.matches.every(m=>m.scoreA===0&&m.refereeSeatScoreRevision===2));
 assert.equal((await b.collection(legacy?'refereeScoreOperations':'bucketScoreOperations').get()).size,8);
 assert.equal((await b.collection(legacy?'refereeScoreAudit':'bucketScoreAudit').get()).size,8);
 if(!legacy)assert((await createBucketPublicProjection(db)(codeB)).ok);
 const projected=JSON.parse((await bp.get()).data().bracketView);assert(projected.matches.every(m=>m.scoreA===0));
 const afterReview=await review(),observedReview=inspectReview(beforeReview,afterReview);
 assert.equal(observedReview.classification,'content-changed');assert.equal(observedReview.changes.attendance,8);
 assert.equal(observedReview.eligibleAfter,8);
 // Separate normal revoke after main workload, so its cost is not mixed
 // into the concurrent operation metrics.
 const [during,revoke]=await Promise.all([review(),createCheckinHandler(db,()=> 'synthetic-local-lab-secret')({auth:{uid:'synthetic-manager'},data:{code:codeA,action:'revoke',playerId:players[0].id,operationId:'synthetic-revoke-01'}})]);
 assert.equal(revoke.ok,true);
 const concurrentReview=inspectReview(afterReview,during);
 assert(['unchanged','content-changed'].includes(concurrentReview.classification));
 assert([7,8].includes(concurrentReview.eligibleAfter));
 assert.equal(concurrentReview.receiptCoverage[1],'matched');
 const revokeReview=inspectReview(afterReview,await review());
 assert.equal(revokeReview.classification,'content-changed');assert.equal(revokeReview.changes.attendance,1);assert.equal(revokeReview.eligibleAfter,7);
 const summarize=x=>({accepted:x.accepted,attempts:x.attempts,extraAttempts:x.attempts-x.accepted,p95Ms:Number(x.ms.sort((a,b)=>a-b)[Math.ceil(x.ms.length*.95)-1].toFixed(2)),rootWrites:x.rootWrites,rootBytes:x.rootBytes,otherWrites:x.otherWrites,otherBytes:x.otherBytes});
 return {scoreModel:legacy?'legacy':'bucket',scope:'actual existing trusted handlers with synthetic fixtures in local emulator; not production authorization or latency',A:summarize(stats.A),B:summarize(stats.B),aPrivatePublicUpdated:true,aReceiptsAndAudits:8,attendance,observedReview,concurrentReview,revokeReview,bPrivatePublicUnchangedDuringScore:!legacy,bReceiptsAndAudits:8,bPublicCatchup:true,
  rosterRevision:{private:next.registrationRosterRevision,public:mirror.registrationRosterRevision},qrRevision:{private:aa.data().qrCheckinRevision,public:apa.data().qrCheckinRevision}};
}
run().then(x=>console.log('AB_RESULT '+JSON.stringify(x))).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>deleteApp(app));
