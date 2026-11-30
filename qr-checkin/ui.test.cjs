'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function setup(url='https://arena.bxh.com.tw/?checkin=BXH-ABC123&checkinToken=test',players=[{id:'p1',name:'選手一',family:false}],prepareRoster) {
 let uid='u1',handler,resolve,reject;
 const tasks=[],calls=[],location={href:url},loginNotice={hidden:true};
 const qrDraws=[],box={clientWidth:720,dataset:{},style:{}},manager={style:{}},preferences={};
 const sandbox={URL,Date,crypto:require('node:crypto').webcrypto,location,history:{replaceState(a,b,url){location.href=url;}},document:{getElementById(id){return id==='qr-checkin-login-notice'?loginNotice:id==='qr-checkin-code'?box:id==='qr-checkin-manager'?manager:null;},querySelectorAll(){return []; },addEventListener(type,fn){handler=fn;}},setTimeout(fn){tasks.push(fn);return tasks.length;},clearTimeout(){},window:{localStorage:{getItem:k=>preferences[k],setItem:(k,v)=>{preferences[k]=v;}},engagementService:{tournamentOperation(name,data){calls.push({name,data});if(data.action==='candidates')return Promise.resolve({ok:true,players});return new Promise((r,j)=>{resolve=r;reject=j;});}}}};
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync(__dirname+'/../modules/main-app/qr-checkin.js','utf8'),sandbox);
 const feature=sandbox.window.BXHQrCheckin;
 function bind(){feature.bind({state:()=>({cloudCode:'BXH-ABC123'}),uid:()=>uid,prepareRoster,render(){},toast(){},qr(id,url,size){qrDraws.push({id,url,size});}});}
 bind();
 return {feature,calls,tasks,location,loginNotice,qrDraws,preferences,box,setUid(value){uid=value;bind();},complete(result){resolve(result);},fail(error){reject(error);},handler:()=>handler};
}
const flush=()=>new Promise(r=>setImmediate(r));
test('logged-in QR visitor auto-submits once without confirmation button',async()=>{
 const x=setup();x.tasks.shift()();await flush();assert.equal(x.calls.length,2);assert.equal(x.calls[0].data.action,'candidates');assert.equal(x.calls[1].data.action,'scan');
 x.complete({ok:true,name:'選手一',eventName:'測試賽',code:'BXH-ABC123',currentAt:1800000000000});await flush();
 assert.match(x.feature.renderEntry(),/報到成功/);assert.match(x.feature.renderEntry(),/測試賽/);assert.equal(new URL(x.location.href).searchParams.has('checkinToken'),false);
});
test('while request is pending no success can be rendered',async()=>{
 const x=setup();x.tasks.shift()();await flush();assert.match(x.feature.renderEntry(),/正在確認報到/);assert.doesNotMatch(x.feature.renderEntry(),/報到成功/);
});
test('not logged in shows login instruction and never calls scan',()=>{
 const x=setup();x.setUid(null);for(const fn of x.tasks)fn();assert.equal(x.calls.length,0);assert.match(x.feature.renderEntry(),/請先登入/);
});
test('old account response is discarded after logout',async()=>{
 const x=setup();x.tasks.shift()();await flush();x.setUid(null);x.complete({ok:true,name:'PRIVATE NAME'});await flush();assert.doesNotMatch(x.feature.renderEntry(),/PRIVATE NAME/);
});
test('repeat scan displays original time and already-completed text',async()=>{
 const x=setup();x.tasks.shift()();await flush();x.complete({ok:true,already:true,name:'選手',currentAt:1800000000000});await flush();assert.match(x.feature.renderEntry(),/您已完成報到/);
});
test('untrusted display names are escaped in success screen',async()=>{
 const x=setup();x.tasks.shift()();await flush();x.complete({ok:true,name:'<img src=x onerror=alert(1)>',currentAt:1800000000000});await flush();assert.doesNotMatch(x.feature.renderEntry(),/<img/);assert.match(x.feature.renderEntry(),/&lt;img/);
});
test('history distinguishes player and operator accounts and escapes both',async()=>{
 const x=setup('https://arena.bxh.com.tw/');
 const pending=x.handler()({target:{closest:()=>({dataset:{qrCheckin:'open'}})},preventDefault(){},stopImmediatePropagation(){}});
 assert.equal(x.calls[0].data.action,'status');x.complete({enabled:false});await flush();
 assert.equal(x.calls[1].data.action,'history');x.complete({records:[{playerId:'p1',name:'選手',accountUid:'<player>',actorUid:'<staff>',action:'manual',at:1800000000000}]});await pending;
 const html=x.feature.renderModal();assert.match(html,/選手帳號：&lt;player&gt;/);assert.match(html,/操作帳號：&lt;staff&gt;/);assert.doesNotMatch(html,/<player>|<staff>/);
});

test('real-shell login notice follows pending QR and authenticated identity independently of app rendering',()=>{
 const x=setup();assert.equal(x.loginNotice.hidden,true);
 x.setUid(null);assert.equal(x.loginNotice.hidden,false);
 x.setUid('u1');assert.equal(x.loginNotice.hidden,true);
 const normal=setup('https://arena.bxh.com.tw/');normal.setUid(null);assert.equal(normal.loginNotice.hidden,true);
});

test('in-app QR uses the existing account without a page navigation',async()=>{
 const x=setup('https://arena.bxh.com.tw/?watch=BXH-OTHER');
 assert.equal(x.feature.acceptUrl('https://arena.bxh.com.tw/?checkin=BXH-ABC123&checkinToken=onsite'),true);
 x.feature.bind({state:()=>({cloudCode:'BXH-ABC123'}),uid:()=> 'u1',render(){},toast(){},qr(){}});
 for(const fn of x.tasks.splice(0))fn();await flush();
 assert.equal(x.calls.length,2);assert.equal(x.calls[1].data.token,'onsite');
 x.complete({ok:true,name:'選手',currentAt:1800000000000});await flush();assert.match(x.feature.renderEntry(),/報到成功/);
});
test('scanned credentials reject foreign origins, missing tokens and oversized tokens',()=>{
 const x=setup('https://arena.bxh.com.tw/');
 for(const url of ['https://evil.test/?checkin=BXH-ABC123&checkinToken=test','https://arena.bxh.com.tw/?checkin=BXH-ABC123','https://arena.bxh.com.tw/?checkin=bad&checkinToken=test','https://arena.bxh.com.tw/?checkin=BXH-ABC123&checkinToken='+ 'a'.repeat(2049)]){
  assert.equal(x.feature.acceptUrl(url),false);assert.equal(x.location.href,'https://arena.bxh.com.tw/');
 }
 assert.equal(x.calls.length,0);
});
test('unauthenticated in-app QR waits for login then continues',async()=>{
 const x=setup('https://arena.bxh.com.tw/');x.setUid(null);
 assert.equal(x.feature.acceptUrl('https://arena.bxh.com.tw/?checkin=BXH-ABC123&checkinToken=onsite'),true);
 for(const fn of x.tasks.splice(0))fn();assert.equal(x.calls.length,0);
 x.setUid('u2');for(const fn of x.tasks.splice(0))fn();await flush();assert.equal(x.calls.filter(c=>c.data.action==='scan').length,1);
});
test('busy submission rejects another credential without replacing pending URL',async()=>{
 const x=setup();x.tasks.shift()();await flush();const original=x.location.href;
 assert.equal(x.feature.acceptUrl('https://arena.bxh.com.tw/?checkin=BXH-ABC123&checkinToken=other'),false);
 assert.equal(x.location.href,original);assert.equal(x.calls.filter(c=>c.data.action==='scan').length,1);
});

test('App Check failure tells a scanning player to retry verification without claiming missing manager rights',async()=>{
 const x=setup();x.tasks.shift()();await flush();
 const error=new Error('網站驗證未完成，請重新嘗試。 functions/permission-denied');
 error.code='functions/permission-denied';error.details={reason:'app-check-unavailable'};x.fail(error);await flush();
 const html=x.feature.renderEntry();assert.match(html,/網站驗證未完成/);assert.doesNotMatch(html,/管理權限|報到成功/);
});
test('generic permission denial during scan does not diagnose manager rights or mark attendance',async()=>{
 const x=setup();x.tasks.shift()();await flush();const error=new Error('permission-denied');error.code='functions/permission-denied';x.fail(error);await flush();
 const html=x.feature.renderEntry();assert.match(html,/報到請求未通過驗證/);assert.doesNotMatch(html,/管理權限|報到成功/);
 assert.equal(new URL(x.location.href).searchParams.has('checkinToken'),true);
 const pending=x.handler()({target:{closest:()=>({dataset:{qrCheckin:'retry'}})},preventDefault(){},stopImmediatePropagation(){}});
 await flush();assert.equal(x.calls.filter(c=>c.data.action==='scan').length,2);assert.equal(x.calls.at(-1).data.action,'scan');
 x.complete({ok:true,name:'選手',currentAt:1800000000000});await pending;assert.match(x.feature.renderEntry(),/報到成功/);
});
test('manager permission denial keeps the management-specific explanation',async()=>{
 const x=setup('https://arena.bxh.com.tw/');
 const pending=x.handler()({target:{closest:()=>({dataset:{qrCheckin:'open'}})},preventDefault(){},stopImmediatePropagation(){}});
 x.fail(new Error('permission-denied'));await pending;assert.match(x.feature.renderModal(),/您沒有本場報到管理權限/);
});
test('manager App Check failure is distinguished from missing manager rights',async()=>{
 const x=setup('https://arena.bxh.com.tw/');
 const pending=x.handler()({target:{closest:()=>({dataset:{qrCheckin:'open'}})},preventDefault(){},stopImmediatePropagation(){}});
 const error=new Error('permission-denied');error.details={reason:'app-check-unavailable'};x.fail(error);await pending;
 assert.match(x.feature.renderModal(),/網站驗證未完成/);assert.doesNotMatch(x.feature.renderModal(),/您沒有本場報到管理權限/);
});

const click=(x,action,playerId)=>x.handler()({target:{closest:()=>({dataset:{qrCheckin:action,playerId}})},preventDefault(){},stopImmediatePropagation(){}});
test('guardian sees self and children, then each selection submits its own player id',async()=>{
 const x=setup(undefined,[{id:'p1',name:'家長',family:false},{id:'c1',name:'孩子一',family:true},{id:'c2',name:'孩子二',family:true}]);
 x.tasks.shift()();await flush();assert.equal(x.calls.length,1);assert.match(x.feature.renderEntry(),/選擇報到對象/);
 const pending=click(x,'select','c1');await flush();assert.equal(x.calls[1].data.playerId,'c1');
 x.complete({ok:true,name:'孩子一',currentAt:1800000000000});await pending;
 const html=x.feature.renderEntry();assert.match(html,/孩子一（家庭兒童）｜已報到/);assert.match(html,/孩子二（家庭兒童）｜報到/);assert.match(html,/家長（本人）｜報到/);
 assert.equal(new URL(x.location.href).searchParams.has('checkinToken'),true);
 const second=click(x,'select','c2');await flush();assert.equal(x.calls[2].data.playerId,'c2');x.complete({ok:true,name:'孩子二'});await second;
 await click(x,'dismiss');assert.equal(new URL(x.location.href).searchParams.has('checkinToken'),false);assert.equal(x.feature.renderEntry(),'');
});
test('single child does not auto-submit and double tapping cannot submit twice',async()=>{
 const x=setup(undefined,[{id:'c1',name:'<孩子>',family:true}]);x.tasks.shift()();await flush();
 assert.equal(x.calls.length,1);assert.match(x.feature.renderEntry(),/&lt;孩子&gt;/);
 const pending=click(x,'select','c1');await click(x,'select','c1');await flush();assert.equal(x.calls.length,2);
 x.complete({ok:true,name:'孩子'});await pending;
});
test('family server rejection never marks selected child checked in',async()=>{
 const x=setup(undefined,[{id:'c1',name:'孩子',family:true}]);x.tasks.shift()();await flush();
 const pending=click(x,'select','c1');await flush();x.complete({ok:false});await pending;
 assert.match(x.feature.renderEntry(),/不在正取名單/);assert.doesNotMatch(x.feature.renderEntry(),/｜已報到/);
});

 test('display-only zoom uses the same QR payload and never sends a check-in request',async()=>{
 const x=setup('https://arena.bxh.com.tw/');
 const pending=click(x,'open');x.complete({enabled:true,token:'test-display'});await flush();x.complete({records:[]});await pending;
 for(const fn of x.tasks.splice(0,1))fn();
 assert.match(x.feature.renderModal(),/100%/);
 await click(x,'zoom-150');assert.equal(x.qrDraws.at(-1).size,420);
 await click(x,'zoom-200');assert.equal(x.qrDraws.at(-1).size,560);
 assert.equal(x.preferences['bxh.qr-checkin.zoom'],'200');
 assert.equal(x.qrDraws.at(-1).url,x.qrDraws[0].url);
 assert.deepEqual(x.calls.map(c=>c.data.action),['status','history']);
 x.box.clientWidth=300;await click(x,'zoom-200');assert.equal(x.qrDraws.at(-1).size,252);
 assert.deepEqual(x.calls.map(c=>c.data.action),['status','history']);
 const refresh=click(x,'refresh');x.complete({enabled:true,token:'test-replacement'});await flush();x.complete({records:[]});await refresh;
 assert.match(x.feature.renderModal(),/zoom-200" aria-pressed="true/);
 await click(x,'zoom-200');assert.match(x.qrDraws.at(-1).url,/test-replacement/);
 assert.deepEqual(x.calls.map(c=>c.data.action),['status','history','status','history']);
});

test('manager displays an enabled QR even while audit history is slow or fails',async()=>{
 const x=setup('https://arena.bxh.com.tw/');const pending=click(x,'open');x.complete({ok:true,enabled:true,token:'confirmed-token'});await flush();
 assert.equal(x.calls.at(-1).data.action,'history');assert.match(x.feature.renderModal(),/qr-checkin-code/);assert.match(x.feature.renderModal(),/停止報到/);
 x.fail(Error('unavailable'));await pending;assert.match(x.feature.renderModal(),/qr-checkin-code/);assert.match(x.feature.renderModal(),/異動紀錄尚未確認/);
});
test('opening QR explains pending work and only displays QR after status confirmation',async()=>{
 const x=setup('https://arena.bxh.com.tw/');const pending=click(x,'open');x.complete({ok:true,enabled:false});await flush();x.complete({records:[]});await pending;
 const start=click(x,'start');await flush();assert.match(x.feature.renderModal(),/正在開啟 QR 報到/);assert.doesNotMatch(x.feature.renderModal(),/id="qr-checkin-code"/);
 await click(x,'start');assert.equal(x.calls.filter(c=>c.data.action==='configure').length,1);
 x.complete({ok:true,enabled:true});await flush();assert.equal(x.calls.at(-1).data.action,'status');x.complete({ok:true,enabled:true,token:'confirmed-token'});await start;
 assert.match(x.feature.renderModal(),/id="qr-checkin-code"/);
});

test('QR configure waits for verified roster and never opens after reconciliation failure',async()=>{
 let fail;const roster=new Promise((_,reject)=>fail=reject);const x=setup('https://arena.bxh.com.tw/',[],()=>roster);
 const open=click(x,'open');x.complete({enabled:false});await flush();x.complete({records:[]});await open;
 const pending=click(x,'start');await flush();assert.match(x.feature.renderModal(),/正在確認正式名單/);assert.equal(x.calls.filter(c=>c.data.action==='configure').length,0);
 fail(Error('roster-readback-failed'));await pending;assert.match(x.feature.renderModal(),/正式名單尚未確認同步/);assert.equal(x.calls.filter(c=>c.data.action==='configure').length,0);
});
