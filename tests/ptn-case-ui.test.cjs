'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../ptn-case-ui.js'),'utf8');
test('wallet confirmation and mailbox review use the same case and reject late account responses',async()=>{
  let uid='one',admin=false,consent=false,resolveNext;
  const calls=[],listeners={},id='PTN-C-'+'a'.repeat(24),room='PTN-ABC123',receipt='registration-v2-start-'+'a'.repeat(64);
  const record={id,room,fullName:'測試<一>',event:'測試賽',at:100,createdAt:200,status:'pending',source:'host'};
  const window={confirm:()=>consent,engagementService:{async commerce(body){
    calls.push(body);
    if(body.action==='ptn-case-open'&&resolveNext!==undefined)return new Promise(r=>resolveNext=r);
    return {ok:true,case:record,rows:[]};
  }}};
  const scope={window,currentAuthUid:()=>uid,engagementSessionEpoch:0,isSuperAdmin:()=>admin,render(){},queueMicrotask,
    document:{addEventListener:(event,fn)=>listeners[event]=fn},FormData:class{get(){return '請確認張數';}}};
  vm.runInNewContext(source,scope);
  const ui=window.BXHPtnCases,tick=()=>new Promise(setImmediate);
  const button=(dataset,role='host')=>({dataset,closest:()=>({dataset:{ptnCaseView:role}})});
  const click=b=>listeners.click({target:{closest:()=>b}});
  click(button({ptnAppeal:receipt,room}));await tick();
  assert.match(ui.panel(false),/測試&lt;一&gt;/);
  const form={target:{dataset:{ptnCaseForm:'appeal'},closest:()=>({dataset:{ptnCaseView:'host'}})},preventDefault(){}};
  listeners.submit(form);assert.equal(calls.length,1);
  consent=true;listeners.submit(form);await tick();assert.equal(calls[1].action,'ptn-case-submit');assert.equal(calls[1].receipt,receipt);
  assert.match(ui.mail({id:id+'_submitted'}),/開啟案件/);admin=true;
  click(button({ptnCase:'mail',value:id},'admin'));await tick();
  assert.equal(calls.at(-1).action,'ptn-case-open');assert.match(ui.mail({id:id+'_submitted'}),/開始處理/);
  resolveNext=null;click(button({ptnCase:'detail',value:id},'admin'));await tick();uid='two';resolveNext({ok:true,case:record});await tick();
  assert.doesNotMatch(ui.panel(true),/測試&lt;一&gt;/);
});
