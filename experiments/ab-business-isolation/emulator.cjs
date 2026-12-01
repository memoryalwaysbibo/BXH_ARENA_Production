'use strict';
// Synthetic Firestore performance lab. No production routes, credentials,
// auth-policy changes, or room documents are used.
if(!/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||'')||
 process.env.GCLOUD_PROJECT!=='demo-bxh-ab-isolation')throw Error('Dedicated demo Firestore Emulator required');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {performance}=require('node:perf_hooks');
const {workload}=require('./benchmark.cjs');
const app=initializeApp({projectId:'demo-bxh-ab-isolation'}),db=getFirestore(app);
const size=x=>Buffer.byteLength(JSON.stringify(x));
const percentile=(values,p)=>{const x=values.slice().sort((a,b)=>a-b);return x.length?Number(x[Math.ceil(p*x.length)-1].toFixed(2)):null;};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function run(split){
 const data=workload(),events=data.events.filter(e=>e.lane==='A'?Number(e.key.slice(1))<12:Number(e.key.slice(1))<18);
 const label=split?'split':'shared',prefix=db.collection('abLab').doc(label).collection('docs');
 const key=e=>split?(e.lane==='A'?'a-'+e.key:'b-'+e.bucket):e.lane==='A'?'a-root':'b-root';
 const keys=[...new Set(events.map(key))];
 const payload=e=>split?(e.lane==='A'?{players:data.players.filter(p=>p.id===e.key),matches:[]}:{players:[],matches:data.matches.filter(m=>Math.floor((m.court-1)/4)===e.bucket)}):{players:data.players,matches:data.matches};
 const batch=db.batch();
 for(const k of keys){const data0={...payload(events.find(e=>key(e)===k)),tokens:[]};batch.set(prefix.doc(k),data0);batch.set(prefix.doc(k+'-mirror'),data0);}
 await batch.commit();
 const seen=new Map(),acked=new Map(),requested=new Map(),unsub=[],ready=new Set(),errors=[];
 let notifications=0,callbackAttempts=0,readBytes=0,writeBytes=0,successful=0;
 const durations=[];
 for(const k of keys)unsub.push(prefix.doc(k).onSnapshot(snapshot=>{
  ready.add(k);const d=snapshot.data();if(!d)return;
  if(d.tokens.length)notifications++;
  for(const token of d.tokens)if(!seen.has(token))seen.set(token,performance.now());
 },e=>errors.push(e.code||'listener-error')));
 try{
  const deadline=performance.now()+10000;
  while(ready.size<keys.length&&performance.now()<deadline&&!errors.length)await wait(20);
  if(ready.size!==keys.length||errors.length)throw Error('listener initialization failed');
  const start=performance.now();
  for(let offset=0;offset<events.length;offset+=6){
   await Promise.all(events.slice(offset,offset+6).map(async (e,i)=>{
    const token='op-'+(offset+i),at=performance.now(),ref=prefix.doc(key(e)),mirror=prefix.doc(key(e)+'-mirror');
    requested.set(token,at);
    try{
     const result=await db.runTransaction(async tx=>{
      callbackAttempts++;
      const [a,b]=await tx.getAll(ref,mirror);const original=a.data(),other=b.data();
      readBytes+=size(original)+size(other);
      const next=structuredClone(original);next.tokens.push(token);
      if(e.lane==='A'){const player=next.players.find(p=>p.id===e.key);if(!player)throw Error('missing participant');player.checkedIn=true;}
      else{const match=next.matches.find(m=>m.id===e.key);if(!match)throw Error('missing match');match.scoreA++;}
      tx.set(ref,next);tx.set(mirror,next);return size(next)*2;
     });
     writeBytes+=result;successful++;acked.set(token,performance.now());durations.push(performance.now()-at);
    }catch(e){errors.push(String(e.code||'transaction-error'));}
   }));
  }
  const batchMs=performance.now()-start;
  const until=performance.now()+10000;
  while([...acked.keys()].some(k=>!seen.has(k))&&performance.now()<until)await wait(20);
  const observed=[...acked].filter(([k])=>seen.has(k));
  const lag=observed.map(([k,at])=>Math.max(0,seen.get(k)-at));
  const requestToObservation=observed.map(([k])=>seen.get(k)-requested.get(k));
  // Readback outside measured workload verifies committed updates and paired mirrors.
  let consistent=true,tokenCount=0;
  for(const k of keys){
   const [a,b]=await db.getAll(prefix.doc(k),prefix.doc(k+'-mirror'));const d=a.data();
   consistent&&=JSON.stringify(d)===JSON.stringify(b.data());tokenCount+=d.tokens.length;
   const expected=events.map((e,i)=>({e,token:'op-'+i})).filter(({e,token})=>key(e)===k&&acked.has(token));
   consistent&&=new Set(d.tokens).size===d.tokens.length&&expected.every(({e,token})=>d.tokens.includes(token)&&(e.lane==='A'?d.players.find(p=>p.id===e.key)?.checkedIn===true:d.matches.find(m=>m.id===e.key)?.scoreA===1));
  }
  consistent&&=tokenCount===successful&&successful===events.length;
  return {model:label,operations:events.length,successful,errors,callbackAttempts,extraAttempts:callbackAttempts-successful,transactionDocumentReads:callbackAttempts*2,committedDocumentWrites:successful*2,serializedReadBytes:readBytes,serializedWriteBytes:writeBytes,subscriptionCount:keys.length,notifications,observed:observed.length,commitP50Ms:percentile(durations,.5),commitP95Ms:percentile(durations,.95),listenerLagP95Ms:percentile(lag,.95),requestToObservationP95Ms:percentile(requestToObservation,.95),observedBeforeReceipt:observed.filter(([k,at])=>seen.get(k)<=at).length,batchMs:Number(batchMs.toFixed(2)),consistent};
 }finally{for(const stop of unsub)stop();}
}
(async()=>{try{let shared,split;if(process.env.BXH_AB_LAB_ORDER==='split-first'){split=await run(true);shared=await run(false);}else{shared=await run(false);split=await run(true);}console.log(JSON.stringify({disclaimer:'Synthetic local Firestore benchmark; not production or billing.',shared,split},null,2));if(!shared.consistent||!split.consistent||shared.observed!==shared.successful||split.observed!==split.successful)process.exitCode=1;}finally{await deleteApp(app);}})().catch(e=>{console.error(e.message);process.exitCode=1;});
