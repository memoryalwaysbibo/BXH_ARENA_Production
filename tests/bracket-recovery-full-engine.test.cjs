'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createEngine}=require('../referee-seats/functions/engine/index.cjs');
const scoring=require('../referee-seats/functions/scoring-core.cjs');
const bracket=require('../modules/main-app/bracket-commit.js');
const clone=x=>JSON.parse(JSON.stringify(x));
for(const n of [155,160,192])test(`${n} entries: late check-in, redraw, start fence, six courts and all trusted score confirmations`,()=>{
 const state={id:'synthetic-'+n,cloudCode:'BXH-TEST',archiveStatus:'ongoing',meta:{eventAuthority:'official',formatType:'single',battleMode:'individual',stations:6,scoringMode:'standard',checkinRequired:true,bronzeMatch:true},players:Array.from({length:n},(_,i)=>({id:'p'+i,checkedIn:i<n-1})),matches:[],courtAssignments:{}};
 const engine=seed=>createEngine(state,{uid:'admin'},100,seed,seed);
 assert(engine('first').generateSingleElim());state.bracketDraw={id:'first'};
 assert(bracket.prestartRosterMatches(state,state));state.players[n-1].checkedIn=true;
 assert(!bracket.prestartRosterMatches(state,state));
 assert.throws(()=>bracket.assertWrite(state,{...clone(state),startedAt:200},{bracketStartSignature:bracket.signature(state)}),/bracket-roster-changed/);
 const old=clone(state);assert(engine('second').generateSingleElim());state.bracketDraw={id:'second'};
 assert(bracket.prestartRosterMatches(state,state));assert.equal(bracket.assertWrite(old,state,{bracketCommit:{baseSignature:bracket.signature(old)}}),'write');
 assert.equal(state.matches.filter(m=>m.isBye).length,256-n);
 const start={...clone(state),startedAt:200};assert.equal(bracket.assertWrite(state,start,{bracketStartSignature:bracket.signature(state)}),'write');
 state.startedAt=200;engine('second').rebuildPropagationForState(state);
 assert.equal(Object.values(state.courtAssignments).filter(c=>c.status==='in_progress').length,6);
 const room={createdBy:'host',eventAuthority:'official',assignedStaffUids:Array.from({length:6},(_,i)=>'ref'+(i+1)),refereeSeatsV1:{version:1,courts:{}}};
 for(let i=1;i<=6;i++)room.refereeSeatsV1.courts[i]={revision:1,main:{uid:'ref'+i}};
 const user={active:true,role:'staff',realName:'Synthetic referee'};let seq=0,played=0;
 const command=(m,action,extra={})=>scoring.transition({room,state,user,uid:'ref'+m.station,now:1000+seq,d:{action,operationId:'synthetic-'+(++seq),station:m.station,matchId:m.id,expectedCourtRevision:1,expectedScoreRevision:m.refereeSeatScoreRevision||0,expectedDispatchRevision:m.dispatchRevision||0,playerAId:m.a.playerId,playerBId:m.b.playerId,...extra}});
 while(!state.championId){
  assert(played<n+1,'completion loop exceeded expected real matches');
  const current=Object.values(state.courtAssignments).map(c=>state.matches.find(m=>m.id===c.currentMatchId)).filter(m=>m&&!m.completed&&m.status==='in_progress');
  assert(current.length,'dispatch stalled');assert.equal(new Set(current.map(m=>m.id)).size,current.length);
  const m=current[(played*7+3)%current.length];assert(m.a&&m.b);assert(!m.isBye);
  command(m,'score',{side:'A',finish:'extreme'});command(m,'score',{side:'A',finish:'spin'});command(m,'confirm');
  assert.equal(m.winnerId,m.a.playerId);assert.equal(m.confirmedByUid,'ref'+m.station);played++;
 }
 assert.equal(played,n,'includes required bronze match');assert(state.runnerUpId);assert(state.thirdId);assert(state.fourthId);
 assert.equal(new Set([state.championId,state.runnerUpId,state.thirdId,state.fourthId]).size,4);
 assert.equal(state.matches.filter(m=>!m.isBye&&!m.completed).length,0);
 assert.equal(seq,n*3);assert.equal(state.ladderPointsAwarded,undefined);
 const projection=scoring.publicProjection(state,{meta:{}});assert.equal(projection.championId,state.championId);assert.equal(projection.thirdId,state.thirdId);
});
