'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createProjection}=require('./projection.cjs');
const {createObserver}=require('./observer.cjs');
const {adaptReadback,adaptStartedReadback}=require('./source-adapter.cjs');
const {createScoringReadback}=require('./scoring-readback.cjs');
const {publicProjection}=require('../../referee-seats/functions/scoring-core.cjs');
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
function syntheticRoom(room,version,n){
 const tags=version===3?{registrationFlowVersion:3,registrationFormalRevision:1}:version===2?{registrationQueueVersion:2}:{};
 const state={id:room+'-id',cloudCode:room,meta:{formatType:'single',stations:6,checkinRequired:true},registrationRosterRevision:1,players:Array.from({length:n},(_,i)=>({id:'p'+i,name:'同名-'+Math.floor(i/2),checkedIn:false,privateProfile:'synthetic-only'})),matches:[]};
 function read(sequence){
  const previous={meta:{...state.meta},registrationRosterRevision:state.registrationRosterRevision,players:state.players.map(({id,name,checkedIn})=>({id,name,checkedIn})),startedAt:state.startedAt,drawnAt:state.drawnAt,bracketSize:state.bracketSize,archiveStatus:state.archiveStatus,completedAt:state.completedAt,archivedAt:state.archivedAt,ladderPointsAwarded:state.ladderPointsAwarded};
  const phase=state.archiveStatus==='completed'?'done':state.startedAt?'live':'waiting';
  return {room,roomId:state.id,epoch:'epoch-'+room,sequence,...(version===3?{formalRevision:1}:{}),privateDoc:{...tags,tournamentPhase:phase,data:JSON.stringify(state)},publicDoc:{...tags,tournamentPhase:phase,bracketView:JSON.stringify(publicProjection(state,previous))}};
 }
 function start(){
  state.startedAt=100;state.drawnAt=90;state.bracketDraw={id:'draw-'+room};state.bracketSize=n;
  for(let round=0,count=n/2;count>=1;round++,count/=2){
   for(let i=0;i<count;i++)state.matches.push({id:'m-'+round+'-'+i,bracket:'SE',round,indexInRound:i,station:i%6+1,a:round?null:{playerId:'p'+(i*2)},b:round?null:{playerId:'p'+(i*2+1)},scoreA:0,scoreB:0,completed:false});
  }
 }
 return {state,read,start};
}
for(const version of [1,2,3])test('parallel room lifecycle, reconnect and full result readback V'+version,()=>{
 const A=syntheticRoom('DEMO-A',version,128),B=syntheticRoom('DEMO-B',version,128);
 const a=createProjection('DEMO-A'),b=createProjection('DEMO-B');
 const notices={a:0,b:0,wrong:0};
 a.subscribe('A',()=>notices.a++);a.subscribe('B',()=>notices.wrong++);
 b.subscribe('A',()=>notices.wrong++);
 const put=(p,source)=>{const r=adaptReadback(source);assert.equal(r.ok,true);return p.roster({room:source.room,confirmed:true,snapshot:r.snapshot});};
 assert(put(a,A.read(0)));
 B.state.players.forEach(p=>p.checkedIn=true);assert(put(b,B.read(0)));notices.wrong=0;
 B.start();const seed=B.read(0),start=adaptStartedReadback(seed,seed.epoch);assert.equal(start.ok,true);
 assert(b.start({...start.handoff,confirmed:true}));
 const frozen=b.view().A;
 const reader=createScoringReadback({room:seed.room,roomId:seed.roomId,handoff:start.handoff,initialPrivateDoc:seed.privateDoc});
 const observer=createObserver((lane,e)=>{
  if(lane==='A')return a.participant(e);
  const delta=reader.accept(e.source);if(delta.ok){notices.b++;return true;}return false;
 });
 const receiveA=observer.attach('DEMO-A');
 let deliveredDelta;
 const other=createObserver((lane,e)=>{if(lane!=='B')return false;const delta=reader.accept(e.source);if(delta.ok){deliveredDelta=delta;notices.b++;return true;}return false;});
 let receiveB=other.attach('DEMO-B');
 const eventB=seq=>({room:'DEMO-B',lane:'B',confirmed:true,source:B.read(seq)});
 assert.equal(receiveB([eventB(0)]).delivered,1);
 let originalBytes=0,projectionBytes=0,changedRows=0,seq=0;
 for(let i=0;i<B.state.matches.length;i++){
  const p=A.state.players[i];p.checkedIn=true;A.state.registrationRosterRevision++;
  const inputA={room:'DEMO-A',lane:'A',confirmed:true,registrationVersion:version,revision:A.state.registrationRosterRevision,row:{...p,status:'confirmed'}};
  assert.equal(receiveA([inputA]).delivered,1);
  assert.equal(receiveA([inputA]).discarded,1);
  const m=B.state.matches[i];assert(m.a&&m.b);
  Object.assign(m,{scoreA:4,scoreB:1,winnerId:m.a.playerId,loserId:m.b.playerId,completed:true});
  const next=B.state.matches.find(x=>x.round===m.round+1&&x.indexInRound===Math.floor(m.indexInRound/2));
  if(next)next[m.indexInRound%2?'b':'a']={playerId:m.winnerId};else{B.state.championId=m.winnerId;B.state.runnerUpId=m.loserId;}
  const ev=eventB(++seq),before=reader.view();
  if(i===50){
   const old=receiveB;other.detach();receiveB=other.attach('DEMO-B');
   assert.equal(old([ev]).discarded,1);assert.deepEqual(reader.view(),before);
  }
  if(i===70){
   const malformed=structuredClone(ev),mirror=JSON.parse(malformed.source.publicDoc.bracketView);mirror.matches[i].scoreA=0;malformed.source.publicDoc.bracketView=JSON.stringify(mirror);
   assert.equal(receiveB([malformed]).discarded,1);assert.deepEqual(reader.view(),before);
  }
  assert.equal(receiveA([ev]).discarded,1);
  assert.equal(receiveB([ev]).delivered,1);
  assert.equal(receiveB([ev]).discarded,1);
  const after=reader.view(),oldRows=new Map(before.matches.map(x=>[x.id,JSON.stringify(x)])),delta=after.matches.filter(x=>JSON.stringify(x)!==oldRows.get(x.id));
  assert.deepEqual(deliveredDelta.changes,delta);
  changedRows+=deliveredDelta.changes.length;projectionBytes+=bytes(deliveredDelta);originalBytes+=bytes(JSON.parse(ev.source.privateDoc.data));
 }
 const p=A.state.players.at(-1);p.checkedIn=true;A.state.registrationRosterRevision++;
 assert.equal(receiveA([{room:'DEMO-A',lane:'A',confirmed:true,registrationVersion:version,revision:A.state.registrationRosterRevision,row:{...p,status:'confirmed'}}]).delivered,1);
 assert.equal(a.view().A.eligible.length,128);assert.deepEqual(b.view().A,frozen);
 assert.equal(reader.view().matches.filter(m=>m.completed).length,127);
 B.state.settlementPhase='sync-pending';assert.equal(receiveB([eventB(++seq)]).delivered,1);
 assert.equal(reader.view().result.archiveStatus,'ongoing');
 Object.assign(B.state,{settlementPhase:'completed',archiveStatus:'completed',completedAt:200,archivedAt:210});
 assert.equal(receiveB([eventB(++seq)]).delivered,1);
 assert.equal(reader.view().result.archiveStatus,'completed');
 assert.equal(reader.view().result.championId,'p0');
 const archived=reader.view();B.state.matches[0].scoreB=2;
 assert.equal(receiveB([eventB(++seq)]).discarded,1);assert.deepEqual(reader.view(),archived);
 assert.equal(notices.wrong,0);
 assert.equal(notices.a,129);assert.equal(notices.b,130);assert.equal(changedRows,253);
 assert(projectionBytes<originalBytes);assert(!JSON.stringify(reader.view()).includes('privateProfile'));
 console.log(JSON.stringify({version,checkins:128,matchConfirmations:127,changedMatchRows:changedRows,fullPrivateJSONBytes:originalBytes,deltaEventJSONBytes:projectionBytes,scope:'synthetic projection output only, not transport/billing'}));
});
