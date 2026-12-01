'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createPreviewPool,previewPoolStillCurrent}=require('../modules/main-app/bracket-commit.js');
test('compact local projection contains no registration or personal records',()=>{
 const full=[{id:'a',name:'吳小明',checkedIn:true,registrationUid:'private',email:'private',checkinAt:123},{id:'b',name:'吳小明',checkedIn:true},{id:'c',name:'另一人'}];
 const before=JSON.stringify(full),pool=createPreviewPool(full,3);
 assert.deepEqual(pool.players,[{id:'a',name:'吳小明',label:'吳小明-A'},{id:'b',name:'吳小明',label:'吳小明-B'},{id:'c',name:'另一人',label:'另一人'}]);
 assert.equal(JSON.stringify(full),before);
 assert(!JSON.stringify(pool).includes('private'));
});
test('existing duplicate suffixes survive reordering or withdrawal without rewriting canonical names',()=>{
 const players=[{id:'a',name:'吳小明'},{id:'b',name:'吳小明'}],first=createPreviewPool(players,1);
 const reversed=createPreviewPool([...players].reverse(),1,first.players);
 assert.equal(reversed.players[0].label,'吳小明-B');assert.equal(reversed.players[1].label,'吳小明-A');
 assert.equal(createPreviewPool([players[1]],2,first.players).players[0].label,'吳小明-B');
});
test('literal names with suffixes do not collide with generated labels',()=>{
 const pool=createPreviewPool([{id:'a',name:'吳小明'},{id:'b',name:'吳小明'},{id:'c',name:'吳小明-A'}],1);
 assert.equal(new Set(pool.players.map(p=>p.label)).size,3);
 assert.equal(pool.players[2].label,'吳小明-A');
});
test('name and membership changes or stale revisions require new confirmation',()=>{
 const players=[{id:'a',name:'甲'},{id:'b',name:'乙'}],pool=createPreviewPool(players,1);
 assert.equal(previewPoolStillCurrent(pool,[...players].reverse(),1),true);
 assert.equal(previewPoolStillCurrent(pool,players,2),false);
 assert.equal(previewPoolStillCurrent(pool,[players[0]],1),false);
 assert.equal(previewPoolStillCurrent(pool,[{id:'a',name:'丙'},players[1]],1),false);
 assert.throws(()=>createPreviewPool([players[0],players[0]],1),/invalid-preview-identity/);
});

test('local first-round preview uses each eligible ID once without court or score records',()=>{
 const {createLocalDrawPreview}=require('../modules/main-app/bracket-commit.js');
 const pool=createPreviewPool([{id:'a',name:'甲'},{id:'b',name:'乙'},{id:'c',name:'丙'}],1),original=JSON.stringify(pool);
 const p=createLocalDrawPreview(pool,x=>x.reverse(),()=>[1,4,2,3],()=>4);
 assert.equal(p.size,4);assert.deepEqual(p.pairs.flatMap(m=>[m.a,m.b]).filter(Boolean).map(x=>x.id).sort(),['a','b','c']);
 assert.equal(JSON.stringify(pool),original);assert(!JSON.stringify(p).includes('court'));assert(!JSON.stringify(p).includes('score'));
});

test('preview modal reopens locally, retains authority boundaries and leaves official state untouched',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const core=fs.readFileSync('modules/main-app/core.js','utf8');
 const source=core.slice(core.indexOf('let compactDrawPreviewContext=null;'),core.indexOf('function bracketDrawButtonHtml(){'));
 const state={id:'r',cloudCode:'TEST',registrationRosterRevision:1,meta:{formatType:'single',battleMode:'individual'},players:[{id:'a',name:'吳小明'},{id:'b',name:'吳小明'}],matches:[]};
 let actor='staff',allowed=true;
 const modals=[],notices=[],ctx={state,window:{BXHBracketCommit:require('../modules/main-app/bracket-commit.js')},firebaseUser:{uid:'staff'},
  currentAuthUid:()=>actor,canOperateCurrentTournament:()=>allowed,bracketCommitBlocked:()=>false,entryRosterValid:()=>true,eligiblePlayers:()=>state.players,
  shuffle:x=>x.reverse(),seedOrder:()=>[1,2],nextPow2:()=>2,esc:x=>String(x).replace(/</g,'&lt;'),openModal:m=>modals.push(m),showToast:t=>notices.push(t)};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 const before=JSON.stringify(state);ctx.openCompactDrawPreview();assert.match(modals[0].message,/吳小明-B ／ 吳小明-A/);
 modals[0].onConfirm();assert.equal(modals.length,2);assert.equal(JSON.stringify(state),before);
 actor='other';modals[1].onConfirm();assert.equal(modals.length,2);
 allowed=false;ctx.openCompactDrawPreview();assert.equal(modals.length,2);
});

test('preview includes every round through the final and carries byes without inventing results',()=>{
 const {createLocalDrawPreview}=require('../modules/main-app/bracket-commit.js');
 const pool=createPreviewPool([{id:'a',name:'甲'},{id:'b',name:'乙'},{id:'c',name:'丙'}],1);
 const p=createLocalDrawPreview(pool,x=>x,()=>[1,4,2,3],()=>4);
 assert.deepEqual(p.rounds.map(r=>r.length),[2,1]);
 assert.deepEqual(p.rounds[1][0].a,{kind:'player',id:'a',label:'甲'});
 assert.deepEqual(p.rounds[1][0].b,{kind:'winner',round:1,position:2,label:'第 1 輪第 2 場勝者'});
 assert(!JSON.stringify(p).includes('winnerId'));
});

test('preview cloud readback confirms matching eligible identities but rejects stale or unconfirmed state',()=>{
 const {checkPreviewReadback}=require('../modules/main-app/bracket-commit.js');
 const local={id:'r',registrationRosterRevision:1,meta:{checkinRequired:true},players:[{id:'a',name:'甲',checkedIn:true},{id:'b',name:'乙',checkedIn:true},{id:'c',name:'丙',checkedIn:false}]};
 const pool=createPreviewPool(local.players.slice(0,2),1),remote=structuredClone(local);
 const pair={ok:true,data:remote,publicData:structuredClone(remote)};
 assert.equal(checkPreviewReadback(pool,local,pair),'matched');
 pair.publicData.players[0].checkedIn=false;
 assert.equal(checkPreviewReadback(pool,local,pair),'cloud-readback-unconfirmed');
 pair.data.players[0].checkedIn=false;
 assert.equal(checkPreviewReadback(pool,local,pair),'preview-roster-changed');
 assert.equal(checkPreviewReadback(pool,local,{ok:false}),'cloud-readback-unconfirmed');
});

test('cloud preview inspection only reads and ignores a late response after account changes',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const core=fs.readFileSync('modules/main-app/core.js','utf8');
 const source=core.slice(core.indexOf('let compactDrawPreviewContext=null;'),core.indexOf('function bracketDrawButtonHtml(){'));
 const state={id:'r',cloudCode:'TEST',registrationRosterRevision:1,meta:{formatType:'single',battleMode:'individual'},players:[{id:'a',name:'甲'},{id:'b',name:'乙'}],matches:[]};
 let actor='staff',resolve,reads=0;const notices=[];
 const ctx={state,window:{BXHBracketCommit:require('../modules/main-app/bracket-commit.js'),cloudSync:{readBracketFromServer:()=>{reads++;return new Promise(r=>resolve=r)}}},
  firebaseUser:{uid:'staff'},currentAuthUid:()=>actor,canOperateCurrentTournament:()=>true,bracketCommitBlocked:()=>false,entryRosterValid:()=>true,eligiblePlayers:()=>state.players,
  shuffle:x=>x,seedOrder:()=>[1,2],nextPow2:()=>2,esc:String,openModal(){},showToast:t=>notices.push(t)};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 const before=JSON.stringify(state);ctx.openCompactDrawPreview();const pending=ctx.checkCompactDrawPreview();
 actor='other';resolve({ok:true,data:state,publicData:state});await pending;
 assert.equal(reads,1);assert.equal(notices.length,0);assert.equal(JSON.stringify(state),before);
});

test('actual preview UI handles 166 players and twenty local draws with zero cloud reads or writes',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const core=fs.readFileSync('modules/main-app/core.js','utf8');
 const source=core.slice(core.indexOf('let compactDrawPreviewContext=null;'),core.indexOf('function bracketDrawButtonHtml(){'));
 const players=Array.from({length:166},(_,i)=>({id:'p'+i,name:i<2?'同名選手':'合成選手 '+i,checkedIn:true}));
 const state={id:'r',cloudCode:'TEST',registrationRosterRevision:1,meta:{formatType:'single',battleMode:'individual',checkinRequired:true},players,matches:[]};
 let reads=0,writes=0,modal;const notices=[];
 const ctx={state,window:{BXHBracketCommit:require('../modules/main-app/bracket-commit.js'),cloudSync:{
  readBracketFromServer:async()=>{reads++;return {ok:true,data:state,publicData:state}},
  pushUpdate:()=>{writes++;assert.fail('preview must not write')},commitRegistrationLifecycle:()=>{writes++;assert.fail('preview must not start')}}},
  firebaseUser:{uid:'staff'},currentAuthUid:()=>'staff',canOperateCurrentTournament:()=>true,bracketCommitBlocked:()=>false,entryRosterValid:()=>true,eligiblePlayers:()=>state.players,
  esc:String,openModal:m=>{modal=m},showToast:t=>notices.push(t)};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('modules/main-app/match-utils.js','utf8'),ctx);
 Object.assign(ctx,ctx.window.BXHMatchUtils);
 vm.runInContext(core.slice(core.indexOf('function shuffle(arr){'),core.indexOf('function getMatch(id)'))+'\n'+source,ctx);
 const before=JSON.stringify(state);ctx.openCompactDrawPreview();
 for(let i=0;i<20;i++){
  const value=vm.runInContext('compactDrawPreviewContext',ctx);
  const ids=value.preview.pairs.flatMap(m=>[m.a?.id,m.b?.id]).filter(Boolean);
  assert.equal(ids.length,166);assert.equal(new Set(ids).size,166);
  assert.equal(value.preview.rounds.length,8);
  if(i<19)modal.onConfirm();
 }
 assert.equal(reads,0);assert.equal(writes,0);assert.equal(JSON.stringify(state),before);
 await ctx.checkCompactDrawPreview();assert.equal(reads,1);assert.equal(writes,0);assert.match(notices.at(-1),/尚未正式儲存或開賽/);
});
