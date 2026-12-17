'use strict';
// Dedicated synthetic regression lab. Runs the existing normal V2
// draw/start handler unchanged and observes the actual transaction readback.
// This is not a production entry point or a Security Rules test.
if(process.env.GCLOUD_PROJECT!=='demo-bxh-ab-start-readback'||process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8274')throw Error('Dedicated local demo emulator required');
const assert=require('node:assert/strict');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {createDrawHandler,createStartHandler}=require('../../registration-flow-v2/backend/lifecycle.cjs');
const {inspectStart}=require('./start-observation.cjs');
const {publicProjection}=require('../../referee-seats/functions/scoring-core.cjs');
const app=initializeApp({projectId:process.env.GCLOUD_PROJECT}),db=getFirestore(app);
async function run(){
 // Fixture uses the ordinary existing V2 admin workflow, no custom auth
 // decisions, no official IDs, no modified production service.
 const code='BXH-DEMOAB',roomId='synthetic-room',actor='synthetic-admin';
 const tr=db.doc('tournaments/'+code),pr=db.doc('publicTournaments/'+code);
 const state={id:roomId,cloudCode:code,meta:{name:'Synthetic',formatType:'single',battleMode:'individual',stations:1,registrationEnabled:true,checkinRequired:true},players:Array.from({length:30},(_,i)=>({id:'p'+i,name:'Synthetic '+i,checkedIn:true,source:'online',registrationId:'r'+i})),matches:[],registrationRosterRevision:1,qrCheckinManaged:true,qrCheckinRevision:1,archiveStatus:'ongoing'};
 const common={eventAuthority:'official',registrationEnabled:true,registrationQueueVersion:2,tournamentPhase:'waiting',confirmedCount:30,qrCheckinManaged:true,qrCheckinRevision:1};
 const mirror=publicProjection(state,{meta:{...state.meta},players:state.players.map(({id,name,checkedIn})=>({id,name,checkedIn})),registrationRosterRevision:1});
 const batch=db.batch();batch.set(tr,{...common,data:JSON.stringify(state)});batch.set(pr,{...common,bracketView:JSON.stringify(mirror)});batch.set(db.doc('users/'+actor),{active:true,role:'admin',accountStatus:'normal'});
 for(const p of state.players)batch.set(tr.collection('registrations').doc(p.registrationId),{status:'confirmed',displayName:p.name});
 await batch.commit();
 const measurements={};
 function observed(kind){
  const stats=measurements[kind]={attempts:0,documentReads:0,queryReads:0};
  return {doc:path=>db.doc(path),collection:path=>db.collection(path),runTransaction:(fn,...options)=>db.runTransaction(tx=>{
   stats.attempts++;
   const wrapper=new Proxy(tx,{get(target,key){
    if(key==='getAll')return async(...refs)=>{const docs=await target.getAll(...refs);stats.documentReads+=docs.length;return docs;};
    if(key==='get')return async ref=>{const value=await target.get(ref);if(typeof value.size==='number'){stats.queryReads++;stats.documentReads+=value.size;}else stats.documentReads++;return value;};
    const value=target[key];return typeof value==='function'?value.bind(target):value;
   }});
   return fn(wrapper);
  },...options)};
 }
 const options={db:observed('draw'),enabled:async c=>c===code,clock:()=>1000};
 const draw=await createDrawHandler(options)({auth:{uid:actor},data:{code,roomId,rosterRevision:1,baseDrawId:null,operationId:'synthetic-draw-0001'}});
 assert.equal(draw.ok,true);
 const read=async()=>{const [a,b]=await db.getAll(tr,pr);return {room:code,roomId,epoch:'synthetic-observer',privateDoc:a.data(),publicDoc:b.data()};};
 const before=await read();
 const receipt=await createStartHandler({...options,db:observed('start'),clock:()=>2000})({auth:{uid:actor},data:{code,roomId,rosterRevision:1,drawId:draw.drawId,operationId:'synthetic-start-0001'}});
 assert.equal(receipt.ok,true);
 const after=await read();
 const observation=inspectStart({before,after,receipt,route:'v2'});
 assert.equal(observation.classification,'consistent-with-qr-fence');assert.equal(observation.versionBinding,'unavailable');
 assert.equal(after.privateDoc.tournamentPhase,'live');assert.equal(after.publicDoc.tournamentPhase,'live');
 assert.equal(after.privateDoc.qrCheckinRevision,before.privateDoc.qrCheckinRevision+1);
 console.log(JSON.stringify({participants:30,scope:'local synthetic source integration; not production rules or authorization validation',drawSucceeded:draw.ok,startSucceeded:receipt.ok,receiptFields:Object.keys(receipt).sort(),beforeQrRevision:before.privateDoc.qrCheckinRevision,afterQrRevision:after.privateDoc.qrCheckinRevision,observation,measurements},null,2));
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>deleteApp(app));
