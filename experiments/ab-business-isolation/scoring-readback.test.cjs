'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {publicProjection}=require('../../referee-seats/functions/scoring-core.cjs');
const {adaptStartedReadback}=require('./source-adapter.cjs');
const {createScoringReadback}=require('./scoring-readback.cjs');
function fixture(v=1){
 const room='DEMO-B',roomId='demo-b',epoch='epoch-1';
 const players=['a','b','c','d'].map(id=>({id,name:id,checkedIn:true,privateNote:'private-player'}));
 const match=(id,round,index,a,b)=>({id,round,indexInRound:index,bracket:'SE',station:1,a:a?{playerId:a}:null,b:b?{playerId:b}:null,scoreA:0,scoreB:0,completed:false});
 const state={id:roomId,cloudCode:room,meta:{formatType:'single',stations:1},startedAt:100,drawnAt:90,bracketSize:4,bracketDraw:{id:'draw1'},players,matches:[match('m1',0,0,'a','b'),match('m2',0,1,'c','d'),match('final',1,0)]};
 const tags=v===3?{registrationFlowVersion:3,registrationFormalRevision:1}:v===2?{registrationQueueVersion:2}:{};
 const input=sequence=>{
  const previous={meta:{formatType:'single'},startedAt:state.startedAt,drawnAt:state.drawnAt,bracketSize:4,players:players.map(({id,name,checkedIn})=>({id,name,checkedIn})),archiveStatus:state.archiveStatus,completedAt:state.completedAt,archivedAt:state.archivedAt,ladderPointsAwarded:state.ladderPointsAwarded};
  return {room,roomId,epoch,sequence,...(v===3?{formalRevision:1}:{}),privateDoc:{...tags,tournamentPhase:'live',data:JSON.stringify(state)},publicDoc:{...tags,tournamentPhase:'live',bracketView:JSON.stringify(publicProjection(state,previous))}};
 };
 const start=input(0),adapted=adaptStartedReadback(start,epoch);assert.equal(adapted.ok,true);
 const reader=createScoringReadback({room,roomId,handoff:adapted.handoff,initialPrivateDoc:start.privateDoc});
 return {state,reader,input};
}
for(const v of [1,2,3])test('B readback isolates roster and batches progression V'+v,()=>{
 const {state,reader,input}=fixture(v);
 assert.equal(reader.accept(input(0)).changes.length,3);
 state.matches[0].scoreA=4;state.matches[0].winnerId='a';state.matches[0].loserId='b';state.matches[0].completed=true;
 state.matches[0].confirmedByUid='private-referee';state.matches[2].a={playerId:'a'};
 const delta=reader.accept(input(1));
 assert.equal(delta.ok,true);assert.deepEqual(delta.changes.map(m=>m.id),['final','m1']);
 assert(!JSON.stringify(delta).includes('private'));assert(!JSON.stringify(delta).includes('players'));
 assert.equal(reader.accept(input(1)).ok,false);
 assert.deepEqual(reader.accept(input(2)).changes,[]);
});
test('inconsistent public progression never partially updates B',()=>{
 const {state,reader,input}=fixture();reader.accept(input(0));const before=reader.view();
 state.matches[0].scoreA=1;const x=input(1),b=JSON.parse(x.publicDoc.bracketView);b.matches[0].scoreA=0;x.publicDoc.bracketView=JSON.stringify(b);
 assert.equal(reader.accept(x).reason,'match-mirror-conflict');assert.deepEqual(reader.view(),before);
 assert.equal(reader.accept(input(1)).ok,true);
});
test('settlement phases are observational and archive requires paired readback',()=>{
 const {state,reader,input}=fixture();reader.accept(input(0));state.settlementPhase='sync-pending';state.ladderPointsAwarded=true;
 const pending=reader.accept(input(1));assert.equal(pending.settlementPhase,'sync-pending');assert.equal(pending.result.archiveStatus,'ongoing');assert.deepEqual(pending.changes,[]);
 state.settlementPhase='completed';state.archiveStatus='completed';state.completedAt=200;state.archivedAt=210;
 const x=input(2),b=JSON.parse(x.publicDoc.bracketView);b.archiveStatus='ongoing';x.publicDoc.bracketView=JSON.stringify(b);
 assert.equal(reader.accept(x).reason,'result-mirror-conflict');assert.equal(reader.accept(input(2)).result.archiveStatus,'completed');
});
test('old era, unknown entrant and changed topology are rejected',()=>{
 const {state,reader,input}=fixture();reader.accept(input(0));
 assert.equal(reader.accept({...input(1),epoch:'old'}).reason,'stale-source');
 state.matches[0].a={playerId:'unknown'};assert.equal(reader.accept(input(1)).ok,false);
 state.matches[0].a={playerId:'a'};state.matches[0].round=9;assert.equal(reader.accept(input(1)).reason,'match-mirror-conflict');
});
