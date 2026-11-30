'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {create}=require('../modules/main-app/prestart-recovery.js');
function fixture(){
 const code='BXH-TEST12',roomId='room',uid='super',store=new Map(),calls=[];
 const preview={ok:true,code,roomId,token:'a'.repeat(64)},result={ok:true,cancelled:true,drawId:'recovery-id',revision:2};
 const state={id:roomId,bracketSize:0,matches:[],bracketDraw:{id:result.drawId,revision:2,cancelled:true}};
 let current=true,applied=0,failOnce=false,readback=true,nextId=0;
 const ctx={code,roomId,uid,current:()=>current,storage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},operationId:()=>('operation-id-'+(++nextId)),changed(){},apply(s){assert.equal(s,state);applied++;},read:async()=>readback?{ok:true,data:state,publicData:{bracketSize:0,matches:[]}}:{ok:false},call:async r=>{calls.push(r);if(r.action==='preview')return preview;if(r.action==='verify')return {...result,verified:true};if(failOnce){failOnce=false;throw Error('timeout');}return result;}};
 return {ctx,preview,calls,store,setCurrent:v=>current=v,setReadback:v=>readback=v,loseResponse:()=>failOnce=true,applied:()=>applied};
}
test('preview performs no write; reviewed reason, transaction and independent readback',async()=>{
 const f=fixture(),c=create(f.ctx);const p=await c.preview();assert.equal(f.calls.length,1);
 await assert.rejects(c.apply(p,'short'),/invalid-operation/);assert.equal(f.calls.length,1);
 assert((await c.apply(p,'confirmed stale draw')).verified);assert.deepEqual(f.calls.map(r=>r.action),['preview','cancelUnusedDraw','verify']);assert.equal(f.applied(),1);assert.equal(f.store.size,0);
});
test('lost response persists exact operation through controller reload and readback retries',async()=>{
 const f=fixture(),c=create(f.ctx);f.loseResponse();await assert.rejects(c.apply(f.preview,'confirmed stale draw'),/timeout/);assert.equal(f.store.size,1);assert(c.blocked());
 const retry=create(f.ctx),id=retry.pending().operationId;f.setReadback(false);await assert.rejects(retry.retry(),/recovery-readback-unconfirmed/);assert.equal(f.applied(),0);assert.equal(f.store.size,1);
 f.setReadback(true);assert((await retry.retry()).verified);assert(f.calls.filter(r=>r.action==='cancelUnusedDraw').every(r=>r.operationId===id));assert.equal(f.applied(),1);assert.equal(f.store.size,0);assert.equal(retry.blocked(),false);
});
test('stale session and mismatched preview cannot send a write',async()=>{
 const f=fixture(),c=create(f.ctx);await assert.rejects(c.apply({...f.preview,roomId:'other'},'confirmed stale draw'),/invalid-operation/);f.setCurrent(false);await assert.rejects(c.apply(f.preview,'confirmed stale draw'),/recovery-busy/);assert.equal(f.calls.length,0);
});
