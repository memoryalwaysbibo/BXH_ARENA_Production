'use strict';
// Synthetic demo-only materialization experiment. No production clients,
// collections, auth changes or source-of-truth writes. All inputs are
// outputs of the lab projections, not commands accepted from end users.
const assert=require('node:assert/strict');
const {createProjection}=require('./projection.cjs');
const {createScoringReadback}=require('./scoring-readback.cjs');
const {adaptStartedReadback}=require('./source-adapter.cjs');
const {publicProjection}=require('../../referee-seats/functions/scoring-core.cjs');
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
async function run(db){
 const root=db.collection('syntheticAbMaterialization');
 const a=root.doc('room-a'),b=root.doc('room-b');
 const stats={reads:0,writes:0,readBytes:0,writeBytes:0,duplicates:0};
 const key=s=>{if(!/^[a-zA-Z0-9_-]+$/.test(s))throw Error('synthetic-key');return s;};
 // A/B commit cursor is separate per room and lane. This deliberately
 // measures the cost of a single lane cursor; it is not fine-grained OCC.
 async function store(room,lane,revision,rows,summary){
  const cursor=room.collection('lanes').doc(lane),collection=cursor.collection('rows');
  return db.runTransaction(async tx=>{
   const old=await tx.get(cursor);stats.reads++;if(old.exists)stats.readBytes+=bytes(old.data());
   if(old.exists&&old.data().revision>=revision){stats.duplicates++;return false;}
   if(old.exists&&old.data().revision+1!==revision)throw Error('source-gap');
   const next={revision,summary:summary??old.data()?.summary??null};
   tx.set(cursor,next);stats.writes++;stats.writeBytes+=bytes(next);
   for(const row of rows){tx.set(collection.doc(key(row.id)),row);stats.writes++;stats.writeBytes+=bytes(row);}
   return true;
  });
 }
 const A=createProjection('DEMO-A'),events=[];
 A.subscribe('A',e=>events.push(e));
 const players=Array.from({length:32},(_,i)=>({id:'p'+i,name:'Synthetic '+i,status:'confirmed',checkedIn:false,privateProfile:'not-projected'}));
 assert(A.roster({room:'DEMO-A',confirmed:true,snapshot:{registrationVersion:1,revision:0,checkinRequired:true,players}}));
 const initial=events.shift();assert(await store(a,'A',0,initial.rows,{eligible:0}));
 const state={id:'demo-b-id',cloudCode:'DEMO-B',meta:{formatType:'single',stations:1},registrationRosterRevision:1,players:[{id:'x',name:'X',checkedIn:true},{id:'y',name:'Y',checkedIn:true}],startedAt:100,drawnAt:90,bracketSize:2,bracketDraw:{id:'synthetic-draw'},matches:[{id:'m',bracket:'SE',round:0,indexInRound:0,station:1,a:{playerId:'x'},b:{playerId:'y'},scoreA:0,scoreB:0,completed:false}]};
 const read=sequence=>{
  const phase=state.archiveStatus==='completed'?'done':'live';
  const mirror=publicProjection(state,{meta:{...state.meta},players:state.players,startedAt:state.startedAt,drawnAt:state.drawnAt,bracketSize:2,registrationRosterRevision:1,archiveStatus:state.archiveStatus,archivedAt:state.archivedAt,completedAt:state.completedAt});
  return {room:'DEMO-B',roomId:state.id,epoch:'synthetic-epoch',sequence,privateDoc:{tournamentPhase:phase,data:JSON.stringify(state)},publicDoc:{tournamentPhase:phase,bracketView:JSON.stringify(mirror)}};
 };
 const seed=read(0),started=adaptStartedReadback(seed,seed.epoch);assert.equal(started.ok,true);
 const reader=createScoringReadback({room:seed.room,roomId:seed.roomId,handoff:started.handoff,initialPrivateDoc:seed.privateDoc});
 let delta=reader.accept(seed);assert(delta.ok);
 assert(await store(b,'B',0,delta.changes,{result:delta.result,settlementPhase:delta.settlementPhase}));
 const aCursor=a.collection('lanes').doc('A'),bCursor=b.collection('lanes').doc('B');
 const before=structuredClone(stats);
 // Interleave independent A and B transactions; no shared room document.
 for(let i=1;i<=32;i++){
  assert(A.participant({room:'DEMO-A',confirmed:true,registrationVersion:1,revision:i,row:{...players[i-1],checkedIn:true}}));
  const event=events.shift();
  const jobs=[store(a,'A',i,[event.row],{eligible:i})];
  if(i<=4){
   state.matches[0].scoreA=i;delta=reader.accept(read(i));assert(delta.ok);
   jobs.push(store(b,'B',i,delta.changes,delta.result?{result:delta.result,settlementPhase:delta.settlementPhase}:undefined));
  }
  assert((await Promise.all(jobs)).every(Boolean));
 }
 // An already applied replay cannot perform a second write, and a gap
 // leaves the persisted lane at its previous cursor.
 const checkpoint=(await bCursor.get()).data();
 const oldWrites=stats.writes;
 assert.equal(await store(b,'B',4,[],null),false);assert.equal(stats.writes,oldWrites);
 await assert.rejects(store(b,'B',6,[],null),/source-gap/);
 assert.deepEqual((await bCursor.get()).data(),checkpoint);
 Object.assign(state.matches[0],{winnerId:'x',loserId:'y',completed:true});Object.assign(state,{championId:'x',runnerUpId:'y',settlementPhase:'sync-pending'});
 delta=reader.accept(read(5));assert(delta.ok);
 assert(await store(b,'B',5,delta.changes,{result:delta.result,settlementPhase:delta.settlementPhase}));
 Object.assign(state,{settlementPhase:'completed',archiveStatus:'completed',completedAt:200,archivedAt:210});
 delta=reader.accept(read(6));assert(delta.ok);
 assert(await store(b,'B',6,delta.changes,{result:delta.result,settlementPhase:delta.settlementPhase}));
 // A newly attached reader uses persisted scoped state, not A's full
 // profile list nor B's original whole-room JSON.
 const [ac,bc,ar,br]=await Promise.all([aCursor.get(),bCursor.get(),aCursor.collection('rows').get(),bCursor.collection('rows').get()]);
 assert.equal(ac.data().revision,32);assert.equal(ac.data().summary.eligible,32);assert.equal(bc.data().revision,6);
 assert.equal(bc.data().summary.result.archiveStatus,'completed');
 assert.equal(ar.size,32);assert(ar.docs.every(d=>d.data().checkedIn===true&&!Object.hasOwn(d.data(),'privateProfile')));
 assert.equal(br.size,1);assert.equal(br.docs[0].data().winnerId,'x');
 const output={scope:'synthetic materialized projection; not production writes or Rules acceptance',aCheckins:32,bUpdates:6,aRows:ar.size,bRows:br.size,sourceGapPreserved:true,duplicateWriteSuppressed:true,reconnectReadback:true,workload:Object.fromEntries(Object.keys(stats).map(k=>[k,stats[k]-before[k]]))};
 return output;
}
if(require.main===module){
 if(process.env.GCLOUD_PROJECT!=='demo-bxh-ab-materialized'||process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8275')throw Error('Dedicated local demo emulator required');
 const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
 const app=initializeApp({projectId:process.env.GCLOUD_PROJECT});
 run(getFirestore(app)).then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>deleteApp(app));
}
