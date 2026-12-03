'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {adaptReadback,adaptStartedReadback}=require('./source-adapter.cjs');
const {createProjection}=require('./projection.cjs');
const {project}=require('../../registration-flow-v3/roster.cjs');
const {publicPlayers}=require('../../qr-checkin/backend/overlays/registration-roster-core.js');
function fixture(v=1,started=false){
 const state={id:'demo-room',cloudCode:'DEMO-A',meta:{checkinRequired:true,formatType:'single'},players:[{id:'a',name:'同名',checkedIn:true,registrationUid:'private'},{id:'b',name:'同名',checkedIn:true},{id:'c',name:'未報到',checkedIn:false}],waitlistPlayers:[{id:'w',name:'備取',checkedIn:true}],registrationRosterRevision:4,matches:[]};
 const mirror={...state,players:publicPlayers(state.players),waitlistPlayers:undefined};delete mirror.cloudCode;delete mirror.id;
 if(started){Object.assign(state,{startedAt:100,bracketSize:2,drawnAt:90,bracketDraw:{id:'d1',actorUid:'private'},matches:[{id:'m1',bracket:'SE',round:0,indexInRound:0,a:{playerId:'a'},b:{playerId:'b'},completed:false}]});Object.assign(mirror,{startedAt:100,bracketSize:2,drawnAt:90,matches:structuredClone(state.matches)});}
 const tags=v===2?{registrationQueueVersion:2}:v===3?{registrationFlowVersion:3,registrationFormalRevision:6}:{};
 return {room:'DEMO-A',roomId:'demo-room',...(v===3?{formalRevision:6}:{}),privateDoc:{...tags,tournamentPhase:started?'live':'waiting',data:JSON.stringify(state)},publicDoc:{...tags,tournamentPhase:started?'live':'waiting',bracketView:JSON.stringify(mirror)}};
}
for(const v of [1,2,3])test('normalized readback and confirmed handoff V'+v,()=>{
 const input=fixture(v,true),result=adaptStartedReadback(input,'epoch-1');
 assert.equal(result.ok,true);assert.equal(result.roster.registrationVersion,v);assert.equal(result.coverage,'runtime-confirmed-and-waitlist-shadow');
 assert.deepEqual(result.handoff.entrants,[{id:'a'},{id:'b'}]);assert(!JSON.stringify(result).includes('private'));
 const view=createProjection(input.room);assert(view.roster({room:input.room,confirmed:true,snapshot:result.roster}));
 assert(view.start({...result.handoff,confirmed:true}));assert.equal(view.view().handoff.drawVersion,'d1');
});
test('actual V3 roster projector excludes holds and the adapter does not infer complete registration rows',()=>{
 const state={id:'demo-room',meta:{checkinRequired:true},players:[],matches:[]};
 const room={registrationFlowVersion:3,registrationFormalRevision:1,data:JSON.stringify(state)};
 const pub={registrationFlowVersion:3,registrationFormalRevision:1,bracketView:JSON.stringify(state)};
 const p=project(room,pub,[{registrationId:'r1',uid:'u1',displayName:'選手',status:'confirmed'},{registrationId:'r2',uid:'u2',displayName:'待審核',status:'pending_review'}],1);
 const result=adaptReadback({room:'DEMO-A',roomId:'demo-room',formalRevision:1,privateDoc:{...room,...p.privatePatch},publicDoc:{...pub,...p.publicPatch}});
 assert.equal(result.ok,true);assert.equal(result.snapshot.rows.length,1);assert.equal(result.snapshot.eligible.length,0);
 assert(!JSON.stringify(result).includes('待審核'));assert(!JSON.stringify(result).includes('u1'));
});
test('paired version and roster readback reject inconsistent source without accepting it as authority',()=>{
 const x=fixture(3,true);x.publicDoc.registrationFormalRevision++;
 assert.equal(adaptReadback(x).reason,'formal-version-conflict');
 const y=fixture(2,true);y.publicDoc.registrationQueueVersion=1;assert.equal(adaptReadback(y).reason,'version-conflict');
 const z=fixture();const m=JSON.parse(z.publicDoc.bracketView);m.players[0].checkedIn=false;z.publicDoc.bracketView=JSON.stringify(m);
 assert.equal(adaptReadback(z).reason,'roster-mirror-conflict');
});
test('handoff rejects stale pairing, unknown epoch, or changed participants',()=>{
 assert.equal(adaptStartedReadback(fixture(), 'epoch').reason,'start-unconfirmed');
 assert.equal(adaptStartedReadback(fixture(1,true), '').reason,'start-unconfirmed');
 const x=fixture(1,true),m=JSON.parse(x.publicDoc.bracketView);m.matches[0].a.playerId='c';x.publicDoc.bracketView=JSON.stringify(m);
 assert.equal(adaptStartedReadback(x,'epoch').reason,'pairing-mirror-conflict');
});
test('unsupported modes and bucket roots fail closed rather than select another source',()=>{
 const x=fixture();x.privateDoc.scoreStorage={schema:'bucket'};assert.equal(adaptReadback(x).reason,'unsupported-format');
 const y=fixture();const a=JSON.parse(y.privateDoc.data);a.meta.battleMode='team';y.privateDoc.data=JSON.stringify(a);
 assert.equal(adaptReadback(y).reason,'unsupported-format');
});
test('missing canonical revision, mismatched QR version and malformed matches reject readback',()=>{
 const x=fixture(3,true);delete x.formalRevision;assert.equal(adaptReadback(x).reason,'formal-version-conflict');
 const y=fixture(1,true);y.privateDoc.qrCheckinRevision=2;y.publicDoc.qrCheckinRevision=1;assert.equal(adaptReadback(y).reason,'checkin-version-conflict');
 const z=fixture(2,true);z.privateDoc.registrationFlowVersion=99;assert.equal(adaptReadback(z).reason,'version-conflict');
 const q=fixture(1,true),m=JSON.parse(q.publicDoc.bracketView);m.matches=[null];q.publicDoc.bracketView=JSON.stringify(m);
 assert.equal(adaptStartedReadback(q,'epoch').reason,'pairing-mirror-conflict');
});
