'use strict';
// Deterministic OCC/write-set model, not Firestore or a production load forecast.
// Each round represents concurrent synthetic transactions reading one snapshot.
// Conflicts are retried in the next round. Only shared document IDs conflict.
const {performance}=require('node:perf_hooks');
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
function workload(){
 const players=Array.from({length:166},(_,i)=>({id:'p'+i,name:'Synthetic '+i,checkedIn:false,registrationId:'r'+i,checkinHistory:[]}));
 const matches=Array.from({length:128},(_,i)=>({id:'m'+i,court:i%6+1,scoreA:0,scoreB:0,log:[]}));
 const events=[];
 for(let i=0;i<48;i++){
  if(i<32)events.push({lane:'A',room:'DEMO-A',key:'p'+i});
  events.push({lane:'B',room:'DEMO-B',key:'m'+i,bucket:Math.floor((i%6)/4)});
 }
 return {players,matches,events};
}
function run(split, {players,matches,events}=workload()){
 const started=performance.now();
 const rootBytes=bytes({players,matches}),aSizes=new Map(players.map(p=>[p.id,bytes(p)]));
 const bucketSizes=new Map([...new Set(matches.map(m=>Math.floor((m.court-1)/4)))].map(n=>[n,bytes(matches.filter(m=>Math.floor((m.court-1)/4)===n))]));
 const completionRounds=[];
 let pending=events.slice(),rounds=0,conflicts=0,reads=0,writes=0,readBytes=0,writeBytes=0,aNotifications=0,bNotifications=0;
 const versions=new Map();
 while(pending.length){
  rounds++;
  const next=[],touched=new Set();
  for(const e of pending){
   const key=split?(e.lane==='A'?e.room+'/participant/'+e.key:e.room+'/bucket/'+e.bucket):e.room+'/root';
   const size=split?(e.lane==='A'?aSizes.get(e.key):bucketSizes.get(e.bucket)):rootBytes;
   // Synthetic estimate: legacy pair versus scoped source+receipt, not bills.
   reads+=2;readBytes+=size;
   if(touched.has(key)){conflicts++;next.push(e);continue;}
   completionRounds.push(rounds);touched.add(key);versions.set(key,(versions.get(key)||0)+1);writes+=2;writeBytes+=size;
   if(split){if(e.lane==='A')aNotifications++;else bNotifications++;}
   else {aNotifications++;bNotifications++;}
  }
  pending=next;
 }
 const ordered=completionRounds.slice().sort((a,b)=>a-b);
 return {p95CompletionRound:ordered[Math.ceil(.95*ordered.length)-1]||0,model:split?'split':'shared-room',operations:events.length,documentsTouched:versions.size,rounds,conflicts,reads,writes,readBytes,writeBytes,aNotifications,bNotifications,wallMs:Number((performance.now()-started).toFixed(3))};
}
if(require.main===module)console.log(JSON.stringify({disclaimer:'Synthetic write-set model; not Firestore measured latency, billing or production errors.',shared:run(false),split:run(true)},null,2));
module.exports={run,workload};
