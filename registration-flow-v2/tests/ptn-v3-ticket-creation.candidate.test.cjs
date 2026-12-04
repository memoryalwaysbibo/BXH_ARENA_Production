'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createTicketRoomHandler}=require('../backend/ticket-room-create.cjs');
const {createTicketExpansionHandler}=require('../backend/ticket-expansion.cjs');
const {createHash}=require('node:crypto');
function fixture({allow=false}={}){
 const now=1800000000000,uid='owner',id='BXH-SO-'+'A'.repeat(24),code='PTN-V3QA01';
 const rows=new Map([
  ['users/'+uid,{active:true,role:'player',partnerOrganizer:{status:'active',scope:'manual',organizationId:'org',expiresAtMs:now+86400000}}],
  ['systemSettings/commerceTicketPtnSaleV1',{enabled:true,productIds:{'32':'ptn-32'}}],
  ['commerceTickets/'+id,{version:2,id,orderId:id,ownerUid:uid,status:'available',boundRoomCode:null,boundRoomId:null,addedCapacity:0,expiresAt:null,capacity:32,contractCode:null}],
  ['commerceOrders/'+id,{id,ownerUid:uid,ticketPurchaseVersion:3,paymentStatus:'paid',deliveryStatus:'delivered',ticketOrganizationId:'org',contractCode:null,amountTwd:300,productSnapshot:{id:'ptn-32',delivery:{kind:'ticket',assetId:'32',quantity:1,durationDays:0}}}]
 ]);
 const snap=(source,path)=>({id:path.split('/').at(-1),ref:db.doc(path),exists:source.has(path),data:()=>source.get(path)});
 const db={doc(path){return {path,get:async()=>snap(rows,path),collection(n){const ref=path+'/'+n;return {doc(id){return db.doc(ref+'/'+id);},where(k,op,v){return {path:ref,filter:[k,op,v],orderBy(key){return {...this,sort:key,limit(max){return {...this,max};}};}};}};}};},async runTransaction(fn){const draft=structuredClone(rows);const tx={get:async r=>r.filter?{docs:[...draft].filter(([p,v])=>p.startsWith(r.path+'/')&&v[r.filter[0]]===r.filter[2]).sort((a,b)=>a[1][r.sort]-b[1][r.sort]).slice(0,r.max).map(([p])=>snap(draft,p))}:snap(draft,r.path),getAll:async(...rs)=>rs.map(r=>snap(draft,r.path)),create(r,v){assert(!draft.has(r.path));draft.set(r.path,v);},update(r,v){draft.set(r.path,{...draft.get(r.path),...v});},set(r,v){draft.set(r.path,{...draft.get(r.path),...v});}};const result=await fn(tx);rows.clear();for(const [k,v] of draft)rows.set(k,v);return result;}};
 const handler=createTicketRoomHandler({db,clock:()=>now,newPartnerCode:()=>code,...(allow?{allowV3:async()=>true}:{})});
 const request={auth:{uid},app:{},data:{action:'create-ticket-room',ticketId:id,operationId:'v3-create-001',name:'V3 candidate',location:'Arena',stations:2,registrationOpenAt:now-1,registrationCloseAt:now+1000,startAt:now+2000,registrationFlowVersion:3}};
 return {rows,handler,request,id,code,uid,db,now};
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

async function expansionFixture(){
 const f=fixture({allow:true}),created=await f.handler(f.request),roomPath='tournaments/'+f.code,pubPath='publicTournaments/'+f.code,ledgerPath=roomPath+'/registrationV3State/ledger';
 const entPath='commerceEntitlements/'+createHash('sha256').update(JSON.stringify([f.uid,'room_expansion','tournament_expansion_1'])).digest('hex');
 f.rows.set('systemSettings/commerceRoomExpansionV1',{enabled:true,maxCapacity:192});f.rows.set(entPath,{ownerUid:f.uid,kind:'room_expansion',assetId:'tournament_expansion_1',status:'active',expiresAt:null,quantity:5});
 const l=f.rows.get(ledgerPath);Object.assign(l,{occupiedCount:32,pendingReviewCount:32,waitlistCapacity:3,waitlistCount:3,sequence:35,revision:35});
 for(const p of [roomPath,pubPath])Object.assign(f.rows.get(p),{waitlistEnabled:true,waitlistCapacity:3,waitlistCount:3,occupiedCount:32,pendingReviewCount:32,availableCount:0,registrationSummaryRevision:35});
 for(let i=33;i<=35;i++)f.rows.set(roomPath+'/registrationV3Holds/w'+i,{uid:'w'+i,sequence:i,status:'waitlist',attemptId:'attempt-'+i});
 const req={auth:{uid:f.uid},app:{},data:{action:'ticket-room-expand',code:f.code,roomId:created.roomId,operationId:'expansion-001',quantity:2}};
 return {...f,roomPath,pubPath,ledgerPath,entPath,req,expand:createTicketExpansionHandler({db:f.db,clock:()=>f.now,allowV3:async()=>true})};
}
test('V3 expansion atomically consumes exactly two credits and promotes FIFO to pending review, without duplicate deduction',async()=>{
 const f=await expansionFixture(),result=await f.expand(f.req);assert.equal(result.capacityAfter,34);assert.equal(f.rows.get(f.entPath).quantity,3);
 const l=f.rows.get(f.ledgerPath);assert.equal(l.capacity,34);assert.equal(l.occupiedCount,34);assert.equal(l.pendingReviewCount,34);assert.equal(l.waitlistCount,1);assert.equal(l.confirmedCount,0);assert.equal(l.formalRevision,0);
 for(const i of [33,34])assert.equal(f.rows.get(f.roomPath+'/registrationV3Holds/w'+i).status,'pending_review');assert.equal(f.rows.get(f.roomPath+'/registrationV3Holds/w35').status,'waitlist');
 for(const p of [f.roomPath,f.pubPath]){assert.equal(f.rows.get(p).capacity,34);assert.equal(f.rows.get(p).availableCount,0);assert.equal(f.rows.get(p).registrationSummaryRevision,l.revision);}
 assert.equal(f.rows.get('commerceTickets/'+f.id).addedCapacity,2);assert.equal((await f.expand(f.req)).replayed,true);assert.equal(f.rows.get(f.entPath).quantity,3);
 await assert.rejects(f.expand({...f.req,data:{...f.req.data,quantity:3}}),/operation-conflict/);
});
test('V3 expansion rejects disabled gate, mixed version, drift, insufficient credits, unauthorized manager and locked roster without writes',async()=>{
 for(const [change,reason] of [[f=>f.expand=createTicketExpansionHandler({db:f.db,clock:()=>f.now}),'expansion-room-unavailable'],[f=>f.rows.get(f.pubPath).registrationQueueVersion=2,'expansion-room-unavailable'],[f=>f.rows.get(f.ledgerPath).capacity=31,'registration-state-conflict'],[f=>f.rows.get(f.entPath).quantity=1,'insufficient-expansion-tickets'],[f=>f.req.auth.uid='delegate','permission-denied'],[f=>{let s=JSON.parse(f.rows.get(f.roomPath).data);s.rosterLocked=true;f.rows.get(f.roomPath).data=JSON.stringify(s);},'expansion-room-unavailable']]){const f=await expansionFixture();change(f);const before=structuredClone(f.rows);await assert.rejects(f.expand(f.req),new RegExp(reason));assert.deepEqual(f.rows,before);}
});

test('V3 creation stores waitlist capacity separately from purchased formal capacity',async()=>{
 const f=fixture({allow:true});f.request.data.waitlistCapacity=3;await f.handler(f.request);const l=f.rows.get('tournaments/'+f.code+'/registrationV3State/ledger');assert.equal(l.capacity,32);assert.equal(l.waitlistCapacity,3);assert.equal(l.waitlistCount,0);for(const prefix of ['tournaments/','publicTournaments/']){const r=f.rows.get(prefix+f.code);assert.equal(r.capacity,32);assert.equal(r.waitlistEnabled,true);assert.equal(r.waitlistCapacity,3);}
 for(const patch of [{waitlistCapacity:193},{waitlistCapacity:-1},{registrationFlowVersion:2,waitlistCapacity:3}]){const f=fixture({allow:true}),before=structuredClone(f.rows);await assert.rejects(f.handler({...f.request,data:{...f.request.data,...patch}}),/invalid-operation/);assert.deepEqual(f.rows,before);}
});
