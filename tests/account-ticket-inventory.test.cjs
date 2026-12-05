'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../ticket-inventory-ui.js'), 'utf8');

function setup(commerce) {
  const state = {uid:'owner',epoch:0};
  const window = {engagementService:{commerce}};
  let click;
  vm.runInNewContext(source, {
    window, currentAuthUid:()=>state.uid, get engagementSessionEpoch(){return state.epoch;},
    document:{addEventListener(event,fn){if(event==='click')click=fn;}}, render(){},
    esc: str=>str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  });
  return {state,wallet:window.BXHAccountTickets,click(attr){
    click({target:{closest(){return {hasAttribute:name=>name===attr,dataset:{}};}}});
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
