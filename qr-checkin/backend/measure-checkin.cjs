'use strict';
// Explicit local benchmark only. Counts SDK transaction reads/writes and
// attempts, not billed index/storage operations or production latency.
const assert=require('node:assert/strict'),path=require('node:path'),{performance}=require('node:perf_hooks');
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8091'||process.env.GCLOUD_PROJECT!=='demo-qr-checkin')throw Error('Dedicated QR demo emulator required');
const baseline=process.argv[2];if(!baseline)throw Error('Provide the trusted baseline checkout absolute path');
const app=initializeApp({projectId:'demo-qr-checkin'});
const old=require(path.join(baseline,'qr-checkin/backend/firebase-callable.cjs')),{createCheckinHandler}=require('./firebase-callable.cjs'),{signToken}=require('./core.cjs');
const sampleCount=Number(process.env.BXH_CHECKIN_BENCH_SAMPLES||40),warm=10,secret='benchmark-emulator-only-secret';
assert([40,80,120].includes(sampleCount),'unsupported benchmark sample size');
function countedDb(db,stats){return new Proxy(db,{get(target,key){if(key==='runTransaction')return (fn,...args)=>target.runTransaction(tx=>{stats.attempts++;const proxy=new Proxy(tx,{get(t,k){if(k==='get')return async ref=>{const snap=await t.get(ref);stats.reads+=Array.isArray(snap.docs)?snap.size:1;return snap;};if(['set','update','create','delete'].includes(k))return (...a)=>{stats.writes++;t[k](...a);return proxy;};const v=t[k];return typeof v==='function'?v.bind(t):v;}});return fn(proxy);},...args);const v=target[key];return typeof v==='function'?v.bind(target):v;}});}
async function seed(db,code,kind){
 const players=Array.from({length:sampleCount+warm},(_,i)=>({id:'p'+i,name:'Fixture '+i,registrationUid:code+'-u'+i,registrationId:'r'+i,checkedIn:false}));
 const tr=db.doc('tournaments/'+code),pr=db.doc('publicTournaments/'+code),state={id:code,meta:{checkinRequired:true,eventAuthority:'official',name:'Benchmark'},players,registrationRosterRevision:0,qrCheckinManaged:true,qrCheckinRevision:1};
 const common={eventAuthority:'official',tournamentPhase:'waiting',archiveStatus:'ongoing',qrCheckinManaged:true,qrCheckinRevision:1};
 const batch=db.batch();batch.set(tr,{...common,data:JSON.stringify(state),qrCheckin:{enabled:true,session:'s1'}});batch.set(pr,{...common,bracketView:JSON.stringify({players:players.map(p=>({id:p.id,name:p.name,checkedIn:false})),registrationRosterRevision:0})});
 batch.set(db.doc('users/'+code+'-manager'),{active:true,role:'admin',realName:'Fixture Manager'});
 for(const p of players){batch.set(db.doc('users/'+p.registrationUid),{active:true,role:'player',realName:p.name});batch.set(tr.collection('registrations').doc(p.registrationId),{uid:p.registrationUid,status:'confirmed'});}
 await batch.commit();return {code,kind,players,tr};
}
const summarize=rows=>{const sorted=rows.filter(r=>r.ok).map(r=>r.ms).sort((a,b)=>a-b),n=rows.length,total=k=>rows.reduce((s,r)=>s+r[k],0);return {samples:n,failures:rows.filter(r=>!r.ok).length,failureRate:rows.filter(r=>!r.ok).length/n,meanMs:Math.round(sorted.reduce((a,b)=>a+b,0)/sorted.length*100)/100,p95Ms:Math.round(sorted[Math.ceil(sorted.length*.95)-1]*100)/100,reads:total('reads'),writes:total('writes'),readsPerRequest:total('reads')/n,writesPerRequest:total('writes')/n,transactionAttempts:total('attempts'),retries:total('attempts')-n};};
async function main(){
 const db=getFirestore(app);
 try{
 const variants=[];for(const [name,handler] of [['baseline',old.createCheckinHandler],['candidate',createCheckinHandler]])for(const kind of ['manual','qr'])variants.push({...await seed(db,'BXH-BENCH'+variants.length,kind),name,handler,rows:[]});
 await db.doc('systemConfig/qrCheckin').set({enabled:true,writerGuardsVerified:true,roomCodes:variants.map(x=>x.code)});
 for(let i=0;i<sampleCount+warm;i++){
  // Alternate order every round to reduce warm-cache bias.
  const order=i%2?variants.slice().reverse():variants;
  for(const v of order){const stats={reads:0,writes:0,attempts:0},start=performance.now(),p=v.players[i];let ok=false;
   const handle=v.handler(countedDb(db,stats),()=>secret);
   const request=v.kind==='manual'?{auth:{uid:v.code+'-manager'},data:{code:v.code,action:'manual',playerId:p.id,operationId:'benchmark-operation-'+i}}:{auth:{uid:p.registrationUid},data:{code:v.code,action:'scan',token:signToken(v.code,'s1',Date.now(),secret)}};
   try{const r=await handle(request);ok=r?.ok===true&&r.checkedIn===true;}catch(e){stats.error=e.code||e.message;}
   if(i>=warm)v.rows.push({...stats,ok,ms:performance.now()-start});
  }
 }
 const report={scope:'Firestore emulator, SDK transaction calls; alternating sequential synthetic requests, warm-up excluded; not production billing/latency',sampleCount,warm,results:Object.fromEntries(variants.map(v=>[v.name+'-'+v.kind,summarize(v.rows)]))};
 for(const kind of ['manual','qr']){const a=report.results['baseline-'+kind],b=report.results['candidate-'+kind];assert.equal(a.failures,0);assert.equal(b.failures,0);assert.equal(b.readsPerRequest,a.readsPerRequest);assert.equal(b.writesPerRequest,a.writesPerRequest);}
 console.log(JSON.stringify(report,null,2));
 }finally{await db.terminate();await deleteApp(app);}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
