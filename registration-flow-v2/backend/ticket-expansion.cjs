'use strict';
const {createHash}=require('node:crypto');
const {ticketHostGrant,checkTicketContract,isPartnerRoomCode}=require('./ticket-host.cjs');
const {isDeepStrictEqual}=require('node:util');
const {reserveForAddition}=require('./ptn-expansion-reservation.cjs');
const {expansionCount,expandLedger}=require('./ptn-v3-capacity.cjs');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const kind='room_expansion',assetId='tournament_expansion_1';
const settingsPath='systemSettings/commerceRoomExpansionV1';
const id=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(value);
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const requireThat=(condition,error)=>{if(!condition)throw Error(error);};
const parse=value=>{try{return JSON.parse(value);}catch{throw Error('ticket-capacity-invalid');}};
function capacityMatches({code,room,pub,state,mirror,ticket,maxCapacity}){
 const access=room?.ticketAccessV1,base=access?.baseCapacity,added=access?.addedCapacity;
 const total=base+added;
 requireThat([32,64,96,128,160].includes(base)&&integer(maxCapacity,1,192)&&
  integer(added,0,192-base)&&total<=maxCapacity&&
  (!added||isPartnerRoomCode(code)&&room.ptnSettlementVersion===1)&&
  (!ticket||ticket.capacity===base&&ticket.addedCapacity===added)&&
  room.capacity===total&&pub?.capacity===total&&state?.meta?.registrationCapacity===total&&
  (!mirror||mirror.meta?.registrationCapacity===total)&&
  Array.isArray(state?.players)&&state.players.length<=total,'ticket-capacity-invalid');
 return total;
}
// Closed candidate: bind to the registration callable only after the lifecycle,
// registration and deployed-source compatibility checks pass.
function createTicketExpansionHandler({db,clock=Date.now,allowV3=async()=>false}){
 return async request=>{
  const uid=request.auth?.uid,input=request.data||{};
  requireThat(id(uid),'auth-required');
  requireThat(request.app,'permission-denied');
  const {code,roomId,operationId,quantity,action}=input;
  requireThat(['ticket-room-expand','ticket-room-reserve-expansion'].includes(action)&&Object.keys(input).every(k=>['action','code','roomId','operationId','quantity'].includes(k))&&
   isPartnerRoomCode(code)&&id(roomId)&&id(operationId)&&operationId.length>=8&&integer(quantity,1,320),'invalid-operation');
  const hash=digest([code,roomId,quantity]),roomRef=db.doc('tournaments/'+code),
   publicRef=db.doc('publicTournaments/'+code),gateRef=db.doc('commerceTicketRoomGates/'+code),
   entRef=db.doc('commerceEntitlements/'+digest([uid,kind,assetId])),
   opRef=db.doc('commerceOperations/'+digest([uid,action,operationId]));
  return db.runTransaction(async tx=>{
   const now=clock(),[actor,r,p,g,e,op,cfg]=await tx.getAll(db.doc('users/'+uid),roomRef,publicRef,gateRef,entRef,opRef,db.doc(settingsPath));
   const room=r.data(),pub=p.data(),gate=g.data(),ent=e.data(),prior=op.data(),config=cfg.data();
   const grant=ticketHostGrant(actor.data(),now),access=room?.ticketAccessV1;
   requireThat(grant&&room?.ownerUid===uid&&room.createdBy===uid&&room.createdByRole==='partner_organizer'&&
    room.partnerOrganizationCode===grant.organizationId&&(room.partnerContractOrderCode||null)===grant.order&&
    access?.ownerUid===uid&&access.version===1&&access.roomId===roomId&&
    /^BXH-SO-[A-Z0-9]{24}$/.test(access.ticketId||'')&&gate?.enabled===true&&gate.bindingEnabled===true&&
    gate.roomCode===code&&gate.roomId===roomId&&gate.ownerUid===uid&&gate.ticketId===access.ticketId,'permission-denied');
   if(grant.order)checkTicketContract((await tx.get(db.doc('partnerContracts/'+grant.order))).data(),grant,uid);
   if(op.exists){
    requireThat(prior.actorUid===uid&&prior.action===action&&prior.requestHash===hash&&prior.result?.roomId===roomId,'operation-conflict');
    return {...prior.result,replayed:true};
   }
   requireThat(config?.enabled===true&&integer(config.maxCapacity,1,192),'expansion-unavailable');
   const v3=room.registrationFlowVersion===3||pub?.registrationFlowVersion===3;
   requireThat(v3===(action==='ticket-room-reserve-expansion'),'expansion-unavailable');
   if(v3)requireThat(room.registrationFlowVersion===3&&pub?.registrationFlowVersion===3&&room.registrationQueueVersion===undefined&&pub.registrationQueueVersion===undefined&&await allowV3({tx,db,uid,room,pub,gate})===true,'expansion-room-unavailable');
   requireThat(room.eventAuthority==='ticket'&&pub?.eventAuthority==='ticket'&&room.ptnSettlementVersion===1&&pub.ptnSettlementVersion===1&&
    pub.ticketRoomVersion===1&&(v3||room.registrationQueueVersion===2&&pub.registrationQueueVersion===2)&&
    room.tournamentPhase==='waiting'&&pub.tournamentPhase==='waiting'&&
    room.archiveStatus==='ongoing'&&pub.archiveStatus==='ongoing'&&
    !room.startedAt&&!pub.startedAt&&!room.eventCancelled&&!pub.eventCancelled&&!room.systemClosed&&!pub.systemClosed&&
    !room.deletionStatus&&!pub.deletionStatus&&!room.testMode&&!pub.testMode,'expansion-room-unavailable');
   const state=parse(room.data),mirror=parse(pub.bracketView);
   requireThat([state,mirror,state?.meta,mirror?.meta].every(part=>v3?part?.registrationFlowVersion===3:part?.registrationFlowVersion!==3),'expansion-room-unavailable');
   requireThat(state?.id===roomId&&mirror?.id===roomId&&state.cloudCode===code&&mirror.cloudCode===code&&
    state.meta?.eventAuthority==='ticket'&&mirror.meta?.eventAuthority==='ticket'&&
    !state.startedAt&&!mirror.startedAt&&!state.rosterLocked&&!state.meta.eventCancelled&&!mirror.meta.eventCancelled&&
    (v3||!room.waitlistEnabled&&!pub.waitlistEnabled)&&room.confirmedCount===pub.confirmedCount,'expansion-room-unavailable');
   const ticketRef=db.doc('commerceTickets/'+access.ticketId),ticket=(await tx.get(ticketRef)).data();
   requireThat(ticket?.version===2&&ticket.id===access.ticketId&&ticket.orderId===access.ticketId&&ticket.status==='reserved'&&
    ticket.ownerUid===uid&&ticket.boundRoomCode===code&&ticket.boundRoomId===roomId&&!ticket.usedAt&&ticket.expiresAt===null&&
    (ticket.contractCode||null)===grant.order,'ticket-binding-invalid');
   const before=capacityMatches({code,room,pub,state,mirror,ticket,maxCapacity:config.maxCapacity});
   requireThat(integer(room.confirmedCount,0,before)&&integer(quantity,1,config.maxCapacity-before),'invalid-expansion-capacity');
   requireThat(ent?.ownerUid===uid&&ent.kind===kind&&ent.assetId===assetId&&ent.status==='active'&&ent.expiresAt===null&&
    integer(ent.quantity,0,100000000)&&ent.quantity>=quantity,'insufficient-expansion-tickets');
   const after=before+quantity,balance=ent.quantity-quantity,added=access.addedCapacity+quantity;
   let reservation=null;
   if(!v3)requireThat(config.reservationVersion!==1,'expansion-unavailable');
   let expansion=null,ledgerRef=null,waitingDocs=[];
   if(v3){
    ledgerRef=roomRef.collection('registrationV3State').doc('ledger');
    const ledger=(await tx.get(ledgerRef)).data();
    requireThat(ledger?.capacity===before&&room.registrationFormalRevision===ledger.formalRevision&&pub.registrationFormalRevision===ledger.formalRevision&&room.confirmedCount===ledger.confirmedCount&&room.waitlistEnabled===(ledger.waitlistCapacity>0)&&pub.waitlistEnabled===room.waitlistEnabled&&room.waitlistCapacity===ledger.waitlistCapacity&&pub.waitlistCapacity===ledger.waitlistCapacity,'registration-state-conflict');
    requireThat(config.reservationVersion===1&&ledger.occupiedCount===before&&ledger.waitlistCount>=quantity,'expansion-unavailable');
    requireThat(isDeepStrictEqual(room.expansionReservationV1??null,ticket.expansionReservationV1??null),'expansion-reservation-mismatch');
    reservation=reserveForAddition({room:{ownerUid:uid,roomId,code,ticketId:access.ticketId,base:access.baseCapacity,capacity:before,reservation:room.expansionReservationV1},inventory:ent,occupied:ledger.occupiedCount,addCount:quantity,actorUid:uid,maxCapacity:config.maxCapacity,enabled:true,now});
    const count=expansionCount(ledger,after);
    if(count){const q=roomRef.collection('registrationV3Holds').where('status','==','waitlist').orderBy('sequence').limit(count);waitingDocs=(await tx.get(q)).docs;}
    requireThat(waitingDocs.every(d=>d.id===d.data().uid),'registration-state-conflict');
    expansion=expandLedger(ledger,after,waitingDocs.map(d=>d.data()),now);
   }
   const updatedAt=Math.max(now,Number(state.updatedAt||0)+1,Number(room.updatedAt||0)+1,Number(pub.updatedAt||0)+1);
   requireThat(Number.isSafeInteger(updatedAt),'ticket-capacity-invalid');
   state.meta.registrationCapacity=after;mirror.meta.registrationCapacity=after;state.updatedAt=updatedAt;mirror.updatedAt=updatedAt;
   const result={ok:true,code,roomId,quantity,capacityBefore:before,capacityAfter:after,balanceBefore:ent.quantity,balanceAfter:balance,...(reservation?{reserved:reservation.reserved,newlyReserved:reservation.newlyReserved}: {})};
   if(expansion){tx.update(ledgerRef,expansion.ledger);waitingDocs.forEach((d,i)=>tx.update(d.ref,expansion.holds[i]));}
   tx.update(roomRef,{capacity:after,...(expansion?expansion.summary:{}),ticketAccessV1:{...access,addedCapacity:added},...(reservation?{expansionReservationV1:reservation.reservation}:{}),data:JSON.stringify(state),updatedAt});
   tx.update(publicRef,{capacity:after,...(expansion?expansion.summary:{}),bracketView:JSON.stringify(mirror),updatedAt});
   tx.update(ticketRef,{addedCapacity:added,...(reservation?{expansionReservationV1:reservation.reservation}:{}),updatedAt});
   tx.update(entRef,reservation?reservation.inventoryPatch:{quantity:balance,lastUsedAt:now,updatedAt:now});
   tx.create(opRef,{actorUid:uid,action,requestHash:hash,result,createdAt:now});
   return result;
  });
 };
}
module.exports={capacityMatches,createTicketExpansionHandler};
