'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const {createConfirmationController,confirmed}=require('../modules/main-app/revert-match-start.js');
const request={code:'BXH-DEMO',roomId:'room',drawId:'old',startedAt:100,operationId:'operation-123456'};
const success={ok:true,receipt:{ok:true,operationId:request.operationId,code:request.code,roomId:'room',oldDrawId:'old',drawId:'new',drawRevision:2},privateData:{id:'room',cloudCode:request.code,startedAt:null,drawnAt:null,bracketSize:0,matches:[],rosterLocked:false,meta:{registrationStatus:'closed'},bracketDraw:{id:'new',revision:2,cancelled:true}},publicData:{startedAt:null,drawnAt:null,bracketSize:0,matches:[]},privatePhase:'waiting',publicPhase:'waiting',privateRegistrationStatus:'closed',publicRegistrationStatus:'closed'};
function fixture(opts={}){
 const data=new Map(),calls={submit:0,read:0,apply:0,success:0};
 const ctx={key:'room',storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},current:()=>true,
 submit:async()=>{calls.submit++;return {ok:true};},read:async()=>{calls.read++;return success;},apply:async()=>{calls.apply++;return true;},success:()=>calls.success++,...opts};
 return {ctx,calls,controller:createConfirmationController(ctx),data};
}
test('cloud response alone cannot unlock; exact server receipt and mirror readback are required',async()=>{
 const f=fixture();assert.equal(await f.controller.begin(request),true);assert.deepEqual(f.calls,{submit:1,read:1,apply:1,success:1});assert.equal(f.controller.status().blocked,false);
 for(const patch of [{publicPhase:'live'},{receipt:{...success.receipt,operationId:'other'}},{privateData:{...success.privateData,startedAt:200}},{publicData:{...success.publicData,bracketSize:4}}])assert.equal(confirmed({...success,...patch},request),false);
});
test('unknown response retains pending and rechecks read-only after reload',async()=>{
 const f=fixture({submit:async()=>{throw Error('network');},read:async()=>({ok:false})});
 assert.equal(await f.controller.begin(request),false);assert.equal(f.controller.status().blocked,true);assert.equal(f.calls.apply,0);
 assert.equal(await f.controller.begin(request),false);
 f.ctx.read=async()=>success;const restored=createConfirmationController(f.ctx);
 assert.equal(restored.status().pending,true);assert.equal(await restored.check(),true);assert.equal(f.calls.apply,1);
});
test('simultaneous clicks submit once and timeout remains pending',async()=>{
 let resolve;const f=fixture({submit:()=>new Promise(r=>resolve=r),read:async()=>({ok:false}),timeoutMs:10});
 const first=f.controller.begin(request);assert.equal(await f.controller.begin(request),false);assert.equal(await first,false);assert.equal(f.controller.status().blocked,true);resolve();
});
test('failed storage refuses mutation and context switch cannot apply',async()=>{
 const f=fixture({storage:{getItem:()=>null,setItem:()=>{throw Error('quota');}}});
 assert.equal(await f.controller.begin(request),false);assert.equal(f.calls.submit,0);
 let active=true;const g=fixture({current:()=>active,submit:async()=>{active=false;}});
 assert.equal(await g.controller.begin(request),false);assert.equal(g.calls.apply,0);assert.equal(g.controller.status().blocked,true);
});
test('only explicit server rejection plus matching authoritative readback releases pending state',async()=>{
 const live={ok:true,outcome:'unknown',privateData:{id:'room',cloudCode:request.code,startedAt:100,bracketDraw:{id:'old'},bracketSize:2,drawnAt:50,matches:[{id:'m',scoreA:0,scoreB:0}]},publicData:{startedAt:100,bracketSize:2,drawnAt:50,matches:[{id:'m',scoreA:0,scoreB:0}]},privatePhase:'live',publicPhase:'live',privateRegistrationStatus:'started',publicRegistrationStatus:'started'};
 const rejected=fixture({submit:async()=>({ok:false,outcome:'rejected',operationId:request.operationId}),read:async r=>{assert.deepEqual(r,request);return live;}});
 assert.equal(await rejected.controller.begin(request),false);assert.equal(rejected.controller.status().blocked,false);assert.equal(rejected.controller.status().error,'rejected');assert.equal(rejected.calls.apply,1);assert.equal(rejected.calls.success,0);
 const unknown=fixture({submit:async()=>{throw Error('timeout');},read:async()=>live});
 assert.equal(await unknown.controller.begin(request),false);assert.equal(unknown.controller.status().blocked,true);assert.equal(unknown.calls.apply,0);
});

test('a verified cloud receipt cannot report UI success when the current state adapter did not apply it',async()=>{
 const f=fixture({apply:async()=>false});
 assert.equal(await f.controller.begin(request),false);assert.equal(f.controller.status().blocked,true);assert.equal(f.calls.success,0);
});

const remakeRequest={...request,mode:'remake',confirmationDigest:'a'.repeat(64)};
const remakeSuccess={...success,receipt:{...success.receipt,mode:'remake',confirmationDigest:remakeRequest.confirmationDigest},privateData:{...success.privateData,bracketDraw:{...success.privateData.bracketDraw,remade:true}}};
test('remake receipt must identify the exact confirmed result snapshot',()=>{
 assert.equal(confirmed(remakeSuccess,remakeRequest),true);
 assert.equal(confirmed(success,remakeRequest),false);
 assert.equal(confirmed(remakeSuccess,request),false);
 assert.equal(confirmed({...remakeSuccess,receipt:{...remakeSuccess.receipt,confirmationDigest:'b'.repeat(64)}},remakeRequest),false);
});
test('first read-only preview and keep results never call begin; explicit second confirmation submits once',async()=>{
 const {createRemakeChoice}=require('../modules/main-app/revert-match-start.js');
 const calls=[];const choice=createRemakeChoice({current:()=>true,preview:async()=>({ok:true,...remakeRequest,matchCount:3,completedMatchCount:1}),controller:{begin:async r=>{calls.push(r);return true;}}});
 assert.equal(await choice.confirm(),false);const dialog=await choice.prepare(request);assert.equal(dialog.title,'賽事已產生比分，是否重製賽果？');
 choice.keep();assert.equal(await choice.confirm(),false);assert.equal(calls.length,0);
 await choice.prepare(request);assert.equal(await choice.confirm(),true);assert.deepEqual(calls,[remakeRequest]);assert.equal(await choice.confirm(),false);
});
test('stale, malformed, or cancelled preview does not permit remake',async()=>{
 const {createRemakeChoice}=require('../modules/main-app/revert-match-start.js');
 let submitted=0,resolve;const choice=createRemakeChoice({current:()=>true,preview:()=>new Promise(r=>resolve=r),controller:{begin:async()=>{submitted++;return true;}}});
 const pending=choice.prepare(request);await Promise.resolve();choice.keep();resolve({ok:true,...remakeRequest});assert.equal(await pending,null);assert.equal(await choice.confirm(),false);assert.equal(submitted,0);
});
test('remake pending request preserves mode and digest across readback',async()=>{
 const f=fixture({read:async r=>{assert.deepEqual(r,remakeRequest);return remakeSuccess;},submit:async r=>{assert.deepEqual(r,remakeRequest);return {ok:true};}});
 assert.equal(await f.controller.begin(remakeRequest),true);assert.equal(f.calls.apply,1);
});

test('V3 confirmation retains backend-owned registration status and roster revision',()=>{
 const v3={...success,receipt:{...success.receipt,registrationVersion:3},privateData:{...success.privateData,registrationFlowVersion:3,registrationRosterRevision:7,meta:{registrationFlowVersion:3,registrationStatus:'open'}},publicData:{...success.publicData,registrationFlowVersion:3,registrationRosterRevision:7,meta:{registrationFlowVersion:3}},privateRegistrationStatus:'open',publicRegistrationStatus:'open'};
 assert.equal(confirmed(v3,request),true);
 assert.equal(confirmed({...v3,publicData:{...v3.publicData,registrationRosterRevision:6}},request),false);
 assert.equal(confirmed({...v3,receipt:success.receipt},request),false);
});

test('QR-managed success requires the same advanced revision in both authoritative snapshots',()=>{
 const qr={...success,receipt:{...success.receipt,qrCheckinRevision:5},privateData:{...success.privateData,qrCheckinManaged:true,qrCheckinRevision:5},publicData:{...success.publicData,qrCheckinManaged:true,qrCheckinRevision:5}};
 assert.equal(confirmed(qr,request),true);
 assert.equal(confirmed({...qr,publicData:{...qr.publicData,qrCheckinRevision:4}},request),false);
 assert.equal(confirmed({...qr,receipt:success.receipt},request),false);
});

test('V3 QR readback requires both independent revisions, not one substitute',()=>{
 const qr={...success,receipt:{...success.receipt,registrationVersion:3,qrCheckinRevision:5},
  privateData:{...success.privateData,qrCheckinManaged:true,qrCheckinRevision:5,registrationFlowVersion:3,registrationRosterRevision:7,meta:{registrationFlowVersion:3,registrationStatus:'open'}},
  publicData:{...success.publicData,qrCheckinManaged:true,qrCheckinRevision:5,registrationFlowVersion:3,registrationRosterRevision:7,meta:{registrationFlowVersion:3}},
  privateRegistrationStatus:'open',publicRegistrationStatus:'open'};
 assert.equal(confirmed(qr,request),true);
 assert.equal(confirmed({...qr,publicData:{...qr.publicData,registrationRosterRevision:6}},request),false);
 assert.equal(confirmed({...qr,publicData:{...qr.publicData,qrCheckinRevision:4}},request),false);
});
