'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createOnsiteOperation}=require('../modules/management-v2/v1-roster-sync-p0/onsite-operation.cjs');
function fixture(){
 const records=new Map(),sent=[];let n=0,current=true,verified=false,fail=false;
 const storage={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)};
 const run=createOnsiteOperation({storage,newId:()=>('test-operation-'+String(++n)),digest:async x=>require('node:crypto').createHash('sha256').update(x).digest('hex'),
  send:async x=>{sent.push(x);if(fail)throw Error('network');return {ok:true,roomId:x.roomId,operationId:x.operationId,addedCount:x.names.length,playerIds:x.names.map((_,i)=>'p'+i),registrationRosterRevision:1};},
  verify:async(_context,result)=>verified?{...result,verified:true}:null,isCurrent:()=>current});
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
test('late success of an earlier retry never clears a newer pending operation',async()=>{
 const data=new Map(),sent=[];let serial=0,releaseFirst,enteredFirst;
 const firstEntered=new Promise(resolve=>enteredFirst=resolve),firstVerified=new Promise(resolve=>releaseFirst=resolve);
 const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 let verifyCalls=0;
 const run=createOnsiteOperation({storage,newId:()=>('test-operation-'+String(++serial)),digest:async x=>require('node:crypto').createHash('sha256').update(x).digest('hex'),
  send:async x=>{sent.push(x);if(x.names[0]==='New')throw Error('network');return {ok:true,roomId:x.roomId,operationId:x.operationId,addedCount:1,playerIds:['p1'],registrationRosterRevision:1};},
  verify:async(_context,result)=>{if(++verifyCalls===1){enteredFirst();await firstVerified;}return {...result,verified:true};},isCurrent:()=>true});
 const input={uid:'u',code:'BXH-DEMO',roomId:'id',names:['Old']};
 const old=run(input);await firstEntered;
 assert.equal((await run(input)).status,'confirmed');assert.equal(data.size,0);
 const latest=await run({...input,names:['New']});assert.equal(latest.status,'pending');
 releaseFirst(true);assert.equal((await old).status,'confirmed');
 assert.equal(JSON.parse([...data.values()][0]).operationId,latest.operationId);
 assert.equal((await run(input)).status,'pending-other-operation');
});
test('payload is snapshotted before asynchronous hashing and invalid receipt stays pending',async()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 let resume,seen;
 const hashing=new Promise(resolve=>resume=resolve);
 const run=createOnsiteOperation({storage,newId:()=> 'test-operation-1',digest:async x=>{seen=x;await hashing;return require('node:crypto').createHash('sha256').update(x).digest('hex');},
  send:async x=>{assert.deepEqual(x.names,['Guest']);return {ok:true,roomId:'wrong-room',operationId:x.operationId,addedCount:1,playerIds:['p'],registrationRosterRevision:1};},
  verify:async()=>{throw Error('invalid receipt must never verify');},isCurrent:()=>true});
 const names=[' Guest '],p=run({uid:'u',code:'BXH-DEMO',roomId:'id',names});
 names[0]='Changed';resume();
 assert.equal((await p).status,'pending');assert.equal(seen,'["Guest"]');assert.equal(data.size,1);
});
test('read-back must verify exact participant IDs; superseded operation is not re-created',async()=>{
 const records=new Map(),storage={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)};
 let superseded=false;const sent=[];
 const run=createOnsiteOperation({storage,newId:()=> 'test-operation-1',digest:async x=>require('node:crypto').createHash('sha256').update(x).digest('hex'),
  send:async x=>{sent.push(x);return {ok:true,roomId:x.roomId,operationId:x.operationId,addedCount:1,playerIds:['p1'],registrationRosterRevision:2};},
  verify:async(c,r)=>superseded?{ok:false,reason:'operation-superseded',roomId:r.roomId,operationId:r.operationId,registrationRosterRevision:3}:{...r,verified:true,playerIds:['different']},
  isCurrent:()=>true});
 const input={uid:'u',code:'BXH-DEMO',roomId:'id',names:['Guest']};
 assert.equal((await run(input)).status,'pending');
 superseded=true;assert.equal((await run(input)).status,'superseded');
 assert.equal(records.size,1);assert.equal(new Set(sent.map(r=>r.operationId)).size,1);
});
