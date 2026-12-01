'use strict';
const assert=require('node:assert/strict');
const {test,after}=require('node:test');
const {randomBytes}=require('node:crypto');
const {db,service,handlers,audit,drainAll,candidateRequire}=require('./harness.cjs');
const {createApi}=candidateRequire('api.cjs');
const {createTicketRoomHandler,createTicketRoomStateHandler,createTicketStationsHandler}=candidateRequire('ticket-room-create.cjs');
const {createStartHandler,createDrawHandler,createTicketScoreHandler,forfeitMatchAvailable,ticketRoundBlocked,ticketBronzeBlocked}=candidateRequire('lifecycle.cjs');
after(()=>db.terminate());

// Counts SDK transaction document operations and nontransactional read calls
// in the demo project. Direct reads are partitioned into service and explicitly
// marked test-harness observations;
// query index entries, BulkWriter, fixtures outside phases, listeners and
// network-level retries are not measured. No production code is instrumented.
function transactionMeter(store){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-bxh-registration-v2');
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8197');
 const original=store.runTransaction, hadOwn=Object.hasOwn(store,'runTransaction');
 const phases={};let active=null;
 const {AsyncLocalStorage}=require('node:async_hooks');
 const scope=new AsyncLocalStorage(), restores=[];
 // Wrap only the public SDK entry points; nested getAll calls made by a
 // DocumentReference.get must not be counted twice. A transaction callback
 // has its own scope so its reads remain solely in the transaction meter.
 function wrapRead(object,key,kind){
  let owner=object;
  while(owner&&!Object.hasOwn(owner,key))owner=Object.getPrototypeOf(owner);
  assert(owner,'missing SDK read entry: '+kind);
  const descriptor=Object.getOwnPropertyDescriptor(owner,key);
  assert.equal(typeof descriptor.value,'function');
  const original=descriptor.value;
  Object.defineProperty(owner,key,{...descriptor,value:async function(...args){
   const phase=active;
   const context=scope.getStore();
   if(!phase||(context&&context!=='observation'))return original.apply(this,args);
   const bucket=(context==='observation'?phase.observationReads:phase.directReads)[kind];bucket.calls++;
   try{
    const result=await scope.run('direct',()=>original.apply(this,args));
    const count=kind==='query'?result.size:kind==='getAll'?result.length:1;
    assert(Number.isSafeInteger(count)&&count>=0);
    bucket.documents+=count;return result;
   }catch(error){bucket.failures++;throw error;}
  }});
  restores.push(()=>Object.defineProperty(owner,key,descriptor));
 }
 wrapRead(store.doc('_meter/probe'),'get','document');
 wrapRead(store.collection('_meter').where('probe','==',true),'get','query');
 wrapRead(store,'getAll','getAll');
 const readBuckets=()=>Object.fromEntries(['document','query','getAll'].map(kind=>[kind,{calls:0,documents:0,failures:0}]));
 // Successful direct writes are counted at public SDK boundaries only.
 // DocumentReference methods may internally commit a WriteBatch; the scope
 // prevents double counting and also excludes transaction-internal commits.
 function wrapWrite(object,key,kind){
  let owner=object;
  while(owner&&!Object.hasOwn(owner,key))owner=Object.getPrototypeOf(owner);
  assert(owner,'missing SDK write entry: '+key);
  const descriptor=Object.getOwnPropertyDescriptor(owner,key);
  assert.equal(typeof descriptor.value,'function');
  const original=descriptor.value;
  Object.defineProperty(owner,key,{...descriptor,value:async function(...args){
   const phase=active,context=scope.getStore();
   if(!phase||(context&&context!=='observation'))return original.apply(this,args);
   const bucket=(context==='observation'?phase.observationWrites:phase.directWrites)[kind];
   bucket.calls++;
   try{
    const result=await scope.run('direct',()=>original.apply(this,args));
    const count=kind==='batch'?result.length:1;
    assert(Number.isSafeInteger(count)&&count>=0);
    bucket.documents+=count;return result;
   }catch(error){bucket.failures++;throw error;}
  }});
  restores.push(()=>Object.defineProperty(owner,key,descriptor));
 }
 for(const key of ['create','set','update','delete'])wrapWrite(store.doc('_meter/probe'),key,'document');
 wrapWrite(store.batch(),'commit','batch');
 const writeBuckets=()=>Object.fromEntries(['document','batch'].map(kind=>[kind,{calls:0,documents:0,failures:0}]));
 const empty=()=>({transactions:0,successfulTransactions:0,failedTransactions:0,
  attempts:0,attemptedDocumentReads:0,attemptedDocumentWrites:0,
  committedDocumentReads:0,committedDocumentWrites:0,failedReadCalls:0,
  directReads:readBuckets(),observationReads:readBuckets(),directWrites:writeBuckets(),observationWrites:writeBuckets()});
 store.runTransaction=async function(callback,options){
  const phase=active;
  if(!phase)return original.call(store,callback,options);
  phase.transactions++;
  let last;
  try{
   const result=await scope.run('transaction',()=>original.call(store,async tx=>{
    phase.attempts++;
    const attempt={reads:0,writes:0};last=attempt;
    let proxy;
    proxy=new Proxy(tx,{get(target,key){
     const value=Reflect.get(target,key,target);
     if(key==='get'||key==='getAll')return async(...args)=>{
      try{
       const result=await value.apply(target,args);
       const count=Array.isArray(result)?result.length:typeof result.size==='number'?result.size:1;
       attempt.reads+=count;phase.attemptedDocumentReads+=count;
       return result;
      }catch(error){phase.failedReadCalls++;throw error;}
     };
     if(['create','set','update','delete'].includes(key))return (...args)=>{
      const result=value.apply(target,args);
      attempt.writes++;phase.attemptedDocumentWrites++;
      return result===target?proxy:result;
     };
     return typeof value==='function'?value.bind(target):value;
    }});
    return scope.run('transaction',()=>callback(proxy));
   },options));
   phase.successfulTransactions++;
   phase.committedDocumentReads+=last?.reads||0;
   phase.committedDocumentWrites+=last?.writes||0;
   return result;
  }catch(error){phase.failedTransactions++;throw error;}
 };
 return {
  begin(name){assert(!active);assert(!Object.hasOwn(phases,name));active=phases[name]=empty();},
  end(){assert(active);active=null;},
  observe(callback){assert(active);assert(!scope.getStore());return scope.run('observation',callback);},
  async verifyDirectReads(){
   assert(!active);const probe=empty();active=probe;
   try{
    const ref=store.doc('_meter/probe');
    await ref.get();await store.getAll(ref);
    const result=await store.collection('_meter').where('probe','==',true).limit(1).get();
    assert.deepEqual(probe.directReads,{document:{calls:1,documents:1,failures:0},getAll:{calls:1,documents:1,failures:0},query:{calls:1,documents:result.size,failures:0}});
    await scope.run('observation',()=>ref.get());
    assert.deepEqual(probe.observationReads,{document:{calls:1,documents:1,failures:0},query:{calls:0,documents:0,failures:0},getAll:{calls:0,documents:0,failures:0}});
    await store.runTransaction(tx=>tx.get(ref));
    assert.equal(probe.committedDocumentReads,1);
    assert.equal(Object.values(probe.directReads).reduce((n,x)=>n+x.calls,0),3);
    const writeRef=store.doc('_meter/write-'+randomBytes(8).toString('hex'));
    const secondRef=store.doc(writeRef.path+'-second');
    await writeRef.create({probe:true});
    await writeRef.update({probe:false});
    await assert.rejects(writeRef.create({probe:true}));
    await store.batch().set(writeRef,{probe:true}).set(secondRef,{probe:true}).commit();
    await scope.run('observation',()=>secondRef.delete());
    await store.runTransaction(tx=>{tx.set(writeRef,{probe:false});});
    await writeRef.delete();
    assert.equal(probe.committedDocumentWrites,1);
    assert.deepEqual(probe.directWrites,{document:{calls:4,documents:3,failures:1},batch:{calls:1,documents:2,failures:0}});
    assert.deepEqual(probe.observationWrites,{document:{calls:1,documents:1,failures:0},batch:{calls:0,documents:0,failures:0}});
   }finally{active=null;}
  },
  report(){
   assert(!active);
   for(const p of Object.values(phases)){
    assert.equal(p.transactions,p.successfulTransactions+p.failedTransactions);
    assert.ok(p.attempts>=p.successfulTransactions);
    assert.ok(p.attemptedDocumentReads>=p.committedDocumentReads);
    assert.ok(p.attemptedDocumentWrites>=p.committedDocumentWrites);
   }
   return phases;
  },
  restore(){active=null;if(hadOwn)store.runTransaction=original;else delete store.runTransaction;for(const restore of restores.reverse())restore();}
 };
}

test('PTN prepaid expansion atomically updates canonical room, public mirror, ticket and inventory',async()=>{
 const {createHash}=require('node:crypto');
 const {createTicketExpansionHandler}=candidateRequire('ticket-expansion.cjs');
 const now=Date.now(),uid='expand-'+randomBytes(6).toString('hex');
 const config=db.doc('systemSettings/commerceRoomExpansionV1');
 const inventory=db.doc('commerceEntitlements/'+createHash('sha256').update(JSON.stringify([uid,'room_expansion','tournament_expansion_1'])).digest('hex'));
 const sale=db.doc('systemSettings/commerceTicketPtnSaleV1');
 const seatConfig=db.doc('systemConfig/refereeSeatsV1');
 const previousSale=await sale.get(),previousConfig=await config.get(),previousSeats=await seatConfig.get();
 const meter=transactionMeter(db);
 try{
  await meter.verifyDirectReads();
  await db.doc('users/'+uid).set({active:true,role:'player',partnerOrganizer:{status:'active',scope:'manual',organizationId:uid,expiresAtMs:now+86400000}});
  await inventory.set({ownerUid:uid,kind:'room_expansion',assetId:'tournament_expansion_1',status:'active',expiresAt:null,quantity:83});
  await sale.set({enabled:true,productIds:{'32':'expansion-fixture-32','64':'expansion-fixture-64','160':'expansion-fixture-160'}});
  const rooms=[];
  for(const base of [32,64,160]){
   const code='PTN-'+randomBytes(3).toString('hex').toUpperCase();
   const ticketId='BXH-SO-'+randomBytes(12).toString('hex').toUpperCase();
   const ticket=db.doc('commerceTickets/'+ticketId);
   await ticket.set({id:ticketId,orderId:ticketId,version:2,ownerUid:uid,status:'available',capacity:base,addedCapacity:0,boundRoomCode:null,boundRoomId:null,expiresAt:null,contractCode:null});
   await db.doc('commerceOrders/'+ticketId).set({id:ticketId,ownerUid:uid,ticketPurchaseVersion:3,paymentStatus:'paid',deliveryStatus:'delivered',
    ticketOrganizationId:uid,contractCode:null,amountTwd:({32:300,64:600,160:2000})[base],
    productSnapshot:{id:'expansion-fixture-'+base,delivery:{kind:'ticket',assetId:String(base),quantity:1,durationDays:0}}});
   const create=createTicketRoomHandler({db,clock:()=>now,newPartnerCode:()=>code});
   const {roomId}=await create({auth:{uid},app:{},data:{action:'create-ticket-room',ticketId,operationId:'create-'+base,name:'Expansion fixture',
    location:'test',stations:base===160?6:1,registrationOpenAt:now-1000,registrationCloseAt:now+1800000,startAt:now+3600000}});
   rooms.push({code,roomId,ticket,base,room:db.doc('tournaments/'+code),pub:db.doc('publicTournaments/'+code)});
  }
  const expand=createTicketExpansionHandler({db,clock:()=>now+1000});
  const request=(r,quantity,operationId)=>({auth:{uid},app:{},data:{action:'ticket-room-expand',code:r.code,roomId:r.roomId,quantity,operationId}});
  const [a,b]=rooms,first=request(a,8,'expansion-first');
  const readRoom=createTicketRoomStateHandler({db,clock:()=>now+1000});
  const read=(r,actor=uid)=>readRoom({auth:{uid:actor},app:{},data:{action:'ticket-room-state',code:r.code}});
  await config.set({enabled:false,maxCapacity:160});
  await assert.rejects(expand(first),/expansion-unavailable/);
  assert.equal((await read(a)).expansionEnabled,false);
  await config.set({enabled:true,maxCapacity:160});
  const initial=await read(a);assert.equal(initial.expansionEnabled,true);assert.equal(initial.expansionMaxCapacity,160);
  const delegate=uid+'-delegate';await db.doc('users/'+delegate).set({active:true,role:'player'});
  await a.room.update({ptnDelegateUid:delegate});
  assert.equal((await read(a,delegate)).expansionEnabled,false);
  await assert.rejects(expand({...first,auth:{uid:delegate}}),/permission-denied/);
  await assert.rejects(expand({...first,auth:{uid:'other'}}),/permission-denied/);
  await assert.rejects(expand({...first,app:null}),/permission-denied/);
  const duplicates=await Promise.all([expand(first),expand(first)]);
  assert.equal(duplicates.filter(r=>r.replayed).length,1);
  assert.equal(duplicates[0].capacityAfter,40);
  assert.equal((await inventory.get()).data().quantity,75);
  assert.equal((await read(a)).capacity,40);
  await assert.rejects(expand(request(a,9,'expansion-first')),/operation-conflict/);
  const second=await expand(request(b,12,'expansion-second'));
  assert.equal(second.capacityAfter,76);assert.equal(second.balanceAfter,63);
  for(const [r,total,added] of [[a,40,8],[b,76,12]]){
   const [priv,pub,ticket]=await db.getAll(r.room,r.pub,r.ticket);
   assert.equal(priv.data().capacity,total);assert.equal(pub.data().capacity,total);
   assert.equal(JSON.parse(priv.data().data).meta.registrationCapacity,total);
   assert.equal(JSON.parse(pub.data().bracketView).meta.registrationCapacity,total);
   assert.equal(priv.data().ticketAccessV1.baseCapacity,r.base);
   assert.equal(priv.data().ticketAccessV1.addedCapacity,added);
   assert.equal(ticket.data().capacity,r.base);assert.equal(ticket.data().addedCapacity,added);
   assert.equal(pub.data().ticketAccessV1,undefined);
   assert.equal(pub.data().ownerUid,undefined);
  }
  // The existing station count operation must preserve paid expansion capacity.
  const priorResize=(await a.room.get()).data();
  const resize=createTicketStationsHandler({db,clock:()=>now+1500});
  const resizeRequest={auth:{uid},app:{},data:{action:'ticket-room-stations',code:a.code,roomId:a.roomId,operationId:'expansion-resize',expectedUpdatedAt:priorResize.updatedAt,stations:2}};
  assert.equal((await resize(resizeRequest)).ok,true);
  assert.equal((await resize(resizeRequest)).replayed,true);
  const [resized,resizedPublic,resizedTicket,resizedInventory]=await db.getAll(a.room,a.pub,a.ticket,inventory);
  assert.equal(resized.data().capacity,40);
  assert.equal(resizedPublic.data().capacity,40);
  assert.equal(JSON.parse(resized.data().data).meta.registrationCapacity,40);
  assert.equal(JSON.parse(resizedPublic.data().bracketView).meta.registrationCapacity,40);
  assert.equal(JSON.parse(resized.data().data).meta.stations,2);
  assert.equal(JSON.parse(resizedPublic.data().bracketView).meta.stations,2);
  assert.equal(resizedTicket.data().addedCapacity,8);
  assert.equal(resizedInventory.data().quantity,63);
  await assert.rejects(expand(request(a,64,'expansion-insufficient')),/insufficient-expansion-tickets/);
  await config.set({enabled:true,maxCapacity:45});
  await assert.rejects(expand(request(a,6,'expansion-overflow')),/invalid-expansion-capacity/);
  await config.set({enabled:true,maxCapacity:160});
  // A conflicting mirror must not deduct or partly update inventory.
  await a.pub.update({capacity:41});
  await assert.rejects(expand(request(a,1,'expansion-stale')),/ticket-capacity-invalid/);
  await a.pub.update({capacity:40});
  // V3 is official-room-only. Even a malformed mixed-version PTN must not
  // debit expansion inventory or write V2 capacity into a V3-owned projection.
  for(const [label,doc,field] of [['private',a.room,null],['public',a.pub,null],
    ['private-state',a.room,'data'],['public-state',a.pub,'bracketView'],
    ['private-meta',a.room,'data'],['public-meta',a.pub,'bracketView']]){
   const original=(await doc.get()).data();
   try{
    if(field){
     const state=JSON.parse(original[field]);
     if(label.endsWith('meta'))state.meta.registrationFlowVersion=3;
     else state.registrationFlowVersion=3;
     await doc.update({[field]:JSON.stringify(state)});
    }else await doc.update({registrationFlowVersion:3});
    const tracked=[a.room,a.pub,a.ticket,inventory];
    const before=await db.getAll(...tracked);
    if(label.startsWith('private'))assert.equal((await read(a)).expansionEnabled,false);
    await assert.rejects(expand(request(a,1,'expansion-v3-'+label)),/expansion-room-unavailable/);
    const after=await db.getAll(...tracked);
    assert.deepEqual(after.map(x=>x.data()),before.map(x=>x.data()));
   }finally{await doc.set(original);}
  }
  await a.room.update({tournamentPhase:'live'});
  await assert.rejects(expand(request(a,1,'expansion-live')),/expansion-room-unavailable/);
  assert.equal((await inventory.get()).data().quantity,63);
  assert.equal((await a.room.get()).data().capacity,40);
  assert.equal((await a.ticket.get()).data().addedCapacity,8);
  await a.room.update({tournamentPhase:'waiting'});
  // The original ticket was 32; the expanded capacity must admit 40,
  // refuse the 41st, and use the same lifecycle/consumption as ordinary PTN.
  const players=Array.from({length:41},(_,i)=>uid+'-player-'+i);
  const batch=db.batch();
  for(const player of players)batch.set(db.doc('users/'+player),{active:true,role:'player',realName:'Fixture '+player,phone:'0000000000',profileCompleted:true});
  await batch.commit();
  const queue=service({requireRoomOwnership:true});
  const api=createApi({queue,family:handlers.family(db),enabled:async candidate=>candidate===a.code});
  for(const [i,player] of players.entries()){
   const operationId='expansion-join-'+i;
   const result=await api({auth:{uid:player},data:{action:'submit',code:a.code,operation:{route:'family',code:a.code,operationId,payload:{action:'join',code:a.code,operationId,childIds:[null],childEligibilityConfirmed:true}}}});
   assert.equal(result.operation.state,'queued');
  }
  await queue.drain(a.code,{limit:50,budgetMs:45000});
  const results=await Promise.all(players.map((player,i)=>queue.status(player,a.code,'expansion-join-'+i)));
  assert.equal(results.filter(x=>x.operation.state==='completed').length,40);
  assert.equal(results.filter(x=>x.operation.state==='rejected'&&x.operation.reason==='full').length,1);
  const fullState=JSON.parse((await a.room.get()).data().data);
  assert.equal(fullState.players.length,40);
  // A committed preview must never start with a stale roster after emergency expansion.
  const options={db,clock:()=>now+2000,enabled:async candidate=>candidate===a.code};
  const draw=createDrawHandler(options),start=createStartHandler(options);
  const firstDraw=await draw({auth:{uid},data:{code:a.code,roomId:a.roomId,rosterRevision:fullState.registrationRosterRevision,baseDrawId:null,operationId:'expansion-full-preview'}});
  assert.equal((await read(a)).drawReady,true);
  assert.equal((await a.ticket.get()).data().status,'reserved');
  // Emergency use: a real full room must admit the previously rejected player
  // after one additional coupon, without losing any confirmed registrations.
  const rejectedIndex=results.findIndex(x=>x.operation.state==='rejected'&&x.operation.reason==='full');
  assert.ok(rejectedIndex>=0);
  const emergency=await expand(request(a,1,'expansion-after-full'));
  assert.equal(emergency.capacityBefore,40);
  assert.equal(emergency.capacityAfter,41);
  assert.equal(emergency.balanceAfter,62);
  assert.equal((await read(a)).drawId,firstDraw.drawId);
  assert.equal((await read(a)).drawReady,true); // Capacity alone did not change eligible players.
  const retryId='expansion-join-after-full';
  const retry=await api({auth:{uid:players[rejectedIndex]},data:{action:'submit',code:a.code,operation:{route:'family',code:a.code,operationId:retryId,payload:{action:'join',code:a.code,operationId:retryId,childIds:[null],childEligibilityConfirmed:true}}}});
  assert.equal(retry.operation.state,'queued');
  await queue.drain(a.code,{limit:50,budgetMs:45000});
  assert.equal((await queue.status(players[rejectedIndex],a.code,retryId)).operation.state,'completed');
  const privateState=JSON.parse((await a.room.get()).data().data);
  assert.equal(privateState.players.length,41);
  assert.equal(new Set(privateState.players.map(p=>p.id)).size,41);
  assert.ok(fullState.players.every(p=>privateState.players.some(q=>q.id===p.id)));
  const lifecycle={code:a.code,roomId:a.roomId,rosterRevision:privateState.registrationRosterRevision};
  const changed=await read(a);
  assert.equal(changed.drawId,firstDraw.drawId);
  assert.equal(changed.drawReady,false);
  assert.equal(changed.eligibleCount,41);
  await assert.rejects(start({auth:{uid},data:{...lifecycle,drawId:firstDraw.drawId,confirmEarlyStart:true,operationId:'expansion-stale-start'}}),/bracket-roster-changed/);
  assert.equal((await a.room.get()).data().tournamentPhase,'waiting');
  assert.equal((await a.ticket.get()).data().status,'reserved');
  assert.equal((await inventory.get()).data().quantity,62);
  const drawn=await draw({auth:{uid},data:{...lifecycle,baseDrawId:firstDraw.drawId,operationId:'expansion-draw'}});
  assert.notEqual(drawn.drawId,firstDraw.drawId);
  assert.equal((await read(a)).drawReady,true);
  assert.equal((await a.ticket.get()).data().status,'reserved');
  await start({auth:{uid},data:{...lifecycle,drawId:drawn.drawId,confirmEarlyStart:true,operationId:'expansion-start'}});
  const startedTicket=(await a.ticket.get()).data();
  assert.equal((await read(a)).expansionEnabled,false);
  assert.equal(startedTicket.status,'consumed');assert.equal(startedTicket.capacity,32);assert.equal(startedTicket.addedCapacity,9);
  assert.equal((await a.room.get()).data().tournamentPhase,'live');
  assert.equal((await a.pub.get()).data().capacity,41);
  assert.equal((await inventory.get()).data().quantity,62);
  // First-stage acceptance target: 160 + 32 = 192, not a claim of live load.
  const c=rooms[2];
  // A configuration above the first-stage ceiling must fail closed, even for a small request.
  for(const maxCapacity of [193,320]){
   await config.set({enabled:true,maxCapacity});
   assert.equal((await read(c)).expansionEnabled,false);
   await assert.rejects(expand(request(c,1,'expansion-config-'+maxCapacity)),/expansion-unavailable/);
   assert.equal((await c.room.get()).data().capacity,160);
   assert.equal((await c.ticket.get()).data().addedCapacity,0);
   assert.equal((await inventory.get()).data().quantity,62);
  }
  await config.set({enabled:true,maxCapacity:192});
  assert.equal((await read(c)).expansionMaxCapacity,192);
  // Distinct operation IDs (e.g. two browser tabs) must not over-expand
  // or debit the same inventory twice when both target the final 32 places.
  const contenders=[request(c,32,'expansion-192'),request(c,32,'expansion-192-race')];
  meter.begin('expansion');
  const raceStarted=Date.now();
  const race=await Promise.allSettled(contenders.map(req=>expand(req)));
  const accepted=race.filter(r=>r.status==='fulfilled');
  const rejected=race.filter(r=>r.status==='rejected');
  assert.equal(accepted.length,1);
  assert.equal(rejected.length,1);
  assert.match(String(rejected[0].reason),/invalid-expansion-capacity/);
  const winnerIndex=race.findIndex(r=>r.status==='fulfilled');
  const patch=contenders[winnerIndex];
  const applied=accepted[0].value;
  assert.equal(applied.capacityAfter,192);
  assert.equal(applied.balanceBefore,62);
  assert.equal(applied.balanceAfter,30);
  assert.equal(applied.replayed,undefined);
  assert.equal((await expand(patch)).replayed,true);
  await assert.rejects(expand(contenders[1-winnerIndex]),/invalid-expansion-capacity/);
  console.info('PTN192 expansion contention emulator metrics',JSON.stringify({requests:2,accepted:1,rejected:1,capacity:192,debited:32,elapsedMs:Date.now()-raceStarted}));
  await assert.rejects(expand(request(c,1,'expansion-193')),/invalid-expansion-capacity/);
  meter.end();
  const [cPrivate,cPublic,cTicket,cInventory]=await db.getAll(c.room,c.pub,c.ticket,inventory);
  assert.equal(cPrivate.data().capacity,192);
  assert.equal(cPublic.data().capacity,192);
  assert.equal(JSON.parse(cPrivate.data().data).meta.registrationCapacity,192);
  assert.equal(JSON.parse(cPublic.data().bracketView).meta.registrationCapacity,192);
  assert.equal(cTicket.data().capacity,160);
  assert.equal(cTicket.data().addedCapacity,32);
  assert.equal(cInventory.data().quantity,30);
  // Exercise 193 simultaneous intake calls with a 192-place patched PTN.
  // Intake acceptance is distinct from final registration confirmation.
  const entrants=Array.from({length:193},(_,i)=>uid+'-large-'+i);
  const users=db.batch();
  for(const player of entrants)users.set(db.doc('users/'+player),{active:true,role:'player',realName:'Fixture '+player,phone:'0000000000',profileCompleted:true});
  await users.commit();
  const worker=service({requireRoomOwnership:true});
  const largeApi=createApi({queue:worker,family:handlers.family(db),enabled:async code=>code===c.code});
  meter.begin('intake');
  const started=Date.now();
  const intake=await Promise.all(entrants.map((player,i)=>{
   const operationId='large-join-'+i;
   return largeApi({auth:{uid:player},data:{action:'submit',code:c.code,operation:{route:'family',code:c.code,operationId,payload:{action:'join',code:c.code,operationId,childIds:[null],childEligibilityConfirmed:true}}}});
  }));
  const intakeMs=Date.now()-started;
  assert.equal(intake.filter(x=>x.operation.state==='queued').length,193);
  meter.end();meter.begin('queueDrain');
  const drainStarted=Date.now();
  await drainAll([worker],c.code);
  const drainMs=Date.now()-drainStarted;
  meter.end();
  const {summary,rows,jobs}=await audit(c.code,192);
  assert.equal(summary.confirmed,192);
  assert.equal(summary.waitlist,0);
  assert.equal(summary.completed,192);
  assert.equal(summary.rejected,1);
  assert.equal(jobs.filter(j=>j.state==='rejected'&&j.reason==='full').length,1);
  assert.equal(new Set(rows.filter(r=>r.status==='confirmed').map(r=>r.id)).size,192);
  const largePrivate=JSON.parse((await c.room.get()).data().data);
  assert.equal(largePrivate.players.length,192);
  assert.equal(new Set(largePrivate.players.map(p=>p.id)).size,192);
  // The captured roster projector defaults new confirmed players to checkedIn
  // when checkinRequired is false. This denotes automatic eligibility, not
  // evidence of physical attendance or execution of a check-in command.
  assert.equal(largePrivate.meta.checkinRequired,false);
  assert.equal(largePrivate.players.filter(p=>p.checkedIn===true).length,192);
  const largePublic=JSON.parse((await c.pub.get()).data().bracketView);
  assert.equal(largePublic.players.length,192);
  assert.deepEqual(largePublic.players.filter(p=>p.checkedIn===true).map(p=>p.id).sort(),
   largePrivate.players.map(p=>p.id).sort());
  console.info('PTN192 attendance policy emulator metrics',JSON.stringify({checkinRequired:false,automaticEligibleCount:192,physicalCheckinCommands:0}));
  // The existing QR callable supports BXH codes only. Exercise its real
  // handler against the expanded PTN, rather than silently treating automatic
  // eligibility as physical attendance. No production route is modified.
  const {createCheckinHandler}=require('../../qr-checkin/backend/firebase-callable.cjs');
  let checkinDbTouches=0;
  const forbiddenDb=new Proxy(db,{get(target,key,receiver){
   if(key==='doc'||key==='runTransaction'){
    checkinDbTouches++;
    throw Error('PTN check-in must reject before database access');
   }
   return Reflect.get(target,key,receiver);
  }});
  const checkin=createCheckinHandler(forbiddenDb,()=>{throw Error('PTN check-in must not read signing secret');});
  const sample=largePrivate.players[0];
  for(const action of ['configure','scan','manual','revoke']){
   await assert.rejects(checkin({auth:{uid:action==='scan'?sample.registrationUid||uid:uid},app:{},
    data:{code:c.code,action,playerId:sample.id,operationId:'ptn192-checkin-'+action}}),
    error=>error.code==='invalid-argument'&&error.message==='invalid-code');
  }
  assert.equal(checkinDbTouches,0);
  assert.deepEqual(JSON.parse((await c.room.get()).data().data),largePrivate);
  assert.deepEqual(JSON.parse((await c.pub.get()).data().bracketView),largePublic);
  for(const collection of ['checkinReceipts','checkinOperations','checkinAudit']){
   assert.equal((await c.room.collection(collection).limit(1).get()).empty,true);
  }
  console.info('PTN192 QR check-in boundary metrics',JSON.stringify({physicalCommandsRejected:4,handlerDatabaseTouches:checkinDbTouches,automaticEligibleCount:192}));
  const largeOptions={db,clock:()=>now+3000,enabled:async code=>code===c.code};
  const largeLifecycle={code:c.code,roomId:c.roomId,rosterRevision:largePrivate.registrationRosterRevision};
  meter.begin('draw');
  const drawStarted=Date.now();
  const largeDraw=await createDrawHandler(largeOptions)({auth:{uid},data:{...largeLifecycle,baseDrawId:null,operationId:'large-draw-192'}});
  const drawMs=Date.now()-drawStarted;
  meter.end();
  const drawnState=JSON.parse((await c.room.get()).data().data);
  assert.equal(drawnState.bracketSize,256);
  assert.equal(new Set(drawnState.matches.flatMap(m=>[m.a?.playerId,m.b?.playerId,m.winnerId]).filter(Boolean)).size,192);
  // Seat six distinct player accounts through the real PTN invitation flow before start.
  await seatConfig.set({enabled:true,perCourtScoringVerified:true,ticketSeatsEnabled:true});
  const refereeIds=Array.from({length:6},(_,i)=>uid+'-referee-'+(i+1));
  const refereeUsers=db.batch();
  for(const [i,ref] of refereeIds.entries())refereeUsers.set(db.doc('users/'+ref),{active:true,role:'player',realName:'Fixture referee '+(i+1)});
  await refereeUsers.commit();
  const {createTicketRefereeHandler}=candidateRequire('ticket-referee-seat.cjs');
  const referee=createTicketRefereeHandler(largeOptions);
  const seatCommand=(actor,seatAction,operationId,fields={})=>referee({auth:{uid:actor},app:{},data:{action:'ticket-room-referee',code:c.code,seatAction,operationId,...fields}});
  meter.begin('refereeSeating');
  for(const [i,ref] of refereeIds.entries()){
   const station=i+1;
   const ownerView=await seatCommand(uid,'view','large-seat-owner-view-'+station);
   const court=ownerView.refereeSeatControl.courts[station];
   assert.equal(court.main,null);
   const invite=await seatCommand(uid,'invite','large-seat-invite-'+station,{station,slot:'main',targetUid:ref,expectedCourtRevision:court.revision});
   await seatCommand(ref,'accept-invite','large-seat-accept-'+station,{station,slot:'main',requestId:invite.requestId});
   const waiting=await seatCommand(ref,'view','large-seat-waiting-'+station);
   assert.deepEqual(Object.keys(waiting.refereeSeatControl.courts),[String(station)]);
   assert.equal(waiting.refereeSeatControl.courts[station].main.uid,ref);
   assert.equal(waiting.phase,'waiting');
   assert.ok(waiting.bracket.every(m=>!m.canScore));
  }
  meter.end();meter.begin('start');
  const startStarted=Date.now();
  await createStartHandler(largeOptions)({auth:{uid},data:{...largeLifecycle,drawId:largeDraw.drawId,confirmEarlyStart:true,operationId:'large-start-192'}});
  const startMs=Date.now()-startStarted;
  meter.end();
  const [live,livePub,used,remaining]=await db.getAll(c.room,c.pub,c.ticket,inventory);
  assert.equal(live.data().tournamentPhase,'live');
  assert.equal(livePub.data().tournamentPhase,'live');
  assert.equal(live.data().capacity,192);
  assert.equal(livePub.data().capacity,192);
  assert.equal(used.data().status,'consumed');
  assert.equal(used.data().capacity,160);
  assert.equal(used.data().addedCapacity,32);
  assert.equal(remaining.data().quantity,30);
  // Each independent account may score only its own current main-seat match.
  const liveState=JSON.parse(live.data().data);
  meter.begin('liveSeatViews');
  const targets=await Promise.all(refereeIds.map(async(ref,i)=>{
   const station=i+1;
   const view=await seatCommand(ref,'view','large-seat-live-'+station);
   assert.deepEqual(Object.keys(view.refereeSeatControl.courts),[String(station)]);
   assert.equal(view.participants,undefined);
   assert.equal(view.bracket.length,1);
   assert.equal(view.bracket[0].canScore,true);
   const match=liveState.matches.find(m=>m.id===view.bracket[0].id);
   assert.ok(match&&Number(match.station)===station);
   return match;
  }));
  meter.end();
  assert.equal(new Set(targets.map(m=>m.id)).size,6);
  const score=createTicketScoreHandler(largeOptions);
  const wave=async(label,command,extra={})=>{
   const snap=(await meter.observe(()=>c.room.get())).data();
   const current=new Map(JSON.parse(snap.data).matches.map(m=>[m.id,m]));
   const requests=targets.map((m,i)=>({auth:{uid:refereeIds[i]},app:{},data:{action:'ticket-room-score',code:c.code,roomId:c.roomId,matchId:m.id,
    station:i+1,expectedCourtRevision:snap.refereeSeatsV1.courts[i+1].revision,
    matchUpdatedAt:current.get(m.id).updatedAt||0,operationId:'large-score-'+label+'-'+i,command,...extra}}));
   if(label==='first'){
    await assert.rejects(score({...requests[0],auth:{uid:refereeIds[1]}}),/permission-denied/);
    await assert.rejects(score({...requests[0],data:{...requests[0].data,expectedCourtRevision:requests[0].data.expectedCourtRevision+1}}),/seat-stale/);
   }
   const t=Date.now();
   const results=await Promise.all(requests.map(r=>score(r)));
   return {requests,results,ms:Date.now()-t};
  };
  meter.begin('firstSixMatches');
  const firstWave=await wave('first','score',{side:'A',finish:'knockout'});
  assert.ok(firstWave.results.every(r=>r.scoreA===2&&r.completed===false));
  assert.equal((await score(firstWave.requests[0])).replayed,true);
  const deniedRequest={...firstWave.requests[0],auth:{uid:entrants[0]}};
  await assert.rejects(score(deniedRequest),/permission-denied/);
  const secondWave=await wave('second','score',{side:'A',finish:'burst'});
  assert.ok(secondWave.results.every(r=>r.scoreA===4&&r.completed===false));
  const decisions=await wave('confirm','confirm');
  assert.ok(decisions.results.every(r=>r.completed&&r.scoreA===4));
  meter.end();
  const [scoredRoom,scoredPublic]=await db.getAll(c.room,c.pub);
  const scored=JSON.parse(scoredRoom.data().data),scoredMirror=JSON.parse(scoredPublic.data().bracketView);
  for(const m of targets){
   const priv=scored.matches.find(x=>x.id===m.id),pubMatch=scoredMirror.matches.find(x=>x.id===m.id);
   assert.equal(priv.winnerId,m.a.playerId);
   assert.equal(pubMatch.winnerId,priv.winnerId);
   assert.equal(pubMatch.scoreA,4);
   assert.equal(pubMatch.completed,true);
   assert.equal(priv.log.length,2);
  }
  assert.equal(scoredRoom.data().capacity,192);
  assert.equal(scoredPublic.data().capacity,192);
  assert.equal((await inventory.get()).data().quantity,30);
  console.info('PTN192 six-court emulator metrics',JSON.stringify({courts:6,independentMainRefereeAccounts:refereeIds.length,scoreCommands:12,confirmCommands:6,firstWaveMs:firstWave.ms,secondWaveMs:secondWave.ms,confirmWaveMs:decisions.ms,privateStateBytes:Buffer.byteLength(scoredRoom.data().data),publicStateBytes:Buffer.byteLength(scoredPublic.data().bracketView)}));
  // Complete every remaining match using the real dispatch assignment and
  // independent main-seat referee identity, never the unscoped owner bypass.
  meter.begin('remainingMatches');
  const fullStarted=Date.now();
  const matchesByStation=Object.fromEntries(refereeIds.map((_,i)=>[i+1,1]));
  let completedByCommands=targets.length, waves=0;
  for(;waves<256;waves++){
   const room=(await meter.observe(()=>c.room.get())).data();
   const state=JSON.parse(room.data);
   if(state.championId)break;
   const selected=refereeIds.flatMap((actor,i)=>{
    const station=i+1;
    const id=state.courtAssignments?.['court'+station]?.currentMatchId;
    const m=state.matches.find(item=>item.id===id);
    if(!m||!forfeitMatchAvailable(m)||ticketRoundBlocked(m,state.matches,state.meta)||ticketBronzeBlocked(m,state.matches,state.meta))return [];
    assert.equal(Number(m.station),station);
    assert.equal(room.refereeSeatsV1.courts[station].main.uid,actor);
    return [{id:m.id,station,actor}];
   });
   assert.ok(selected.length,'assigned courts must make progress before champion');
   assert.equal(new Set(selected.map(m=>m.id)).size,selected.length);
   for(const [step,command,extra] of [['first','score',{side:'A',finish:'knockout'}],['second','score',{side:'A',finish:'burst'}],['confirm','confirm',{}]]){
    const latest=(await meter.observe(()=>c.room.get())).data();
    const current=JSON.parse(latest.data);
    const byId=new Map(current.matches.map(m=>[m.id,m]));
    const results=await Promise.all(selected.map(({id,station,actor})=>score({auth:{uid:actor},app:{},data:{
     action:'ticket-room-score',code:c.code,roomId:c.roomId,matchId:id,station,
     expectedCourtRevision:latest.refereeSeatsV1.courts[station].revision,
     matchUpdatedAt:byId.get(id).updatedAt||0,operationId:'full-'+waves+'-'+step+'-'+station,command,...extra}})));
    assert.ok(results.every(r=>r.scoreA===(step==='first'?2:4)&&r.completed===(command==='confirm')));
   }
   for(const {station} of selected)matchesByStation[station]++;
   completedByCommands+=selected.length;
  }
  meter.end();
  assert.equal(Object.values(matchesByStation).reduce((a,b)=>a+b,0),completedByCommands);
  const [finalRoom,finalPublic]=await db.getAll(c.room,c.pub);
  const finalState=JSON.parse(finalRoom.data().data),finalMirror=JSON.parse(finalPublic.data().bracketView);
  assert.ok(finalState.championId,'full bracket must reach champion');
  assert.equal(finalMirror.championId,finalState.championId);
  assert.equal(finalMirror.runnerUpId,finalState.runnerUpId);
  const played=finalState.matches.filter(m=>m.bracket==='SE'&&!m.isBye&&m.a?.playerId&&m.b?.playerId);
  assert.equal(played.length,191);
  assert.ok(played.every(m=>m.completed&&m.winnerId&&m.loserId));
  assert.equal(new Set(played.map(m=>m.loserId)).size,191);
  assert.ok(!played.some(m=>m.loserId===finalState.championId));
  const finalMirrorMatches=new Map(finalMirror.matches.map(m=>[m.id,m]));
  for(const m of played){
   const mirror=finalMirrorMatches.get(m.id);
   assert.equal(mirror.winnerId,m.winnerId);
   assert.equal(mirror.loserId,m.loserId);
   assert.equal(mirror.completed,true);
  }
  assert.equal(completedByCommands,191+(finalState.meta.bronzeMatch?1:0));
  assert.equal(finalRoom.data().capacity,192);
  assert.equal(finalPublic.data().capacity,192);
  assert.equal((await inventory.get()).data().quantity,30);
  const measured=meter.report();
  assert.equal(measured.intake.successfulTransactions,193);
  assert.ok(measured.queueDrain.committedDocumentWrites>=192);
  assert.ok(measured.draw.committedDocumentWrites>0&&measured.start.committedDocumentWrites>0);
  assert.ok(measured.remainingMatches.successfulTransactions>=(completedByCommands-6)*3);
  assert.equal(measured.firstSixMatches.observationReads.document.documents,3);
  assert.equal(measured.remainingMatches.observationReads.document.documents,4*waves+1);
  const countReads=buckets=>Object.values(buckets).reduce((n,x)=>n+x.documents,0);
  const totals={attemptedTransactionReads:0,committedTransactionWrites:0,serviceDirectReadDocuments:0,harnessReadDocuments:0,serviceDirectWriteDocuments:0,harnessWriteDocuments:0};
  for(const [phase,metrics] of Object.entries(measured)){
   totals.attemptedTransactionReads+=metrics.attemptedDocumentReads;
   totals.committedTransactionWrites+=metrics.committedDocumentWrites;
   totals.serviceDirectReadDocuments+=countReads(metrics.directReads);
   totals.harnessReadDocuments+=countReads(metrics.observationReads);
   totals.serviceDirectWriteDocuments+=countReads(metrics.directWrites);
   totals.harnessWriteDocuments+=countReads(metrics.observationWrites);
   console.info('PTN192 transaction metrics',JSON.stringify({phase,...metrics,billingScope:'demo SDK transaction operations and partitioned direct read/write results; excludes BulkWriter, index entries, listeners, fixtures outside phases and network retries'}));
  }
  console.info('PTN192 operation totals',JSON.stringify({...totals,serviceReadDocuments:totals.attemptedTransactionReads+totals.serviceDirectReadDocuments,serviceCommittedWriteDocuments:totals.committedTransactionWrites+totals.serviceDirectWriteDocuments}));
  // Export the actual isolated lifecycle result for the separate scoring candidate.
  // Only this demo fixture is exported; no production document is read or logged.
  assert.equal(process.env.GCLOUD_PROJECT,'demo-bxh-registration-v2');
  assert.match(process.env.FIRESTORE_EMULATOR_HOST||'',/^(127\.0\.0\.1|localhost):\d+$/);
  const {data:stateJson,...top}=finalRoom.data();
  const pub=finalPublic.data();
  const ticketId=top.ticketAccessV1.ticketId;
  const [proofGate,proofTicket,proofOrder]=await db.getAll(
   db.doc('commerceTicketRoomGates/'+c.code),c.ticket,db.doc('commerceOrders/'+ticketId));
  assert.ok(proofGate.exists&&proofTicket.exists&&proofOrder.exists);
  const proof={version:1,code:c.code,top,state:JSON.parse(stateJson),pub,
   gate:proofGate.data(),ticket:proofTicket.data(),order:proofOrder.data(),
   checkedInCount:finalState.players.filter(p=>p.checkedIn===true).length,
   checkinRequired:finalState.meta.checkinRequired};
  const encoded=JSON.stringify(proof);
  const compressed=require('node:zlib').gzipSync(encoded).toString('base64');
  // Keep each log record short and independently verifiable. A prior
  // transport silently lost bytes in a 1500-character record.
  const chunkSize=480;
  const chunks=compressed.match(/.{1,480}/g);
  assert.equal(chunks.join(''),compressed);
  console.info('PTN192-SETTLEMENT-PROOF manifest',JSON.stringify({
   schema:2,encoding:'gzip+base64',chunks:chunks.length,chunkSize,encodedLength:compressed.length,
   compressedSha256:createHash('sha256').update(compressed).digest('hex'),
   sha256:createHash('sha256').update(encoded).digest('hex'),
   players:finalState.players.length,checkedInCount:proof.checkedInCount,checkinRequired:proof.checkinRequired}));
  for(const [index,chunk] of chunks.entries())console.info('PTN192-SETTLEMENT-PROOF chunk '+index+' '+chunk+' '+createHash('sha256').update(chunk).digest('hex'));
  console.info('PTN192 full bracket emulator metrics',JSON.stringify({completedByCommands,waves,independentMainRefereeAccounts:refereeIds.length,matchesByStation,ownerScoreCommands:0,scoreAndConfirmCommands:completedByCommands*3,remainingBracketMs:Date.now()-fullStarted,privateStateBytes:Buffer.byteLength(finalRoom.data().data),publicStateBytes:Buffer.byteLength(finalPublic.data().bracketView)}));
  console.info('PTN192 emulator metrics',JSON.stringify({intakeCount:193,confirmed:192,full:1,intakeMs,drainMs,drawMs,startMs,privateStateBytes:Buffer.byteLength(live.data().data),publicStateBytes:Buffer.byteLength(livePub.data().bracketView)}));
 }finally{
  meter.restore();
  if(previousSale.exists)await sale.set(previousSale.data());else await sale.delete();
  if(previousConfig.exists)await config.set(previousConfig.data());else await config.delete();
  if(previousSeats.exists)await seatConfig.set(previousSeats.data());else await seatConfig.delete();
 }
});
