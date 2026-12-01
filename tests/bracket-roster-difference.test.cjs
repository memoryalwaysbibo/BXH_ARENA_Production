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
 assert.equal(sendCount,1);assert.equal(applied,0);
 assert.equal(c.blocked(),true);
 assert.equal(c.status().pending,false);
 assert.equal(c.status().difference.onlyCloud.names[0],'乙');
 assert.equal(c.status().error,'registration-roster-stale');
 assert.equal(c.status().canDiscard,true);
 assert.equal(await c.begin(),false);
 assert.equal(await c.discard(),true);
 assert.equal(applied,1);assert.equal(sendCount,1);assert.equal(c.blocked(),false);
});

test('compares same-name players by ID, shows all differences and waitlist changes',()=>{
 const same=Array.from({length:12},(_,i)=>({id:'l'+i,name:'同名'}));
 const local={...state(same),waitlistPlayers:[{id:'w1',name:'候補甲'}]};
 const cloud={...state([{id:'l1',name:'同名'},{id:'c1',name:'同名'}]),waitlistPlayers:[{id:'w2',name:'候補乙'}]};
 const d=rosterDifference(local,cloud);
 assert.equal(d.onlyLocal.count,11);assert.equal(d.onlyLocal.names.length,8);assert.equal(d.onlyLocal.rows.length,11);
 assert.equal(d.onlyLocal.rows[0].localPosition,1);assert.equal(d.onlyCloud.rows[0].cloudPosition,2);
 assert.deepEqual(d.waitlist.onlyCloud.names,['候補乙']);assert.deepEqual(d.waitlist.onlyLocal.names,['候補甲']);
 assert(!JSON.stringify(d).includes('l0'));
});
test('missing or duplicate IDs are surfaced as uncertain rather than matched by name',()=>{
 const local=state([{name:'甲'},{id:'b',name:'乙'},{id:'b',name:'丙'}]);
 const d=rosterDifference(local,state([{id:'b',name:'乙'}]));
 assert.equal(d.localCount,3);assert.equal(d.identityUncertain,true);
});

test('management notice expands full differences without triggering any write',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync('modules/main-app/core.js','utf8');
 const fn=source.slice(source.indexOf('function bracketCommitStatusHtml('),source.indexOf('function bracketDrawButtonHtml('));
 const local=state(Array.from({length:10},(_,i)=>({id:'local-'+i,name:'現場'+i}))),cloud=state([{id:'remote',name:'遠端選手'}]);
 const difference=rosterDifference(local,cloud);
 const ctx={state:local,appPhase:'app',bracketRosterUpdateHtml:()=>'',bracketCommitController:()=>({status:()=>({pending:true,busy:false,result:'failed',error:'registration-roster-stale',canDiscard:true,difference})}),esc:x=>String(x),canOfferAdminOperationalOverride:()=>false};
 vm.createContext(ctx);vm.runInContext(fn,ctx);
 const html=ctx.bracketCommitStatusHtml();
 assert.match(html,/現場與雲端資料差異/);assert.match(html,/展開完整差異/);assert.match(html,/現場9（現場 10／雲端 —）/);
 assert.match(html,/維持雲端資料/);assert(!html.includes('local-9'));
});

test('choosing the cloud roster asks before read-only discard and checks the room and actor again',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const core=fs.readFileSync('modules/main-app/core.js','utf8');
 const fn=core.slice(core.indexOf('function formatRosterDecisionSummary('),core.indexOf('function bracketDrawButtonHtml('));
 const local=state([{id:'local',name:'甲'}]),cloud=state([{id:'cloud',name:'乙'}]);
 let count=0,actor='staff';const modals=[];const controller={status:()=>({busy:false,canDiscard:true,difference:rosterDifference(local,cloud)}),discard:async()=>{count++;}};
 const ctx={state:local,bracketCommitController:()=>controller,currentAuthUid:()=>actor,openModal:m=>modals.push(m)};
 vm.createContext(ctx);vm.runInContext(fn,ctx);ctx.confirmBracketCloudRosterChoice();assert.equal(count,0);assert.match(modals[0].message,/不會提交現場名單/);
 actor='different';await modals[0].onConfirm();assert.equal(count,0);actor='staff';ctx.confirmBracketCloudRosterChoice();await modals[1].onConfirm();assert.equal(count,1);
});

test('cloud choice requires another confirmation when roster identity changes despite matching names',async()=>{
 let local=state([{id:'local',name:'甲'}]),cloud=state([{id:'first',name:'同名'}]),applied=0,writes=0;
 const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 const c=createServer({key:'changed',code:'BXH-TEST',roomId:'room-1',storage,current:()=>true,state:()=>local,operationId:()=> 'op',
  send:async()=>{writes++;throw Object.assign(Error('roster-stale'),{code:'functions/failed-precondition',details:{reason:'registration-roster-stale'}});},
  read:async()=>({ok:true,data:cloud,publicData:cloud}),apply:x=>{local=x;applied++;},changed:()=>{},success:()=>assert.fail('unexpected success')});
 assert.equal(await c.begin(),false);
 cloud=state([{id:'second',name:'同名'}]);
 assert.equal(await c.discard(),false);assert.equal(applied,0);assert.equal(c.blocked(),true);
 assert.equal(await c.discard(),true);assert.equal(applied,1);assert.equal(writes,1);
});

test('cloud roster choice never applies a private roster while the public confirmed roster is stale',async()=>{
 let local=state([{id:'local',name:'甲'}]),cloud=state([{id:'cloud',name:'乙'}],2),pub=state([{id:'cloud',name:'乙'}],1),applied=0;
 const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 const c=createServer({key:'mirror',code:'BXH-TEST',roomId:'room-1',storage,current:()=>true,state:()=>local,operationId:()=> 'op',
  send:async()=>{throw Object.assign(Error('roster-stale'),{code:'functions/failed-precondition',details:{reason:'registration-roster-stale'}});},
  read:async()=>({ok:true,data:cloud,publicData:pub}),apply:x=>{local=x;applied++;},changed:()=>{},success:()=>assert.fail('unexpected success')});
 assert.equal(await c.begin(),false);
 assert.equal(await c.discard(),false);assert.equal(applied,0);assert.equal(c.blocked(),true);
 assert.equal(c.status().error,'cloud-readback-unconfirmed');
 pub=state([{id:'cloud',name:'乙'}],2);
 assert.equal(await c.discard(),true);assert.equal(applied,1);
});

test('pre-draw roster review is read-only and stops submission until the operator chooses cloud',async()=>{
 let local=state([{id:'local',name:'甲'}]),cloud=state([{id:'cloud',name:'乙'}]),reads=0,writes=0,applied=0;
 const c=createServer({key:'pre-draw',code:'BXH-TEST',roomId:'room-1',current:()=>true,state:()=>local,
  read:async()=>{reads++;return {ok:true,data:cloud,publicData:cloud};},send:async()=>{writes++;},apply:x=>{local=x;applied++;},changed:()=>{}});
 assert.equal(await c.reviewRoster(),false);assert.equal(reads,1);assert.equal(writes,0);assert.equal(applied,0);
 assert.equal(c.status().canDiscard,true);assert.equal(await c.begin(),false);
 assert.equal(await c.discard(),true);assert.equal(applied,1);assert.equal(writes,0);
 assert.equal(await c.reviewRoster(),true);assert.equal(c.blocked(),false);
});

test('ordinary draw preflight preserves the onsite roster until a consistent cloud choice',async()=>{
 const {create}=require('../modules/main-app/bracket-commit.js');
 let local=state([{id:'local',name:'甲'}]),cloud=state([{id:'cloud',name:'乙'}],2),applied=0,writes=0;
 const c=create({key:'ordinary-review',current:()=>true,cloud:()=>true,state:()=>local,
  read:async()=>({ok:true,data:cloud,publicData:cloud}),write:async()=>{writes++;},generate:()=>assert.fail('unexpected draw'),
  apply:x=>{local=x;applied++;},changed:()=>{}});
 assert.equal(await c.reviewRoster(),false);assert.equal(c.blocked(),true);assert.equal(applied,0);
 assert.equal(await c.begin(),false);assert.equal(c.status().canDiscard,true);
 assert.equal(await c.discard(),true);assert.equal(applied,1);assert.equal(writes,0);assert.equal(c.blocked(),false);
 assert.equal(await c.reviewRoster(),true);
});

for(const mode of ['ordinary','server'])test(mode+' refresh after normal roster management unlocks only after readback agrees',async()=>{
 const api=require('../modules/main-app/bracket-commit.js');
 let local=state([{id:'onsite',name:'甲'}]),cloud=state([{id:'cloud',name:'乙'}]),pub=cloud,reads=0,applied=0;
 const common={key:'refresh-'+mode,code:'BXH-TEST',roomId:'room-1',current:()=>true,state:()=>local,cloud:()=>true,
  read:async()=>{reads++;return {ok:true,data:cloud,publicData:pub};},send:()=>assert.fail('write'),write:()=>assert.fail('write'),
  apply:()=>{applied++;},changed:()=>{}};
 const c=mode==='server'?api.createServer(common):api.create(common);
 assert.equal(await c.reviewRoster(),false);assert.equal(c.blocked(),true);
 cloud=state([{id:'onsite',name:'甲'}]);
 assert.equal(await c.refreshRoster(),false);assert.equal(c.blocked(),true);
 pub=cloud;
 assert.equal(await c.refreshRoster(),true);assert.equal(c.blocked(),false);assert.equal(applied,0);assert.equal(reads,3);
});

test('onsite decision note is local only and records intent without submitting or opening a draw',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const core=fs.readFileSync('modules/main-app/core.js','utf8');
 const source=core.slice(core.indexOf('function formatRosterDecisionSummary('),core.indexOf('function bracketDrawButtonHtml('));
 const local=state([{id:'local',name:'吳小明'}]),cloud=state([{id:'cloud',name:'乙'}]),diff=rosterDifference(local,cloud);
 const modals=[],saved=new Map();
 let actor='staff';
 const controller={status:()=>({busy:false,difference:diff}),discard:()=>assert.fail('unexpected cloud apply'),submit:()=>assert.fail('unexpected submit')};
 const ctx={state:local,appPhase:'app',activeTab:'bracket',peopleRosterSection:'bracket',currentAuthUid:()=>actor,
  bracketCommitController:()=>controller,render(){},openModal:m=>modals.push(m),document:{getElementById:()=>({value:'現場核對'})},
  window:{sessionStorage:{setItem:(k,v)=>saved.set(k,JSON.parse(v))}}};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 ctx.confirmBracketOnsiteRosterReview();assert.match(modals[0].message,/吳小明/);assert.equal(saved.size,0);
 actor='other';modals[0].onConfirm();assert.equal(saved.size,0);
 actor='staff';ctx.confirmBracketOnsiteRosterReview();modals[1].onConfirm();
 const note=[...saved.values()][0];assert.equal(note.choice,'onsite-review');assert.equal(note.reason,'現場核對');assert.equal(note.status,'local-note-only');assert.equal(note.actor,'staff');
 assert.equal(ctx.activeTab,'people');assert.equal(ctx.state,local);
});
