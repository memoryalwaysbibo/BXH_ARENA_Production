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
  vm.runInNewContext(source, {
    window, currentAuthUid:()=>state.uid, get engagementSessionEpoch(){return state.epoch;},
    document:{addEventListener(){}}, render(){}
  });
  return {state, wallet:window.BXHAccountTickets};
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
