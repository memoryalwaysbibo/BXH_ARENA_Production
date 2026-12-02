'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createOnsiteOperation}=require('../modules/management-v2/v1-roster-sync-p0/onsite-operation.cjs');
function fixture(){
 const records=new Map(),sent=[];let n=0,current=true,verified=false,fail=false;
 const storage={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)};
 const run=createOnsiteOperation({storage,newId:()=>('test-operation-'+String(++n)),digest:async x=>require('node:crypto').createHash('sha256').update(x).digest('hex'),
  send:async x=>{sent.push(x);if(fail)throw Error('network');return {ok:true,operationId:x.operationId};},
  verify:async()=>verified,isCurrent:()=>current});
 return {run,records,sent,input:{uid:'u',code:'BXH-DEMO',roomId:'id',names:['Guest']},
  verify:()=>verified=true,disconnect:()=>fail=true,reconnect:()=>fail=false,switchRoom:()=>current=false};
}
test('unknown response preserves id through retry and confirms only verified receipt',async()=>{
 const x=fixture();x.disconnect();const a=await x.run(x.input);assert.equal(a.status,'pending');
 x.reconnect();const b=await x.run(x.input);assert.equal(b.operationId,a.operationId);
 x.verify();const c=await x.run(x.input);assert.equal(c.status,'confirmed');assert.equal(x.records.size,0);
 assert.equal(new Set(x.sent.map(r=>r.operationId)).size,1);
});
test('different payload cannot overwrite pending receipt',async()=>{
 const x=fixture();await x.run(x.input);
 assert.equal((await x.run({...x.input,names:['Other']})).status,'pending-other-operation');
 assert.equal(x.sent.length,1);assert.equal(x.records.size,1);
});
test('context change before send blocks while retaining pending operation',async()=>{
 const x=fixture();await x.run(x.input);x.switchRoom();
 await assert.rejects(x.run(x.input),/room-context-changed/);assert.equal(x.sent.length,1);assert.equal(x.records.size,1);
});
