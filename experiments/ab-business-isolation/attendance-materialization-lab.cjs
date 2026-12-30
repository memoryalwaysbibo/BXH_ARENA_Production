'use strict';
// Local synthetic comparison of two *projection* storage layouts. No
// attendance commands, authorization changes or official database writes.
if(process.env.GCLOUD_PROJECT!=='demo-bxh-ab-attendance'||process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8277')throw Error('Dedicated local demo emulator required');
const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const {attendanceProjection}=require('./attendance-readback.cjs');
const {digest}=require('../../qr-checkin/backend/core.cjs');
const app=initializeApp({projectId:process.env.GCLOUD_PROJECT}),db=getFirestore(app);
const bytes=x=>Buffer.byteLength(JSON.stringify(x)),room='DEMO-ATTENDANCE';
const count=32,players=Array.from({length:count},(_,i)=>({id:'p'+i,name:'Synthetic '+i,checkedIn:false,privateFixture:'synthetic-profile-'.repeat(40)}));
const events=[...players.map(p=>({id:p.id,revision:1,checkedIn:true})),...players.slice(0,8).map(p=>({id:p.id,revision:2,checkedIn:false}))];
const canonical=rows=>rows.slice().sort((a,b)=>a.id.localeCompare(b.id));
const p95=values=>Number(values.slice().sort((a,b)=>a-b)[Math.ceil(.95*values.length)-1].toFixed(2));
async function run(scoped){
 const root=db.collection('syntheticAttendanceLab').doc(scoped?'scoped':'whole'),docs=root.collection('docs');
 const refs=(id)=>[docs.doc(scoped?'private-'+id:'private-root'),docs.doc(scoped?'public-'+id:'public-root')];
 const initial=players.map(p=>({...p,revision:0}));
 const publicRow=({id,name,checkedIn,revision})=>({id,name,checkedIn,revision});
 const minimal=({id,checkedIn,revision})=>({id,checkedIn,revision});
 const batch=db.batch();
 if(scoped){
  for(const row of initial){const [a,b]=refs(row.id);batch.set(a,minimal(row));batch.set(b,minimal(row));}
 }else{
  const [a,b]=refs();batch.set(a,{players:initial});batch.set(b,{players:initial.map(publicRow)});
 }
 await batch.commit();
 const stats={attempts:0,reads:0,stagedWrites:0,readBytes:0,writeBytes:0,successful:0};
 const times=[];
 async function apply(e){
  const at=performance.now(),[a,b]=refs(e.id);
  const changed=await db.runTransaction(async tx=>{
   stats.attempts++;const snapshots=await tx.getAll(a,b);
   const raw=snapshots.map(s=>s.data());stats.reads+=2;stats.readBytes+=raw.reduce((n,r)=>n+bytes(r),0);
   const old=raw.map(r=>scoped?r:r.players.find(p=>p.id===e.id));
   assert(old.every(r=>r.id===e.id));assert.equal(old[0].revision,old[1].revision);assert.equal(old[0].checkedIn,old[1].checkedIn);
   if(old[0].revision===e.revision){assert.equal(old[0].checkedIn,e.checkedIn);return false;}
   assert.equal(old[0].revision+1,e.revision);
   const next=raw.map((r,i)=>scoped?{...old[i],revision:e.revision,checkedIn:e.checkedIn}:{players:r.players.map(p=>p.id===e.id?{...p,revision:e.revision,checkedIn:e.checkedIn}:p)});
   tx.set(a,next[0]);tx.set(b,next[1]);stats.stagedWrites+=2;stats.writeBytes+=next.reduce((n,r)=>n+bytes(r),0);return true;
  });
  if(changed){stats.successful++;times.push(performance.now()-at);}
  return changed;
 }
 const started=performance.now();
 for(let i=0;i<events.length;i+=4)assert((await Promise.all(events.slice(i,i+4).map(apply))).every(Boolean));
 const elapsedMs=performance.now()-started;
 const oldWrites=stats.stagedWrites;assert.equal(await apply(events.at(-1)),false);assert.equal(stats.stagedWrites,oldWrites);
 // Quiescent confirmation read: compare with independent known synthetic
 // source and receipt data. No start decision or authoritative receipt.
 const readStarted=performance.now(),snapshot=await docs.get(),all=snapshot.docs.map(s=>({key:s.id,data:s.data()}));
 const a=scoped?all.filter(x=>x.key.startsWith('private-')).map(x=>x.data):all.find(x=>x.key==='private-root').data.players.map(minimal);
 const b=scoped?all.filter(x=>x.key.startsWith('public-')).map(x=>x.data):all.find(x=>x.key==='public-root').data.players.map(minimal);
 const expected=players.map((p,i)=>({id:p.id,checkedIn:i>=8,revision:i<8?2:1}));
 assert.deepEqual(canonical(a),canonical(expected));assert.deepEqual(canonical(b),canonical(expected));
 const receiptProjection=attendanceProjection({room,players:expected,receipts:expected.map(p=>({documentId:digest(p.id),data:{playerId:p.id,checkedIn:p.checkedIn,code:room}}))});
 assert.equal(receiptProjection.diagnostic.status,'matched');assert.equal(receiptProjection.rows.filter(p=>p.checkedIn).length,24);
 return {model:scoped?'scoped-paired-rows':'whole-paired-documents',...stats,extraAttempts:stats.attempts-events.length-1,commitP95Ms:p95(times),elapsedMs:Number(elapsedMs.toFixed(2)),confirmationDocuments:snapshot.size,confirmationBytes:all.reduce((n,x)=>n+bytes(x.data),0),confirmationMs:Number((performance.now()-readStarted).toFixed(2)),eligibleCount:24,duplicateSuppressed:true,pairedReadbackMatched:true};
}
(async()=>{try{
 const whole=await run(false),scoped=await run(true);
 console.log(JSON.stringify({scope:'synthetic projection storage comparison; not existing check-in writer, formal authorization, or production latency',whole,scoped},null,2));
}finally{await deleteApp(app);}})().catch(e=>{console.error(e);process.exitCode=1;});
