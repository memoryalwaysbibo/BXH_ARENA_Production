'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createTicketRoomHandler,createTicketRoomStateHandler}=require('../backend/ticket-room-create.cjs');
const {createTicketExpansionHandler}=require('../backend/ticket-expansion.cjs');
const {createDrawHandler,createStartHandler,createTicketScoreHandler}=require('../backend/lifecycle.cjs');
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
 const db={doc(path){return {path,id:path.split("/").at(-1),get:async()=>snap(rows,path),collection(n){const ref=path+'/'+n;return {doc(id){return db.doc(ref+'/'+id);},where(k,op,v){return {path:ref,filter:[k,op,v],limit(max){return {...this,max};},orderBy(key){return {...this,sort:key,limit(max){return {...this,max};}};}};}};}};},async runTransaction(fn){const draft=structuredClone(rows);const tx={get:async r=>r.filter?{docs:[...draft].filter(([p,v])=>p.startsWith(r.path+'/')&&v[r.filter[0]]===r.filter[2]).sort((a,b)=>a[1][r.sort]-b[1][r.sort]).slice(0,r.max).map(([p])=>snap(draft,p)),get size(){return this.docs.length;},get empty(){return this.docs.length===0;}}:snap(draft,r.path),getAll:async(...rs)=>rs.map(r=>snap(draft,r.path)),create(r,v){assert(!draft.has(r.path));draft.set(r.path,v);},update(r,v){draft.set(r.path,{...draft.get(r.path),...v});},set(r,v){draft.set(r.path,{...draft.get(r.path),...v});}};const result=await fn(tx);rows.clear();for(const [k,v] of draft)rows.set(k,v);return result;}};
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
 f.rows.set('systemSettings/commerceRoomExpansionV1',{enabled:true,maxCapacity:192,reservationVersion:1});f.rows.set(entPath,{ownerUid:f.uid,kind:'room_expansion',assetId:'tournament_expansion_1',status:'active',expiresAt:null,quantity:5});
 const l=f.rows.get(ledgerPath);Object.assign(l,{occupiedCount:32,pendingReviewCount:32,waitlistCapacity:3,waitlistCount:3,sequence:35,revision:35});
 for(const p of [roomPath,pubPath])Object.assign(f.rows.get(p),{waitlistEnabled:true,waitlistCapacity:3,waitlistCount:3,occupiedCount:32,pendingReviewCount:32,availableCount:0,registrationSummaryRevision:35});
 for(let i=33;i<=35;i++)f.rows.set(roomPath+'/registrationV3Holds/w'+i,{uid:'w'+i,sequence:i,status:'waitlist',attemptId:'attempt-'+i});
 const req={auth:{uid:f.uid},app:{},data:{action:'ticket-room-reserve-expansion',code:f.code,roomId:created.roomId,operationId:'expansion-001',quantity:2}};
 return {...f,roomPath,pubPath,ledgerPath,entPath,req,expand:createTicketExpansionHandler({db:f.db,clock:()=>f.now,allowV3:async()=>true})};
}
test('V3 expansion atomically reserves exactly two credits and promotes FIFO to pending review, without duplicate deduction',async()=>{
 const f=await expansionFixture(),result=await f.expand(f.req);assert.equal(result.capacityAfter,34);assert.equal(f.rows.get(f.entPath).quantity,3);assert.equal(f.rows.get(f.entPath).expansionReservedCount,2);assert.equal(f.rows.get(f.entPath).lastUsedAt,undefined);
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

async function readyV3Room(){
 const f=fixture({allow:true}),created=await f.handler(f.request),privatePath='tournaments/'+f.code,publicPath='publicTournaments/'+f.code,ledgerPath=privatePath+'/registrationV3State/ledger';
 const players=['p1','p2'].map(id=>({id,name:id,registrationId:id,registrationUid:id,source:'online',checkedIn:true}));
 for(const p of players)f.rows.set(privatePath+'/registrations/'+p.registrationId,{uid:p.registrationId,status:'confirmed',registrationFlowVersion:3});
 for(const [path,key] of [[privatePath,'data'],[publicPath,'bracketView']]){const r=f.rows.get(path),s=JSON.parse(r[key]);s.players=players;s.registrationRosterRevision=2;r[key]=JSON.stringify(s);Object.assign(r,{confirmedCount:2,occupiedCount:2,pendingReviewCount:0,availableCount:30,registrationFormalRevision:2,registrationSummaryRevision:4});}
 Object.assign(f.rows.get(ledgerPath),{occupiedCount:2,confirmedCount:2,pendingReviewCount:0,sequence:2,revision:4,formalRevision:2});
 const ctx={db:f.db,clock:()=>f.now,allowV3:async()=>true};const request=(data)=>({auth:{uid:f.uid},app:{},data:{code:f.code,roomId:created.roomId,rosterRevision:2,...data}});
 return {...f,ctx,request,privatePath,publicPath,ledgerPath,roomId:created.roomId};
}
test('PTN V3 candidate draws confirmed roster and consumes bound ticket exactly once on start',async()=>{
 const f=await readyV3Room(),draw=createDrawHandler(f.ctx),start=createStartHandler(f.ctx);const r=await draw(f.request({baseDrawId:null,operationId:'draw-v3-001'}));assert.ok(r.drawId);assert.equal(f.rows.get('commerceTickets/'+f.id).status,'reserved');assert.equal((await draw(f.request({baseDrawId:null,operationId:'draw-v3-001'}))).replayed,true);
 const req=f.request({drawId:r.drawId,operationId:'start-v3-001',confirmEarlyStart:true});assert.equal((await start(req)).ok,true);assert.equal(f.rows.get('commerceTickets/'+f.id).status,'consumed');assert.equal((await start(req)).replayed,true);assert.equal(f.rows.get(f.privatePath).tournamentPhase,'live');assert.equal(f.rows.get(f.publicPath).tournamentPhase,'live');
});
test('PTN V3 draw refuses pending review, stale mirror revision and default disabled gate without consuming ticket',async()=>{
 for(const [change,reason] of [[f=>{const l=f.rows.get(f.ledgerPath);l.pendingReviewCount=1;l.occupiedCount=3;},'registration-queue-pending'],[f=>f.rows.get(f.publicPath).registrationFormalRevision=1,'registration-roster-stale'],[f=>f.ctx.allowV3=async()=>false,'registration-queue-disabled']]){const f=await readyV3Room();change(f);const before=structuredClone(f.rows);await assert.rejects(createDrawHandler(f.ctx)(f.request({baseDrawId:null,operationId:'draw-v3-001'})),new RegExp(reason));assert.deepEqual(f.rows,before);}
});

test('PTN V3 owner scoring uses consumed ticket and preserves public result and duplicate receipt',async()=>{
 const f=await readyV3Room(),r=await createDrawHandler(f.ctx)(f.request({baseDrawId:null,operationId:'draw-v3-003'}));await createStartHandler(f.ctx)(f.request({drawId:r.drawId,operationId:'start-v3-003',confirmEarlyStart:true}));
 const score=createTicketScoreHandler(f.ctx),command=(op,kind,extra={})=>{const m=JSON.parse(f.rows.get(f.privatePath).data).matches[0];return {auth:{uid:f.uid},app:{},data:{action:'ticket-room-score',code:f.code,roomId:f.roomId,operationId:op,matchId:m.id,matchUpdatedAt:m.updatedAt||0,command:kind,...extra}};};
 const first=command('score-v3-001','score',{side:'A',finish:'extreme'});await score(first);assert.equal((await score(first)).replayed,true);await score(command('score-v3-002','score',{side:'A',finish:'spin'}));await score(command('score-v3-003','confirm'));const privateState=JSON.parse(f.rows.get(f.privatePath).data),pub=JSON.parse(f.rows.get(f.publicPath).bracketView);assert.equal(privateState.matches[0].scoreA,4);assert.equal(privateState.matches[0].log.length,2);assert(privateState.championId);assert.equal(pub.matches[0].winnerId,privateState.championId);
});

test('captured live PTN settlement proof accepts the candidate completed ticket-bound V3 room',{skip:!process.env.BXH_PTN_LIVE_SETTLEMENT_SOURCE},async()=>{
 const source=process.env.BXH_PTN_LIVE_SETTLEMENT_SOURCE,{verifyPtnSettlement}=require(source+'/ptn-settlement-proof.cjs'),core=require(source+'/ladder-settlement-core.js');
 const f=await readyV3Room(),r=await createDrawHandler(f.ctx)(f.request({baseDrawId:null,operationId:'draw-v3-004'}));await createStartHandler(f.ctx)(f.request({drawId:r.drawId,operationId:'start-v3-004',confirmEarlyStart:true}));const score=createTicketScoreHandler(f.ctx);
 for(const [i,kind,extra] of [[1,'score',{side:'A',finish:'extreme'}],[2,'score',{side:'A',finish:'spin'}],[3,'confirm',{}]]){const m=JSON.parse(f.rows.get(f.privatePath).data).matches[0];await score({auth:{uid:f.uid},app:{},data:{action:'ticket-room-score',code:f.code,roomId:f.roomId,operationId:'score-proof-'+i,matchId:m.id,matchUpdatedAt:m.updatedAt||0,command:kind,...extra}});}
 const top=f.rows.get(f.privatePath),pub=f.rows.get(f.publicPath),state=JSON.parse(top.data);const tx={getAll:async(...refs)=>refs.map(ref=>({data:()=>f.rows.get(ref.path)}))};const proof=await verifyPtnSettlement({db:f.db,tx,code:f.code,top,state,pub});assert.equal(proof.ok,true,JSON.stringify(proof));const profiles=Object.fromEntries(state.players.map(p=>[p.registrationUid,{active:true,role:'player',realName:p.name}]));const plan=core.buildPlan(top,state,profiles,{currentSeason:'S1',status:'active'},{ticket:true,scaleCapacity:proof.scaleCapacity});assert.equal(plan.rows.length,2);
 f.rows.get('commerceTickets/'+f.id).status='reserved';assert.equal((await verifyPtnSettlement({db:f.db,tx,code:f.code,top,state,pub})).ok,false);
});

async function reservationStartFixture(count){
 const f=await readyV3Room(),entPath='commerceEntitlements/'+createHash('sha256').update(JSON.stringify([f.uid,'room_expansion','tournament_expansion_1'])).digest('hex');
 const held=2,room=f.rows.get(f.privatePath),ticket=f.rows.get('commerceTickets/'+f.id);
 const reservation={version:1,ownerUid:f.uid,roomId:f.roomId,code:f.code,ticketId:f.id,status:'reserved',held,updatedAt:f.now-1};
 room.ticketAccessV1.addedCapacity=held;room.expansionReservationV1=reservation;
 Object.assign(ticket,{addedCapacity:held,expansionReservationV1:reservation});
 f.rows.set('systemSettings/commerceRoomExpansionV1',{enabled:true,maxCapacity:192,reservationVersion:1});
 f.rows.set(entPath,{ownerUid:f.uid,kind:'room_expansion',assetId:'tournament_expansion_1',status:'active',expiresAt:null,quantity:3,expansionReservedCount:held});
 const players=Array.from({length:count},(_,i)=>({id:'p'+(i+1),name:'P'+(i+1),registrationId:'p'+(i+1),registrationUid:'p'+(i+1),source:'online',checkedIn:true}));
 for(const p of players)f.rows.set(f.privatePath+'/registrations/'+p.registrationId,{uid:p.registrationId,status:'confirmed',registrationFlowVersion:3});
 for(const [path,key] of [[f.privatePath,'data'],[f.publicPath,'bracketView']]){const r=f.rows.get(path),s=JSON.parse(r[key]);s.players=players;s.registrationRosterRevision=2;s.meta.registrationCapacity=34;r[key]=JSON.stringify(s);Object.assign(r,{capacity:34,confirmedCount:count,occupiedCount:count,availableCount:34-count,registrationFormalRevision:2,registrationSummaryRevision:count+2});}
 Object.assign(f.rows.get(f.ledgerPath),{capacity:34,occupiedCount:count,confirmedCount:count,sequence:count,revision:count+2});
 return {...f,entPath};
}
test('555 V3 first start commits actual roster charge, releases unused reservation and replays without second charge',async()=>{
 for(const count of [2,33,34]){
  const f=await reservationStartFixture(count),r=await createDrawHandler(f.ctx)(f.request({baseDrawId:null,operationId:'draw-reservation-001'})),start=createStartHandler(f.ctx),charge=Math.max(0,count-32);
  const req=f.request({drawId:r.drawId,operationId:'start-reservation-001',confirmEarlyStart:true,expectedExpansionCharge:charge});
  const projection=await createTicketRoomStateHandler(f.ctx)({auth:{uid:f.uid},app:{},data:{action:'ticket-room-state',code:f.code}});
  assert.equal(projection.startConfirmationV1.expansionCharge,charge);assert.equal(projection.startConfirmationV1.expansionRelease,2-charge);
  const before=structuredClone(f.rows);
  await assert.rejects(start({...req,data:{...req.data,expectedExpansionCharge:charge+1}}),/expansion-confirmation-stale/);
  assert.deepEqual(f.rows,before);
  const result=await start(req);assert.equal(result.expansionCharge,charge);assert.equal(result.expansionRelease,2-charge);
  assert.equal(f.rows.get(f.entPath).quantity,3+2-charge);assert.equal(f.rows.get(f.entPath).expansionReservedCount,0);
  assert.equal(f.rows.get(f.entPath).lastUsedAt,charge?f.now:undefined);
  for(const p of [f.privatePath,f.publicPath,f.ledgerPath])assert.equal(f.rows.get(p).capacity,32+charge);
  assert.equal(f.rows.get('commerceTickets/'+f.id).addedCapacity,charge);assert.equal(f.rows.get('commerceTickets/'+f.id).status,'consumed');
  assert.equal(f.rows.get(f.privatePath).expansionReservationV1.status,'settled');
  const after=structuredClone(f.rows);assert.equal((await start(req)).replayed,true);assert.deepEqual(f.rows,after);
 }
});
test('555 V3 refuses old immediate charge endpoint and disabled or inconsistent reservation mode',async()=>{
 const f=await expansionFixture(),before=structuredClone(f.rows);
 await assert.rejects(f.expand({...f.req,data:{...f.req.data,action:'ticket-room-expand'}}),/expansion-unavailable/);assert.deepEqual(f.rows,before);
 const g=await reservationStartFixture(2);g.rows.get('commerceTickets/'+g.id).expansionReservationV1.held=3;
 const snapshot=structuredClone(g.rows);
 await assert.rejects(createDrawHandler(g.ctx)(g.request({baseDrawId:null,operationId:'draw-mismatch-001'})),/expansion-reservation-mismatch/);assert.deepEqual(g.rows,snapshot);
});
