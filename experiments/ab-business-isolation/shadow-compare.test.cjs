'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createShadow}=require('./shadow-compare.cjs');
const {publicProjection}=require('../../referee-seats/functions/scoring-core.cjs');
const {advance}=require('../../qr-checkin/backend/qr-checkin-fence.cjs');
// Execute the existing pure UI roster eligibility and public mirror code
// from the checked-out source, not a duplicate implementation.
const core=fs.readFileSync(require.resolve('../../modules/main-app/core.js'),'utf8');
const cloud=fs.readFileSync(require.resolve('../../modules/cloud/cloud-runtime.js'),'utf8');
const section=(s,start,end)=>{const a=s.indexOf(start),b=s.indexOf(end,a+start.length);assert(a>=0&&b>a);return s.slice(a,b);};
const ctx=vm.createContext({buildPublicEventInfo:()=>({})});
vm.runInContext(section(core,'function tournamentEligiblePlayers(','\nfunction isPlayerInBracket('),ctx);
vm.runInContext(section(cloud,'  function buildPublicMirrorFields(','\n  function currentUserUidForWrites('),ctx);
vm.runInContext(section(cloud,'  function computeTournamentPhase(','\n  // Confirmed security fix:'),ctx);
const reference=state=>{ctx.state=state;return {...state,eligible:ctx.eligiblePlayers()};};
function fixture(v=1){
 const room='DEMO-S',roomId='shadow-room',epoch='epoch-s';
 const state={id:roomId,cloudCode:room,meta:{formatType:'single',checkinRequired:true,stations:1},registrationRosterRevision:4,players:[{id:'a',name:'同名',checkedIn:true,registrationUid:'private'},{id:'b',name:'同名',checkedIn:false},{id:'c',name:'未報到',checkedIn:false}],matches:[]};
 const tags=v===3?{registrationFlowVersion:3,registrationFormalRevision:1}:v===2?{registrationQueueVersion:2}:{};
 const read=(sequence,seat=false)=>{
  const mirror=ctx.buildPublicMirrorFields(state),phase=ctx.computeTournamentPhase(state);
  return {room,roomId,sequence,epoch,...(v===3?{formalRevision:1}:{}),privateDoc:{...tags,tournamentPhase:phase,qrCheckinRevision:state.qrCheckinRevision,data:JSON.stringify(state)},publicDoc:{...tags,tournamentPhase:phase,qrCheckinRevision:state.qrCheckinRevision,bracketView:JSON.stringify(seat?publicProjection(state,mirror):mirror)}};
 };
 const start=()=>Object.assign(state,{startedAt:100,drawnAt:90,bracketDraw:{id:'d'},bracketSize:2,matches:[{id:'m',bracket:'SE',round:0,indexInRound:0,station:1,a:{playerId:'a'},b:{playerId:'b'},scoreA:0,scoreB:0,completed:false}]});
 return {state,read,start,room,roomId,shadow:createShadow({room,roomId,reference})};
}
for(const v of [1,2,3])test('actual legacy eligibility and public mirror shadow V'+v,()=>{
 const f=fixture(v);
 assert.equal(f.shadow.observe(f.read(0)).status,'matched');
 f.state.players[1].checkedIn=true;f.state.registrationRosterRevision++;
 assert.equal(f.shadow.observe(f.read(1)).status,'matched');
 f.start();assert.equal(f.shadow.observe(f.read(2)).status,'matched');
 f.state.matches[0].scoreA=1;assert.equal(f.shadow.observe(f.read(3,true)).status,'matched');
 Object.assign(f.state.matches[0],{scoreA:4,completed:true,winnerId:'a',loserId:'b'});Object.assign(f.state,{championId:'a',runnerUpId:'b',settlementPhase:'sync-pending'});
 assert.equal(f.shadow.observe(f.read(4,true)).status,'matched');
 Object.assign(f.state,{completedAt:200,archivedAt:210,archiveStatus:'completed',settlementPhase:'completed'});
 assert.equal(f.shadow.observe(f.read(5)).status,'matched');
 assert.deepEqual(f.shadow.report(),{compared:6,matched:6,divergent:0,unavailable:0,reasons:{}});
 assert(!JSON.stringify(f.shadow.report()).includes('private'));
});
test('shadow reports a mirror gap and does not replace the primary source',()=>{
 const f=fixture(),input=f.read(0),before=structuredClone(input);assert.equal(f.shadow.observe(input).status,'matched');assert.deepEqual(input,before);
 f.state.players[1].checkedIn=true;f.state.registrationRosterRevision++;
 const x=f.read(1),mirror=JSON.parse(x.publicDoc.bracketView);mirror.players[1].checkedIn=false;x.publicDoc.bracketView=JSON.stringify(mirror);
 assert.deepEqual(f.shadow.observe(x),{status:'unavailable',reasons:['roster-mirror-conflict']});
 assert.equal(f.shadow.observe(f.read(1)).status,'matched');
});
test('shadow exposes normal start fence increment as unresolved integration contract, not primary denial',()=>{
 const f=fixture();Object.assign(f.state,{qrCheckinManaged:true,qrCheckinRevision:2});f.state.players[1].checkedIn=true;
 const initial=f.read(0);initial.privateDoc.qrCheckinManaged=true;assert.equal(f.shadow.observe(initial).status,'matched');
 advance(initial.privateDoc,f.state);f.start();
 const x=f.read(1),before=structuredClone(x);
 assert.deepEqual(f.shadow.observe(x),{status:'unavailable',reasons:['review-required']});
 assert.equal(ctx.computeTournamentPhase(f.state),'live');assert.deepEqual(x,before);
});
test('comparison distinguishes reference disagreement, unavailable inputs and matched reads',()=>{
 const f=fixture();
 const shadow=createShadow({room:f.room,roomId:f.roomId,reference:s=>({...reference(s),eligible:[]})});
 assert.deepEqual(shadow.observe(f.read(0)),{status:'divergent',reasons:['eligible-ids']});
 assert.deepEqual(shadow.observe({...f.read(1),room:'different'}),{status:'unavailable',reasons:['room-conflict']});
 assert.equal(shadow.report().matched,0);assert.equal(shadow.report().divergent,1);
 const input=f.read(2),before=structuredClone(input);
 const broken=createShadow({room:f.room,roomId:f.roomId,reference:()=>{throw Error('private diagnostic');}});
 assert.deepEqual(broken.observe(input),{status:'unavailable',reasons:['reference-or-source-error']});
 assert.deepEqual(input,before);assert(!JSON.stringify(broken.report()).includes('private diagnostic'));
});
