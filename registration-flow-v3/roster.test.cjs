'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {project} = require('./roster.cjs');
const empty = {meta:{checkinRequired:true},players:[],matches:[]};
const room = {data:JSON.stringify(empty)};
const publicRoom = {bracketView:JSON.stringify(empty)};
const candidate = {registrationId:'playerA',uid:'playerA',displayName:'選手 A',phone:'private',status:'pending_review'};
test('holds never appear in either formal roster, approval does',()=>{
 const held = project(room,publicRoom,[candidate],1);
 assert.equal(JSON.parse(held.privatePatch.data).players.length,0);
 assert.equal(JSON.parse(held.publicPatch.bracketView).players.length,0);
 const approved = project(room,publicRoom,[{...candidate,status:'confirmed'}],2);
 const privatePlayer = JSON.parse(approved.privatePatch.data).players[0];
 assert.equal(privatePlayer.registrationId,'playerA');
 const publicPlayer = JSON.parse(approved.publicPatch.bracketView).players[0];
 assert.deepEqual(publicPlayer,{id:'online_playerA',name:'選手 A',checkedIn:false});
});
test('a cancelled confirmation is removed from both rosters',()=>{
 const approved = project(room,publicRoom,[{...candidate,status:'confirmed'}],2);
 const cancelled = project(approved.privatePatch,approved.publicPatch,[{...candidate,status:'cancelled'}],3);
 assert.deepEqual(JSON.parse(cancelled.privatePatch.data).players,[]);
 assert.deepEqual(JSON.parse(cancelled.publicPatch.bracketView).players,[]);
});
test('existing brackets and unsupported roster types are not overwritten',()=>{
 assert.throws(()=>project({...room,data:JSON.stringify({...empty,matches:[{}]})},publicRoom,[],1),/bracket-locked/);
 assert.throws(()=>project({...room,data:JSON.stringify({...empty,players:[{source:'onsite'}]})},publicRoom,[],1),/registration-mode-not-supported/);
});

test('approved team rows expand into private and public team rosters',()=>{
 const state={...empty,meta:{battleMode:'team',teamSize:3,checkinRequired:true},teams:[]};
 const r={battleMode:'team',data:JSON.stringify(state)},p={battleMode:'team',bracketView:JSON.stringify(state)};
 const row={...candidate,status:'confirmed',registrationKind:'team',teamId:'team_A',teamName:'Alpha',captainUid:'playerA',teamMembers:['A','B','C'].map((name,i)=>({name,slot:i+1,playerId:'team_A_m'+(i+1)}))};
 const approved=project(r,p,[row],2);
 const a=JSON.parse(approved.privatePatch.data),b=JSON.parse(approved.publicPatch.bracketView);
 assert.equal(a.players.length,3);assert.equal(a.teams.length,1);assert.equal(b.players.length,3);assert.equal(b.teams.length,1);
 assert.equal('captainUid' in b.teams[0],false);
 const removed=project({...r,...approved.privatePatch},{...p,...approved.publicPatch},[],3);
 assert.equal(JSON.parse(removed.privatePatch.data).teams.length,0);
});
