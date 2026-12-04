'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createTicketRoomHandler}=require('../backend/ticket-room-create.cjs');
function fixture({allow=false}={}){
 const now=1800000000000,uid='owner',id='BXH-SO-'+'A'.repeat(24),code='PTN-V3QA01';
 const rows=new Map([
  ['users/'+uid,{active:true,role:'player',partnerOrganizer:{status:'active',scope:'manual',organizationId:'org',expiresAtMs:now+86400000}}],
  ['systemSettings/commerceTicketPtnSaleV1',{enabled:true,productIds:{'32':'ptn-32'}}],
  ['commerceTickets/'+id,{version:2,id,orderId:id,ownerUid:uid,status:'available',boundRoomCode:null,boundRoomId:null,addedCapacity:0,expiresAt:null,capacity:32,contractCode:null}],
  ['commerceOrders/'+id,{id,ownerUid:uid,ticketPurchaseVersion:3,paymentStatus:'paid',deliveryStatus:'delivered',ticketOrganizationId:'org',contractCode:null,amountTwd:300,productSnapshot:{id:'ptn-32',delivery:{kind:'ticket',assetId:'32',quantity:1,durationDays:0}}}]
 ]);
 const snap=(source,path)=>({exists:source.has(path),data:()=>source.get(path)});
 const db={doc(path){return {path,get:async()=>snap(rows,path),collection(n){return {doc(id){return db.doc(path+'/'+n+'/'+id);}}}};},async runTransaction(fn){const draft=structuredClone(rows);const tx={get:async r=>snap(draft,r.path),getAll:async(...rs)=>rs.map(r=>snap(draft,r.path)),create(r,v){assert(!draft.has(r.path));draft.set(r.path,v);},update(r,v){draft.set(r.path,{...draft.get(r.path),...v});},set(r,v){draft.set(r.path,{...draft.get(r.path),...v});}};const result=await fn(tx);rows.clear();for(const [k,v] of draft)rows.set(k,v);return result;}};
 const handler=createTicketRoomHandler({db,clock:()=>now,newPartnerCode:()=>code,...(allow?{allowV3:async()=>true}:{})});
 const request={auth:{uid},app:{},data:{action:'create-ticket-room',ticketId:id,operationId:'v3-create-001',name:'V3 candidate',location:'Arena',stations:2,registrationOpenAt:now-1,registrationCloseAt:now+1000,startAt:now+2000,registrationFlowVersion:3}};
 return {rows,handler,request,id,code,uid};
}
test('default gate refuses V3 without reserving the paid ticket or creating room',async()=>{const f=fixture(),before=structuredClone(f.rows);await assert.rejects(f.handler(f.request),/registration-v3-disabled/);assert.deepEqual(f.rows,before);});
test('candidate atomic PTN V3 creates bound ticket, private/public projections and exact ticket-capacity ledger',async()=>{
 const f=fixture({allow:true}),r=await f.handler(f.request);const room=f.rows.get('tournaments/'+f.code),pub=f.rows.get('publicTournaments/'+f.code),l=f.rows.get('tournaments/'+f.code+'/registrationV3State/ledger');
 assert.equal(r.code,f.code);assert.equal(room.registrationFlowVersion,3);assert.equal(pub.registrationFlowVersion,3);assert.equal(room.registrationQueueVersion,undefined);assert.equal(pub.registrationQueueVersion,undefined);assert.equal(JSON.parse(room.data).meta.registrationFlowVersion,3);assert.equal(JSON.parse(pub.bracketView).meta.registrationFlowVersion,3);assert.equal(l.capacity,32);assert.equal(l.occupiedCount,0);assert.equal(room.ticketAccessV1.baseCapacity,32);assert.equal(f.rows.get('commerceTickets/'+f.id).status,'reserved');assert.equal(f.rows.get('commerceTicketRoomGates/'+f.code).roomId,r.roomId);
 assert.equal((await f.handler(f.request)).replayed,true);await assert.rejects(f.handler({...f.request,data:{...f.request.data,registrationFlowVersion:2}}),/operation-conflict/);
});
test('V3 authorization never overrides invalid ticket, order, grant, or caller supplied capacity',async()=>{
 for(const [path,patch] of [['commerceTickets/',{status:'consumed'}],['commerceTickets/',{ownerUid:'other'}],['commerceOrders/',{paymentStatus:'unpaid'}],['commerceOrders/',{ownerUid:'other'}],['users/',{active:false}]]){const f=fixture({allow:true}),key=path+(path==='users/'?f.uid:f.id);Object.assign(f.rows.get(key),patch);const before=structuredClone(f.rows);await assert.rejects(f.handler(f.request));assert.deepEqual(f.rows,before);}
 const f=fixture({allow:true}),before=structuredClone(f.rows);await assert.rejects(f.handler({...f.request,data:{...f.request.data,capacity:192}}),/invalid-operation/);assert.deepEqual(f.rows,before);
});
test('omitted version remains V2 and does not create V3 ledger',async()=>{const f=fixture({allow:true});delete f.request.data.registrationFlowVersion;await f.handler(f.request);assert.equal(f.rows.get('tournaments/'+f.code).registrationQueueVersion,2);assert.equal(f.rows.get('tournaments/'+f.code).registrationFlowVersion,undefined);assert(!f.rows.has('tournaments/'+f.code+'/registrationV3State/ledger'));});
