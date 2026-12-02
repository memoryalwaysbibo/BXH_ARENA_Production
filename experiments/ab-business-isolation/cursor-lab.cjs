'use strict';
// Synthetic independent-row contention comparison only. These are not real
// registration or scoring commands. No official data, routes or privileges.
if(process.env.GCLOUD_PROJECT!=='demo-bxh-ab-cursors'||process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8276')throw Error('Dedicated local demo emulator required');
const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const app=initializeApp({projectId:process.env.GCLOUD_PROJECT}),db=getFirestore(app);
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const p95=values=>Number(values.slice().sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1].toFixed(2));
async function model(shared){
 const root=db.collection('syntheticCursorLab').doc(shared?'shared':'scoped');
 const metrics={attempts:0,reads:0,readBytes:0,stagedWrites:0,writeBytes:0,committed:0};
 const durations=[],lanes=[];
 for(const [lane,n] of [['A',16],['B',12]]){
  // Same synthetic room across distinct phases. No scoring while registration
  // is open; only individual independent rows are compared here.
  const cursor=root.collection('lanes').doc(lane),rows=cursor.collection('rows');
  const batch=db.batch();batch.set(cursor,{count:0});
  for(let i=0;i<n;i++)batch.set(rows.doc('r'+i),{revision:0,value:0});
  await batch.commit();
  let generation=0,stop,view=new Map(),callbacks=0,ignored=0,errors=[];
  function detach(){generation++;if(stop)stop();stop=null;}
  function attach(){
   const token=++generation;view=new Map();
   stop=rows.onSnapshot(snapshot=>{
    if(token!==generation){ignored++;return;}
    callbacks++;view=new Map(snapshot.docs.map(d=>[d.id,d.data()]));
   },e=>errors.push(e.code||'listener-error'));
  }
  async function until(pred){const deadline=performance.now()+10000;while(!pred()&&performance.now()<deadline&&!errors.length)await wait(15);assert(pred());assert.equal(errors.length,0);}
  async function update(i){
   const at=performance.now(),ref=rows.doc('r'+i);
   const committed=await db.runTransaction(async tx=>{
    metrics.attempts++;
    const docs=shared?await tx.getAll(ref,cursor):[await tx.get(ref)];
    metrics.reads+=docs.length;metrics.readBytes+=docs.reduce((s,d)=>s+bytes(d.data()),0);
    if(docs[0].data().revision===1){assert.equal(docs[0].data().value,1);return false;}
    assert.equal(docs[0].data().revision,0);
    const next={revision:1,value:1};tx.set(ref,next);metrics.stagedWrites++;metrics.writeBytes+=bytes(next);
    if(shared){const c={count:docs[1].data().count+1};tx.set(cursor,c);metrics.stagedWrites++;metrics.writeBytes+=bytes(c);}
    return true;
   });
   if(committed){metrics.committed++;durations.push(performance.now()-at);}
   return committed;
  }
  try{
   attach();await until(()=>view.size===n);
   assert((await Promise.all(Array.from({length:4},(_,i)=>update(i)))).every(Boolean));
   await until(()=>[0,1,2,3].every(i=>view.get('r'+i)?.revision===1));
   detach();
   for(let offset=4;offset<n;offset+=4)assert((await Promise.all(Array.from({length:4},(_,i)=>update(offset+i)))).every(Boolean));
   // Actual query re-subscription after missing committed updates.
   attach();await until(()=>view.size===n&&[...view.values()].every(r=>r.revision===1&&r.value===1));
   const before=metrics.stagedWrites;assert.equal(await update(0),false);assert.equal(metrics.stagedWrites,before);
   if(shared)assert.equal((await cursor.get()).data().count,n);
   lanes.push({lane,rows:n,listenerCallbacks:callbacks,lateCallbacksIgnored:ignored,reconnectRecovered:n-4,duplicateSuppressed:true});
  }finally{detach();}
 }
 return {model:shared?'shared-lane-cursor':'independent-row',...metrics,commitP95Ms:p95(durations),lanes};
}
(async()=>{try{
 let shared,scoped;
 if(process.env.BXH_AB_CURSOR_ORDER==='scoped-first'){scoped=await model(false);shared=await model(true);}else{shared=await model(true);scoped=await model(false);}
 assert.equal(shared.committed,28);assert.equal(scoped.committed,28);
 console.log(JSON.stringify({scope:'local synthetic independent-row workload; not production, billing or structural progression',order:process.env.BXH_AB_CURSOR_ORDER==='scoped-first'?'scoped-first':'shared-first',shared,scoped},null,2));
}finally{await deleteApp(app);}})().catch(e=>{console.error(e);process.exitCode=1;});
