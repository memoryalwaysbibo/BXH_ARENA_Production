'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createProjection}=require('./projection.cjs');
const rows=[{id:'a',name:'同名',status:'confirmed',checkedIn:true,privateProfile:'not projected'},{id:'b',name:'同名',status:'confirmed',checkedIn:true},{id:'c',name:'候補',status:'waitlist',checkedIn:true},{id:'d',name:'審核',status:'pending',checkedIn:true},{id:'e',name:'未報到',status:'confirmed',checkedIn:false}];
const roster=(v=1,revision=1)=>({room:'DEMO-A',confirmed:true,snapshot:{registrationVersion:v,revision,checkinRequired:true,players:rows}});
const start={room:'DEMO-A',confirmed:true,rosterRevision:1,drawVersion:'draw-1',epoch:'epoch-1',entrants:[{id:'a'},{id:'b'}],matches:[{id:'m1'}]};
const score={room:'DEMO-A',confirmed:true,epoch:'epoch-1',drawVersion:'draw-1',matchId:'m1',revision:1,scoreA:1,scoreB:0};
for(const version of [1,2,3])test('V'+version+' source projection keeps only confirmed eligible IDs and excludes private records',()=>{
 const p=createProjection('DEMO-A');assert.equal(p.roster(roster(version)),true);
 assert.deepEqual(p.view().A.eligible,[{id:'a',name:'同名'},{id:'b',name:'同名'}]);assert(!JSON.stringify(p.view()).includes('privateProfile'));
 assert.equal(p.start(start),true);assert.equal(p.view().handoff.registrationVersion,version);
});
test('A and B notifications are independent and A freezes at confirmed start',()=>{
 const p=createProjection('DEMO-A'),seen=[];p.subscribe('A',()=>seen.push('A'));p.subscribe('B',()=>seen.push('B'));
 assert.equal(p.score(score),false);assert.equal(p.roster(roster()),true);assert.equal(p.start(start),true);assert.equal(p.score(score),true);
 assert.equal(p.roster(roster(1,2)),false);assert.deepEqual(seen,['A','B','B']);assert.equal(p.view().A.revision,1);
});
test('rejects unconfirmed, stale, cross-room and mismatched handoff inputs without changing views',()=>{
 const p=createProjection('DEMO-A');assert.equal(p.roster({...roster(),confirmed:false}),false);assert.equal(p.roster(roster()),true);
 const before=p.view();for(const bad of [{...start,room:'OTHER'},{...start,confirmed:false},{...start,rosterRevision:2},{...start,entrants:[{id:'a'},{id:'c'}]}])assert.equal(p.start(bad),false);
 assert.deepEqual(p.view(),before);assert.equal(p.start(start),true);assert.equal(p.score(score),true);
 const after=p.view();for(const bad of [score,{...score,epoch:'wrong',revision:2},{...score,drawVersion:'wrong',revision:2},{...score,room:'OTHER',revision:2},{...score,confirmed:false,revision:2},{...score,matchId:'unknown',revision:2}])assert.equal(p.score(bad),false);
 assert.deepEqual(p.view(),after);
});
test('independent room subscriptions and immutable snapshots',()=>{
 const a=createProjection('DEMO-A'),b=createProjection('DEMO-B');let notices=0;
 b.subscribe('A',()=>notices++);a.subscribe('A',x=>{x.rows[0].name='mutated'});
 assert.equal(a.roster(roster()),true);assert.equal(notices,0);assert.equal(a.view().A.rows[0].name,'同名');
 assert.throws(()=>a.roster({...roster(1,2),snapshot:{...roster(1,2).snapshot,players:[rows[0],rows[0]]}}),/invalid-identities/);
});
test('scoped A and B events do not resend unrelated snapshot data or accept gaps',()=>{
 const p=createProjection('DEMO-A'),a=[],b=[];p.subscribe('A',x=>a.push(x));p.subscribe('B',x=>b.push(x));
 p.roster(roster(3));
 const row={id:'e',name:'未報到',status:'confirmed',checkedIn:true,privateProfile:'excluded'};
 assert.equal(p.participant({room:'DEMO-A',confirmed:true,registrationVersion:3,revision:3,row}),false);
 assert.equal(p.participant({room:'DEMO-A',confirmed:true,registrationVersion:3,revision:2,row}),true);
 assert.deepEqual(a[1],{kind:'participant',revision:2,row:{id:'e',name:'未報到',status:'confirmed',checkedIn:true}});
 assert.equal(b.length,0);
 assert.equal(p.start({...start,rosterRevision:2,entrants:[...start.entrants,{id:'e'}]}),true);
 assert.equal(p.score(score),true);assert.deepEqual(b[1],{kind:'score',epoch:'epoch-1',drawVersion:'draw-1',matchId:'m1',score:{revision:1,scoreA:1,scoreB:0}});
 assert.equal(a.length,2);
});
test('version migration and listener lifetime are not implicit',()=>{
 const p=createProjection('DEMO-A');let seen=0;const stop=p.subscribe('A',()=>seen++);
 assert.equal(p.roster(roster(1)),true);assert.equal(p.roster(roster(3,2)),false);stop();
 assert.equal(p.roster(roster(1,2)),true);assert.equal(seen,1);
});
