'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../ticket-inventory-ui.js'), 'utf8');

function setup(commerce) {
  const state = {uid:'owner',epoch:0,superAdmin:false,tab:'account-items'};
  const window = {engagementService:{commerce}};
  let click,submit;
  vm.runInNewContext(source, {
    window, get activeTab(){return state.tab;}, isSuperAdmin:()=>state.superAdmin,
    FormData: class {constructor(form){this.form=form;}get(){return this.form.room;}}, currentAuthUid:()=>state.uid, get engagementSessionEpoch(){return state.epoch;},
    document:{addEventListener(event,fn){if(event==='click')click=fn;if(event==='submit')submit=fn;}}, render(){},
    esc: str=>str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  });
  return {state,wallet:window.BXHAccountTickets,submitRoom(room){submit({target:{matches:()=>true,room},preventDefault(){}});},click(attr,data={}){
    click({target:{closest(){return {hasAttribute:name=>name===attr,dataset:data};}}});
  }};
}

test('uses only own-stock actions and renders actual quantities with catalogue artwork',async()=>{
  const calls=[];
  const {wallet}=setup(async input=>{
    calls.push({...input});
    return input.action==='my-expansion-balance'?{ok:true,quantity:3}:
      {ok:true,tickets:[{id:'a',capacity:32,status:'available'},{id:'a',capacity:32,status:'available'},{id:'b',capacity:32,status:'reserved'}]};
  });
  await wallet.refresh();
  assert.deepEqual(calls,[{action:'my-tickets'},{action:'my-expansion-balance'}]);
  const html=wallet.page();
  assert.match(html,/tournament-activation-32-green.png[^>]*><b>2 張/);
  assert.match(html,/tournament-expansion-1.png[^>]*><b>3 張/);
});

test('a failed read never reports a zero balance',async()=>{
  const {wallet}=setup(async()=>({ok:false}));
  await wallet.refresh();
  assert.match(wallet.page(),/暫時無法讀取/);
  assert.doesNotMatch(wallet.page(),/0 張/);
});

test('a previous account response cannot populate the current account',async()=>{
  let complete;
  const pending=new Promise(resolve=>{complete=resolve});
  const {state,wallet}=setup(async({action})=>action==='my-expansion-balance'?{ok:true,quantity:4}:pending);
  const original=wallet.refresh();
  state.uid='second';state.epoch++;
  complete({ok:true,tickets:[{id:'prior',capacity:64,status:'available'}]});
  await original;
  assert.doesNotMatch(wallet.page(),/4 張|64-blue/);
});

test('spent-out account can view real receipt rows, page them and preserve a missing balance',async()=>{
  const calls=[];
  const setupPage=setup(async input=>{
    if(input.action==='my-tickets')return {ok:true,tickets:[]};
    if(input.action==='my-expansion-balance')return {ok:true,quantity:0};
    calls.push(input);
    const row={id:'a'.repeat(64),product:'tournament_expansion_1',at:1700000000000,purchased:0,used:1,balance:null,room:'PTN-ABC123',note:'<test>'};
    return {ok:true,rows:[row],nextCursor:input.cursor?null:{delivery:{at:1,path:'test'}}};
  });
  const {wallet,click}=setupPage;await wallet.refresh();assert.match(wallet.page(),/查看交易紀錄/);
  click('data-wallet-history');await new Promise(setImmediate);
  const html=wallet.page();
  assert.equal((html.match(/<th>/g)||[]).length,8);
  assert.match(html,/PTN-ABC123/);assert.match(html,/收據未載/);
  assert.match(html,/&lt;test&gt;/);assert.match(html,/載入更多收據/);
  click('data-wallet-read');await new Promise(setImmediate);
  assert.equal(calls.length,2);assert.equal((wallet.page().match(/<td data-label="房號">/g)||[]).length,1);
  assert.doesNotMatch(wallet.page(),/載入更多收據/);
});

test('only super admin in the management wallet may explicitly look up a room charge',async()=>{
  const reports=[];
  const t=setup(async input=>{
    if(input.action==='my-tickets')return {ok:true,tickets:[]};
    if(input.action==='my-expansion-balance')return {ok:true,quantity:0};
    reports.push(input);
    return {ok:true,nextCursor:null,receipt:{id:'receipt-A',room:input.room,at:1700000000000,ticketId:'ticket-A',
      ownerUid:'owner',actorUid:'<actor>',baseCapacity:32,eligibleCount:33,activationUsed:1,charged:1,released:1,balance:null}};
  });
  await t.wallet.refresh();assert.doesNotMatch(t.wallet.page(),/扣券爭議查閱/);
  t.state.superAdmin=true;t.state.tab='profile';assert.doesNotMatch(t.wallet.page(),/扣券爭議查閱/);
  t.state.tab='account-items';assert.match(t.wallet.page(),/扣券爭議查閱/);
  t.click('data-charge-review',{chargeReview:'open'});
  t.submitRoom('BXH-ABC123');await new Promise(setImmediate);assert.equal(reports.length,0);
  t.submitRoom(' ptn-abc123 ');await new Promise(setImmediate);
  assert.equal(reports.length,1);assert.equal(reports[0].room,'PTN-ABC123');
  assert.match(t.wallet.page(),/實扣擴充券/);assert.match(t.wallet.page(),/收據未載/);assert.match(t.wallet.page(),/&lt;actor&gt;/);
  t.click('data-charge-review',{chargeReview:'close'});assert.doesNotMatch(t.wallet.page(),/receipt-A/);
});

test('closing a dispute before the response discards the receipt',async()=>{
  let finish;
  const t=setup(input=>input.action==='admin-ptn-charge-review'?new Promise(resolve=>{finish=resolve;}):
    input.action==='my-tickets'?{ok:true,tickets:[]}:{ok:true,quantity:0});
  t.state.superAdmin=true;await t.wallet.refresh();
  t.click('data-charge-review',{chargeReview:'open'});t.submitRoom('PTN-ABC123');
  t.click('data-charge-review',{chargeReview:'close'});finish({ok:true,receipt:null,nextCursor:null});await new Promise(setImmediate);
  assert.doesNotMatch(t.wallet.page(),/查無可核對|每次查閱/);
});

test('a fresh dispute lookup waits for provider verification before invoking commerceService',async()=>{
  const runtime=fs.readFileSync(path.join(__dirname,'../modules/cloud/cloud-runtime.js'),'utf8');
  const start=runtime.indexOf('  async function callEngagementFunction(');
  assert.ok(start>=0);
  const end=runtime.indexOf('\n  }',start);
  assert.ok(end>start);
  const calls=[];
  let verify;
  const ctx=vm.createContext({
    firebaseUser:{uid:'super'},engagementSessionEpoch:1,authReady:true,authHandle:{currentUser:{uid:'super'}},
    functionsHandle:{},ENGAGEMENT_CALL_TIMEOUT_MS:60000,tryInitFirebase:async()=>true,withTimeout:p=>p,
    ensureHunterClashAppCheck:()=>verify(),
    fnx:{httpsCallable:(_service,name)=>async payload=>{calls.push([name,payload.action]);return {data:{ok:true}};}}
  });
  vm.runInContext(runtime.slice(start,end+4),ctx);
  const review=()=>ctx.callEngagementFunction('commerceService',{action:'admin-ptn-charge-review',room:'PTN-ABC123'});
  let finish;
  verify=()=>new Promise(resolve=>{finish=resolve;});
  const pending=review();await new Promise(setImmediate);
  assert.deepEqual(calls,[]);finish();await pending;
  assert.deepEqual(calls,[['commerceService','admin-ptn-charge-review']]);
  verify=async()=>{throw Error('fixture-provider-unavailable');};
  await assert.rejects(review(),e=>e.details?.reason==='app-check-unavailable');
  assert.equal(calls.length,1);
  verify=async()=>{ctx.engagementSessionEpoch++;ctx.firebaseUser={uid:'other'};};
  await assert.rejects(review(),/stale-session/);assert.equal(calls.length,1);
  verify=()=>{throw Error('unexpected verification');};
  await ctx.callEngagementFunction('commerceService',{action:'my-ticket-activity'});
  assert.deepEqual(calls.at(-1),['commerceService','my-ticket-activity']);
});

test('dispute panel shows a verification-specific message and clears a failed result',async()=>{
  const t=setup(input=>{
    if(input.action==='admin-ptn-charge-review'){
      const e=Error('verification failed');e.details={reason:'app-check-unavailable'};throw e;
    }
    return input.action==='my-tickets'?{ok:true,tickets:[]}:{ok:true,quantity:0};
  });
  t.state.superAdmin=true;await t.wallet.refresh();
  t.click('data-charge-review',{chargeReview:'open'});t.submitRoom('PTN-ABC123');
  await new Promise(setImmediate);
  assert.match(t.wallet.page(),/網站驗證未完成，請重新查閱/);
  assert.doesNotMatch(t.wallet.page(),/查無可核對|持券帳號/);
});

test('refresh replaces open history and ignores an older page still in flight',async()=>{
  let round=0, finishOlder;
  const cursors=[];
  const receipt=note=>({id:'a'.repeat(64),product:'tournament_expansion_1',at:1700000000000,
    purchased:0,used:1,balance:2,room:'PTN-ABC123',note});
  const t=setup(async input=>{
    if(input.action==='my-tickets')return {ok:true,tickets:[]};
    if(input.action==='my-expansion-balance')return {ok:true,quantity:2};
    cursors.push(input.cursor);
    if(input.cursor)return new Promise(resolve=>{finishOlder=resolve;});
    round++;
    return {ok:true,rows:[receipt(round===1?'第一頁舊收據':'重新整理後的收據')],
      nextCursor:round===1?{start:{at:1,path:'older'}}:null};
  });
  await t.wallet.refresh();
  assert.equal(cursors.length,0);
  t.click('data-wallet-history');
  await new Promise(setImmediate);
  t.click('data-wallet-read');
  await t.wallet.refresh();
  assert.match(t.wallet.page(),/重新整理後的收據/);
  finishOlder({ok:true,rows:[receipt('延遲舊分頁')],nextCursor:null});
  await new Promise(setImmediate);
  assert.equal(cursors.length,3);
  assert.equal(cursors[2],null);
  assert.doesNotMatch(t.wallet.page(),/第一頁舊收據|延遲舊分頁|載入更多收據/);
});

test('receipt rows share an appeal lock across refresh and ignore closure of an earlier case',async()=>{
  const receipt='registration-v2-start-'+'a'.repeat(64),room='PTN-ABC123',id='PTN-C-'+'a'.repeat(24);
  let active=null;
  const {wallet,click}=setup(async({action})=>{
    if(action==='my-tickets')return {ok:true,tickets:[]};
    if(action==='my-expansion-balance')return {ok:true,quantity:1};
    const row={room,at:100,purchased:0,used:1,balance:null,startReceiptId:receipt,note:'開賽',activeCase:active};
    return {ok:true,rows:[
      {...row,id:'1'.repeat(64),product:'tournament_activation_32'},
      {...row,id:'2'.repeat(64),product:'tournament_expansion_1'},
      {...row,id:'3'.repeat(64),product:'tournament_expansion_1',startReceiptId:'registration-v2-start-'+'b'.repeat(64),activeCase:null}
    ]};
  });
  await wallet.refresh();click('data-wallet-history');await new Promise(setImmediate);
  assert.equal((wallet.page().match(/data-ptn-appeal=/g)||[]).length,3);
  active={id,status:'pending'};wallet.syncCase({...active,room,receipt});
  assert.equal((wallet.page().match(/disabled[^>]*>已申訴・待處理/g)||[]).length,2);
  assert.equal((wallet.page().match(/data-ptn-appeal=/g)||[]).length,1);
  active={id,status:'processing'};await wallet.refresh();
  assert.equal((wallet.page().match(/disabled[^>]*>已申訴・處理中/g)||[]).length,2);
  wallet.syncCase({room,receipt,id:'other-case',status:'closed'});
  assert.equal((wallet.page().match(/查看原案/g)||[]).length,2);
  wallet.syncCase({room,receipt,id,status:'closed'});
  assert.equal((wallet.page().match(/已結案・查看結果/g)||[]).length,2);
  assert.equal((wallet.page().match(/data-ptn-appeal=/g)||[]).length,1);
  active={id,status:'closed'};await wallet.refresh();
  assert.equal((wallet.page().match(/已結案・查看結果/g)||[]).length,2);
});
