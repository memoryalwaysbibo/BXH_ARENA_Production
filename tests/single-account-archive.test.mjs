import {openSingle} from '../modules/main-app/single-account.mjs';
import assert from 'node:assert/strict';
let nodes=[];
function node(tag){const n={tag,style:{},value:'',append(){},setAttribute(){},replaceChildren(){},remove(){},querySelectorAll(t){return nodes.filter(v=>v.tag===t)},showModal(){this.open=true},close(){this.open=false;this.onclose()}};nodes.push(n);return n}
global.document={getElementById:()=>null,createElement:node,body:node('body')};
const tick=()=>new Promise(r=>setImmediate(r));
for(const code of ['','domain_error','no_login_record','other']){
 nodes=[];let calls=[];
 openSingle({uid:'synthetic',name:'合成',valid:()=>true,done:()=>{},call:async d=>{if(d.action==='record')return {uid:d.uid,status:'none'};calls.push(d);return {...d,policyVersion:'arena-single-4',token:crypto.randomUUID(),wasActive:true,executionEnabled:true,expires:Date.now()+60000,blockers:[],status:'archived'}}});
 await tick();const button=t=>nodes.find(n=>n.textContent===t);
 await button('我已核對影響，繼續').onclick();
 const field=t=>nodes.find(n=>n.tag===t),submit=button('封存此帳號');
 field('input').value='確認封存';field('input').oninput();assert.ok(submit.disabled);
 if(!code){button('取消').onclick();assert.equal(calls.length,2)}
 else{field('select').value=code;field('select').onchange();field('textarea').value='  ';field('textarea').oninput();assert.ok(submit.disabled);
 field('textarea').value=' 測試 ';field('textarea').oninput();assert.equal(submit.disabled,false);await submit.onclick();assert.equal(calls[2].reason,code);assert.equal(calls[2].comment,'測試');button('關閉').onclick()}
 console.log('PASS',code||'cancel');
}

for(const cancel of [true,false]){
 nodes=[];const calls=[];
 openSingle({uid:'synthetic',name:'合成',valid:()=>true,done:()=>{},call:async d=>{
  calls.push(d);return {...d,token:crypto.randomUUID(),operationId:d.operationId||crypto.randomUUID(),
    expires:Date.now()+120000,archivedAtMs:Date.now(),status:d.action==='record'?'archived':'restored'};
 }});
 await tick();const button=t=>nodes.find(n=>n.textContent===t);
 await button('開始還原').onclick();
 const field=t=>nodes.find(n=>n.tag===t),submit=button('還原此帳號');
 field('input').value='確認還原';field('input').oninput();assert.ok(submit.disabled);
 if(cancel){button('取消').onclick();assert.equal(calls.length,1)}
 else{field('textarea').value='誤封存';field('textarea').oninput();assert.equal(submit.disabled,false);
 await submit.onclick();assert.equal(calls[1].action,'restore');button('關閉').onclick()}
 console.log('PASS',cancel?'restore cancel':'restore');
}
