'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {createEntry}=require('../modules/main-app/revert-match-start.js');
function fixture({remake=false,flush=true}={}){
 const snap={roomId:'room',code:'BXH-DEMO',drawId:'old',startedAt:100,actorUid:'host',status:'live'};
 let cap={...snap,verifiedRoom:true,authorized:true,scoreEvidence:remake?'recorded':'clear',remakeAuthorized:remake,remakeVerified:remake,settlementEvidence:'unsettled'};
 const data=new Map(),modals=[],calls={submit:0,preview:0,read:0,apply:0};
 const request={code:snap.code,roomId:snap.roomId,drawId:snap.drawId,startedAt:snap.startedAt,operationId:'operation-123456'};
 const receipt={ok:true,...request,oldDrawId:'old',drawId:'new',drawRevision:2,...(remake?{mode:'remake',confirmationDigest:'a'.repeat(64)}:{})};
 const success={ok:true,receipt,privateData:{id:'room',cloudCode:snap.code,startedAt:null,drawnAt:null,bracketSize:0,matches:[],rosterLocked:false,meta:{registrationStatus:'closed'},bracketDraw:{id:'new',revision:2,cancelled:true,...(remake?{remade:true}:{})}},publicData:{startedAt:null,drawnAt:null,bracketSize:0,matches:[]},privatePhase:'waiting',publicPhase:'waiting',privateRegistrationStatus:'closed',publicRegistrationStatus:'closed'};
 const ctx={key:'room',storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},current:()=>true,snapshot:()=>snap,capability:()=>cap,
 operationId:()=>request.operationId,modal:m=>modals.push(m),flush:async()=>flush,submit:async r=>{calls.submit++;assert.deepEqual(r,{...request,...(remake?{mode:'remake',confirmationDigest:'a'.repeat(64)}:{})});return {ok:true};},
 read:async()=>{calls.read++;return success;},apply:async()=>{calls.apply++;return true;},preview:async()=>{calls.preview++;return {ok:true,...request,mode:'remake',confirmationDigest:'a'.repeat(64)};}};
 return {entry:createEntry(ctx),snap,cap,modals,calls,ctx,setCap:x=>cap=x};
}
test('entry does not render or submit without bound verified capability',async()=>{
 const f=fixture();f.setCap(null);assert.equal(f.entry.html(),'');assert.equal(await f.entry.open(),false);
 f.setCap({...f.cap,actorUid:'other'});assert.equal(await f.entry.open(),false);assert.equal(f.calls.submit,0);
});
test('ordinary modal submits only after confirmation and exact readback',async()=>{
 const f=fixture();assert.match(f.entry.html(),/撤銷開賽/);await f.entry.open();assert.equal(f.calls.submit,0);
 assert.equal(f.modals[0].title,'確定撤銷開賽？');await f.modals[0].onConfirm();assert.deepEqual(f.calls,{submit:1,preview:0,read:1,apply:1});assert.equal(f.entry.blocked(),false);
});
test('stale draw and failed prior cloud flush prevent new mutation',async()=>{
 const f=fixture();await f.entry.open();f.snap.drawId='changed';await f.modals[0].onConfirm();assert.equal(f.calls.submit,0);
 const g=fixture({flush:false});await g.entry.open();await g.modals[0].onConfirm();assert.equal(g.calls.submit,0);
});
test('remake previews only after initial confirm, cancel preserves results and second confirm submits',async()=>{
 const f=fixture({remake:true});await f.entry.open();await f.modals[0].onConfirm();assert.equal(f.calls.preview,1);assert.equal(f.calls.submit,0);
 const second=f.modals[1];assert.equal(second.cancelLabel,'保留既有賽果');second.revertCancel();await second.onConfirm();assert.equal(f.calls.submit,0);
 await f.entry.open();await f.modals[2].onConfirm();await f.modals[3].onConfirm();assert.equal(f.calls.submit,1);assert.equal(f.calls.apply,1);
});
test('real roster block includes entry after unchanged live badge and no local capability fallback',()=>{
 const core=fs.readFileSync(require.resolve('../modules/main-app/core.js'),'utf8');
 assert.match(core,/比賽中"\)\+'<\/span>':''\}\$\{typeof revertMatchStartEntry==='function'\?revertMatchStartEntry\(\)\?\.html\(\)/);
 assert.match(core,/const api=window\.BXHRevertMatchStart,cloud=window\.cloudSync/);
 assert.match(core,/revertEntry\?\.status\(\)\.pending&&revertReadback!==revertEntry/);
 assert.match(core,/function peopleRosterMutationLocked\(\)\{\s*return \(typeof revertMatchStartEntry===\"function\"&&!!revertMatchStartEntry\(\)\?\.blocked\(\)\)/);
});

test('actual core integration stays dormant without adapter and does not fetch capability on render',()=>{
 const vm=require('node:vm'),core=fs.readFileSync(require.resolve('../modules/main-app/core.js'),'utf8');
 const begin=core.indexOf('let revertMatchStartContext=null'),end=core.indexOf('function bracketRosterUpdateHtml()',begin);
 const data=new Map(),state={id:'room',cloudCode:'BXH-DEMO',startedAt:100,bracketDraw:{id:'old'}};
 let reads=0,writes=0;
 const ctx={window:{BXHRevertMatchStart:require('../modules/main-app/revert-match-start.js'),cloudSync:{},sessionStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},crypto:{randomUUID:()=> 'op-1234567890123456'}},state,currentAuthUid:()=> 'host',engagementSessionEpoch:0,tournamentStatus:()=> 'live',canOperateCurrentTournament:()=>true,openModal:()=>{},flushCloudStateWrites:async()=>true,bracketCommitController:()=>({blocked:()=>false})};
 vm.createContext(ctx);vm.runInContext(core.slice(begin,end),ctx);
 assert.equal(ctx.revertMatchStartEntry(),null);assert.equal(ctx.bracketCommitBlocked(),false);assert.equal(ctx.revertMatchStartStatusHtml(),'');
 ctx.window.cloudSync.revertMatchStartV1={capability:()=>null,submit:()=>{writes++;},read:()=>{reads++;},preview:()=>{reads++;}};
 assert.equal(ctx.revertMatchStartEntry().html(),'');assert.equal(ctx.bracketCommitBlocked(),false);
 assert.equal(reads,0);assert.equal(writes,0);
});

test('callable transport binds cached capability to actor/room/draw, invalidates on submit and ignores stale reply',async()=>{
 const {createTransport}=require('../modules/main-app/revert-match-start.js');
 let snap={actorUid:'a',roomId:'r',code:'BXH-DEMO',drawId:'old',startedAt:10},resolve;
 const calls=[],adapter=createTransport({current:()=>snap,invoke:envelope=>{
  calls.push(envelope);return envelope.action==='capability'?new Promise(r=>resolve=r):Promise.resolve({ok:true});
 }});
 assert.equal(adapter.capability(snap),null);assert.equal(calls.length,0);
 const pending=adapter.refresh(snap);assert.deepEqual(calls[0],{action:'capability',payload:{roomId:'r',code:'BXH-DEMO',drawId:'old',startedAt:10}});
 const old=snap;snap={...snap,actorUid:'b'};resolve({ok:true,...old,verifiedRoom:true,authorized:true});assert.equal(await pending,null);assert.equal(adapter.capability(snap),null);
 const next=adapter.refresh(snap);resolve({ok:true,...snap,verifiedRoom:true,authorized:true});assert.equal((await next).authorized,true);
 assert.equal(adapter.capability(snap).actorUid,'b');await adapter.submit({operationId:'fixture'});assert.equal(adapter.capability(snap),null);
});

test('local score veto covers pending, unknown, offline and any retained room queue row without granting authority',async()=>{
 const {localScoreQuiescent}=require('../modules/main-app/revert-match-start.js');
 const clear={code:'BXH-DEMO',roomId:'r',matches:[],uploads:[],busyKeys:[],online:true,recovering:false,readQueue:async()=>[]};
 assert.equal(await localScoreQuiescent(clear),true);
 for(const patch of [
  {online:false},{recovering:true},{matches:[{offlinePendingSync:true}]},{matches:[{offlineOperationQueuedAt:1}]},
  {uploads:[{code:clear.code,roomId:'r',phase:'unknown'}]},{busyKeys:[clear.code+':actor:match']},
  {readQueue:null},{readQueue:async()=>{throw Error('offline');}},
  ...['pending','retry','syncing','failed','conflict'].map(status=>({readQueue:async()=>[{tournamentCode:clear.code,status}]}))
 ])assert.equal(await localScoreQuiescent({...clear,...patch}),false);
 assert.equal(await localScoreQuiescent({...clear,readQueue:async()=>[{tournamentCode:'BXH-OTHER',status:'pending'}]}),true);
 let resolve;const busy=new Set();
 const reading=localScoreQuiescent({...clear,busyKeys:busy,readQueue:()=>new Promise(r=>resolve=r)});
 await Promise.resolve();busy.add(clear.code+':actor:dispatch');resolve([]);
 assert.equal(await reading,false);
});

test('remake checks local/cloud pending work again after second dialog before submit',async()=>{
 const f=fixture({remake:true});let checks=0;
 f.ctx.flush=async()=>++checks===1;
 // Recreate to bind the changed fixture context.
 const entry=createEntry(f.ctx);
 await entry.open();await f.modals[0].onConfirm();assert.equal(f.calls.preview,1);
 await f.modals[1].onConfirm();assert.equal(checks,2);assert.equal(f.calls.submit,0);assert.equal(entry.blocked(),false);
});

test('existing draw and staged start controllers share lock without redirecting draw to start service',async()=>{
 const {combineStartController}=require('../modules/main-app/revert-match-start.js');
 let drawPending=false,startPending=false,called=[];
 const draw={blocked:()=>drawPending,status:()=>({pending:drawPending,action:'draw'}),begin:async()=>{called.push('draw');return true;},verify:async()=>true,retry:async()=>{called.push('draw-retry');},submit:async()=>{called.push('draw-submit');}};
 const start={blocked:()=>startPending,status:()=>({pending:startPending,action:'start'}),start:async()=>{called.push('start');return true;},retry:async()=>{called.push('start-retry');}};
 const c=combineStartController(draw,start);
 assert.equal(await c.begin(),true);assert.equal(await c.start(false),true);
 drawPending=true;assert.equal(await c.start(false),false);drawPending=false;
 startPending=true;assert.equal(await c.begin(),false);assert.equal(c.blocked(),true);await c.submit();
 startPending=false;assert.equal(await c.submit(),false);
 assert.deepEqual(called,['draw','start','start-retry']);
});
