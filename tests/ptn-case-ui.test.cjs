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

test('original case presents exact consent, insufficiency, result receipt and owner feedback',async()=>{
  const id='PTN-C-'+'b'.repeat(24),listeners={},calls=[];
  let confirmed=false,admin=true,reply;
  const c={id,at:1,createdAt:1,status:'processing',owner:false,room:'PTN-ABC123',
    review:{base:32,expected:4,players:36,charged:1,refunded:0,collected:1,remaining:2,version:'review'}};
  reply={ok:true,case:c};
  const window={confirm:()=>confirmed,engagementService:{commerce:async body=>{calls.push(body);return reply;}}};
  vm.runInNewContext(source,{window,currentAuthUid:()=>admin?'admin':'host',engagementSessionEpoch:0,isSuperAdmin:()=>admin,
    render(){},queueMicrotask,document:{addEventListener:(k,v)=>listeners[k]=v},FormData:class{get(){return '核對說明';}}});
  const ui=window.BXHPtnCases,tick=()=>new Promise(setImmediate),role=()=>admin?'admin':'host';
  const dialog={dataset:{closeResult:'1'},open:false,showModal(){this.open=true;},close(){this.open=false;}};
  const section={get dataset(){return {ptnCaseView:role()};},querySelector:()=>dialog};
  const click=(action)=>listeners.click({target:{closest:()=>({dataset:{ptnCase:action,value:id},closest:q=>q==='dialog'?dialog:section})}});
  const submit=(action)=>listeners.submit({preventDefault(){},target:{dataset:{ptnCaseForm:action},closest:()=>({dataset:{ptnCaseView:role()}})}});
  click('mail');await tick();assert.match(ui.panel(true),/票券處理方式/);
  submit('decide');assert.equal(calls.length,1);
  confirmed=true;submit('decide');await tick();assert.equal(calls.at(-1).mode,'collect');assert.equal(calls.at(-1).amount,2);
  admin=false;confirmed=false;
  c.owner=true;c.proposal={version:3,amount:2,reviewVersion:'review',reason:'核對說明'};
  assert.match(ui.mail({id:id+'_request-3'}),/開啟案件/);click('mail');await tick();
  assert.match(ui.panel(false),/同意實扣 2 張/);
  click('consent');assert.equal(calls.at(-1).action,'ptn-case-open');
  confirmed=true;reply={ok:true,case:c,outcome:'insufficient'};click('consent');await tick();
  assert.equal(calls.at(-1).confirmed,true);assert.equal(calls.at(-1).proposalVersion,3);
  assert.match(ui.panel(false),/可用擴充券不足/);
  reply={ok:true,case:{...c,status:'processing',resultVersion:1,resolution:{version:1,mode:'collect',amount:2,reason:'結案原因',receipt:{id:'receipt',before:2,after:0}}}};
  click('consent');await tick();
  const html=ui.panel(false);assert.match(html,/退補收據　receipt/);assert.match(html,/同意，確認結案/);assert.match(html,/不同意，再申訴/);
  assert.match(html,/結果無誤.*結案後將無法再申訴/);assert.match(html,/>確認<\/button>/);assert.match(html,/>取消<\/button>/);
  const before=calls.length;click('sign');assert.equal(dialog.open,true);assert.equal(calls.length,before);
  click('cancel-sign');assert.equal(dialog.open,false);assert.equal(calls.length,before);
  submit('reappeal');await tick();assert.equal(calls.at(-1).action,'ptn-case-reappeal');assert.equal(calls.at(-1).resultVersion,1);
  click('sign');reply={ok:true,case:{...reply.case,status:'closed'}};click('final-sign');await tick();
  assert.equal(calls.at(-1).action,'ptn-case-sign');assert.equal(calls.at(-1).confirmed,true);assert.equal(calls.at(-1).resultVersion,1);
  assert.doesNotMatch(ui.panel(false),/data-ptn-case="sign"|data-ptn-case-form="reappeal"/);
});

test('host opens original case from receipt and explicitly confirms withdrawal before a collection notice',async()=>{
  const id='PTN-C-'+'d'.repeat(24),room='PTN-ABC123',listeners={},calls=[];
  const c={id,room,owner:true,at:100,status:'pending',source:'host'};
  let confirm=false;
  const window={confirm:()=>confirm,engagementService:{commerce:async body=>{calls.push(body);return {ok:true,case:c};}}};
  vm.runInNewContext(source,{window,currentAuthUid:()=>'host',engagementSessionEpoch:1,isSuperAdmin:()=>false,render(){},queueMicrotask,
    document:{addEventListener:(k,v)=>listeners[k]=v}});
  const click=async action=>{listeners.click({target:{closest:()=>({dataset:{ptnCase:action,value:id},closest:()=>null})}});await new Promise(setImmediate);};
  await click('receipt-detail');assert.match(window.BXHPtnCases.panel(false),/取消申訴/);
  await click('withdraw');assert.equal(calls.length,1);
  confirm=true;await click('withdraw');assert.equal(calls[1].action,'ptn-case-withdraw');assert.equal(calls[1].confirmed,true);
  Object.assign(c,{status:'processing',proposal:{version:1,amount:2,reviewVersion:'x'},review:{version:'x',remaining:2}});
  assert.doesNotMatch(window.BXHPtnCases.panel(false),/取消申訴/);assert.match(window.BXHPtnCases.panel(false),/對追討提出異議/);
  assert.match(window.BXHPtnCases.mail({id:id+'_withdrawn'}),/開啟案件/);
});

test('receipt click switches the wallet from long history to a visible loading, retry and appeal page',async()=>{
  const events={},win={},room='PTN-ABC123',receipt='registration-v2-start-'+'f'.repeat(64);
  const row={id:'f'.repeat(64),product:'tournament_activation_32',room,startReceiptId:receipt,
    purchased:0,used:1,balance:null,note:'開賽核銷',at:1};
  let resolvePreview,rejectPreview,html='',previewCount=0;
  const ctx=vm.createContext({window:win,document:{addEventListener(k,fn){(events[k]??=[]).push(fn);}},
    currentAuthUid:()=>'owner',engagementSessionEpoch:1,isSuperAdmin:()=>false,esc:String,queueMicrotask,
    render(){html=win.BXHAccountTickets.page();}});
  win.engagementService={commerce:async({action})=>{
    if(action==='my-tickets')return {ok:true,tickets:[]};
    if(action==='my-expansion-balance')return {ok:true,quantity:0};
    if(action==='my-ticket-activity')return {ok:true,rows:[row],nextCursor:null};
    assert.equal(action,'ptn-case-preview');previewCount++;
    return new Promise((resolve,reject)=>{resolvePreview=resolve;rejectPreview=reject;});
  }};
  vm.runInContext(source,ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../ticket-inventory-ui.js'),'utf8'),ctx);
  const tick=()=>new Promise(setImmediate);
  function click(dataset,attr){
    const button={dataset,hasAttribute:key=>key===attr,closest:()=>null};
    for(const listen of events.click)listen({target:{closest:selector=>selector.includes('['+attr+']')?button:null}});
  }
  await win.BXHAccountTickets.refresh();
  click({},'data-wallet-history');await tick();assert.match(html,/data-ptn-appeal=/);
  click({ptnAppeal:receipt,room},'data-ptn-appeal');
  assert.match(html,/正在核對開賽收據/);assert.doesNotMatch(html,/account-ticket-history/);
  await tick();rejectPreview(Error('unavailable'));await tick();assert.match(html,/role="alert"/);
  click({ptnCase:'retry-preview'},'data-ptn-case');await tick();
  resolvePreview({ok:true,case:{room,at:1,fullName:'主辦'}});await tick();
  assert.match(html,/data-ptn-case-form="appeal"/);
  click({ptnCase:'return-receipt'},'data-ptn-case');
  assert.match(html,/data-ptn-appeal=/);assert.doesNotMatch(html,/data-wallet-case-page/);assert.equal(previewCount,2);
});
