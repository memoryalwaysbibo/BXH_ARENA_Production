'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {rosterDifference,createServer}=require('../modules/main-app/bracket-commit.js');
const state=(players,revision=1)=>({id:'room-1',cloudCode:'BXH-TEST',players,registrationRosterRevision:revision,matches:[],meta:{formatType:'single',battleMode:'individual'}});
test('reports individual cloud additions, removals, check-in changes and revisions without guessing from counts',()=>{
 const local=state([{id:'a',name:'甲',checkedIn:false},{id:'b',name:'乙',checkedIn:true}],1);
 const cloud=state([{id:'a',name:'甲',checkedIn:true},{id:'c',name:'丙',checkedIn:true}],2);
 const d=rosterDifference(local,cloud);
 assert.deepEqual([d.localCount,d.cloudCount,d.onlyCloud.names,d.onlyLocal.names,d.checkin.names],[2,2,['丙'],['乙'],['甲']]);
 assert.deepEqual(d.revisions,[{field:'registrationRosterRevision',local:1,cloud:2}]);
 assert.equal(rosterDifference(local,structuredClone(local)),null);
});
test('server draw rejection reads cloud roster and explains differences without resubmitting',async()=>{
 let local=state([{id:'a',name:'甲',checkedIn:true}],1),sendCount=0,applied=0;
 const cloud=state([{id:'a',name:'甲',checkedIn:true},{id:'b',name:'乙',checkedIn:true}],2);
 const saved=new Map(),storage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
 const c=createServer({key:'test',code:'BXH-TEST',roomId:'room-1',storage,current:()=>true,state:()=>local,
  operationId:()=> '00000000-0000-4000-8000-000000000001',send:async()=>{sendCount++;throw Object.assign(Error('roster-stale'),{code:'functions/failed-precondition',details:{reason:'registration-roster-stale'}});},
  read:async()=>({ok:true,data:cloud,publicData:cloud}),apply:x=>{local=x;applied++;},changed:()=>{},success:()=>{throw Error('unexpected success');}});
 assert.equal(await c.begin(),false);
 assert.equal(sendCount,1);assert.equal(applied,1);
 assert.equal(c.status().pending,false);
 assert.equal(c.status().difference.onlyCloud.names[0],'乙');
 assert.equal(c.status().error,'registration-roster-stale');
});
test('detailed diff separates same-name players, waitlist status, pairing, court and score using IDs only',()=>{
 const local=state([{id:'a',name:'同名',playerNo:'01',gameId:'one',checkedIn:true},{id:'b',name:'同名',playerNo:'02',gameId:'two',checkedIn:false}]);
 local.waitlistPlayers=[{id:'c',name:'同名',playerNo:'03',gameId:'three'}];local.updatedAt=10;local.matches=[{id:'m',round:0,a:{playerId:'a'},b:{playerId:'b'},station:1,scoreA:0,scoreB:0}];local.courtAssignments={court1:{currentMatchId:'m'}};
 const cloud=structuredClone(local);cloud.players=[local.players[0],{...local.waitlistPlayers[0],checkedIn:true}];cloud.waitlistPlayers=[local.players[1]];cloud.updatedAt=11;cloud.matches[0].b.playerId='c';cloud.matches[0].station=2;cloud.matches[0].scoreA=2;cloud.courtAssignments={court2:{currentMatchId:'m'}};
 const d=rosterDifference(local,cloud).details;assert.deepEqual(d.players.map(x=>x.id).sort(),['b','c']);assert.equal(d.players.find(x=>x.id==='b').cloud.rosterStatus,'waitlist');assert.equal(d.players.find(x=>x.id==='c').cloud.gameId,'three');assert.equal(d.pairings[0].cloud.b,'c');assert.equal(d.dispatch[0].cloud.station,2);assert.equal(d.courts.length,2);assert.equal(d.results[0].cloud.scoreA,2);assert.deepEqual(d.updatedAt,{local:10,cloud:11});
 const duplicate=structuredClone(local);duplicate.players.push({...duplicate.players[0]});assert.deepEqual(rosterDifference(local,duplicate).details.duplicatePlayerIds.cloud,['a']);
});
test('attendance conflict supports cloud, local and explicit per-ID merge without broad overwrite',()=>{
 const {planAttendanceResolution,detailedRoomDifference}=require('../modules/main-app/bracket-commit.js');
 const a=state([{id:'a',name:'同名',checkedIn:true},{id:'b',name:'同名',checkedIn:false}]),b=state([{id:'a',name:'同名',checkedIn:false},{id:'b',name:'同名',checkedIn:true}]);
 const d=detailedRoomDifference(a,b);assert.deepEqual(planAttendanceResolution(d,'cloud').changes,[]);assert.equal(planAttendanceResolution(d,'local').changes.length,2);assert.deepEqual(planAttendanceResolution(d,'merge',{a:'local',b:'cloud'}).changes,[{playerId:'a',expectedCheckedIn:false,checkedIn:true}]);assert.deepEqual(planAttendanceResolution(d,'merge').unresolved,['a','b']);
 b.players[1].id='different';assert(planAttendanceResolution(detailedRoomDifference(a,b),'local').unsupported.length>0);
});
test('conflict center renders grouped side-by-side identities and versions, escaping all fixture values',()=>{
 const {detailedRoomDifference,renderConflictDetails}=require('../modules/main-app/bracket-commit.js');
 const a=state([{id:'one',name:'同名',playerNo:'01',gameId:'<img src=x>',checkedIn:true},{id:'two',name:'同名',playerNo:'02',gameId:'two',checkedIn:false}]);
 const b=structuredClone(a);b.players[0].checkedIn=false;b.players[1].id='three';b.waitlistPlayers=[{id:'two',name:'同名',playerNo:'02',gameId:'two'}];
 a.matches=[{id:'match',a:{playerId:'one'},b:{playerId:'two'},station:1,scoreA:0}];b.matches=[{...a.matches[0],b:{playerId:'three'},station:2,scoreA:1}];a.updatedAt=10;b.updatedAt=20;
 const d=detailedRoomDifference(a,b),before=JSON.stringify(d),html=renderConflictDetails(d,[{field:'registrationRosterRevision',local:1,cloud:2}]);
 for(const expected of ['名單及報到（3 筆）','配對（1 筆）','動態派場（1 筆）','比分及賽果（1 筆）','版本及最後更新時間','registrationRosterRevision','&lt;img src=x&gt;','未報到','已報到','正取','備取','one','two','three','無此資料'])assert(html.includes(expected),expected);
 assert(!html.includes('<img src=x>'));assert.equal(JSON.stringify(d),before);assert(renderConflictDetails().includes('無差異'));
});
