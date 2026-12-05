'use strict';
// Pure accounting contract: callers must assert owner, exact room/ticket binding,
// queue/revision, phase and payment eligibility inside the same transaction.
const {createHash}=require('node:crypto');
const KIND='room_expansion',SKU='tournament_expansion_1',LIMIT=192,MAX_STOCK=100000000;
const check=(ok,message)=>{if(!ok)throw Error(message)};
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const inventoryId=ownerUid=>createHash('sha256').update(JSON.stringify([ownerUid,KIND,SKU])).digest('hex');
function roomState({ownerUid,roomId,code,ticketId,base,capacity,reservation}){
 check(typeof ownerUid==='string'&&ownerUid&&typeof roomId==='string'&&roomId&&/^PTN-[A-Z0-9]{6}$/.test(code)&&/^BXH-SO-[A-Z0-9]{24}$/.test(ticketId),'ticket-binding-invalid');
 check([32,64,96,128,160].includes(base)&&int(capacity,base,LIMIT),'ticket-capacity-invalid');
 const identity={version:1,ownerUid,roomId,code,ticketId};
 if(reservation==null){check(capacity===base,'legacy-expansion-review-required');return {identity,held:0};}
 check(Object.entries(identity).every(([k,v])=>reservation[k]===v)&&reservation.status==='reserved'&&int(reservation.held,1,LIMIT-base)&&capacity===base+reservation.held,'expansion-reservation-mismatch');
 return {identity,held:reservation.held};
}
function stock(inventory,ownerUid){
 if(!inventory)return {available:0,held:0};
 check(inventory.ownerUid===ownerUid&&inventory.kind===KIND&&inventory.assetId===SKU&&inventory.expiresAt===null&&inventory.status==='active'&&int(inventory.quantity,0,MAX_STOCK)&&int(inventory.expansionReservedCount??0,0,MAX_STOCK)&&inventory.quantity+(inventory.expansionReservedCount??0)<=MAX_STOCK,'expansion-inventory-unavailable');
 return {available:inventory.quantity,held:inventory.expansionReservedCount??0};
}
function reserveForAddition({room,inventory,occupied,addCount,actorUid,maxCapacity=LIMIT,enabled=false,now}){
 const {identity,held}=roomState(room);
 check(int(occupied,0,room.capacity)&&int(addCount,1,LIMIT)&&int(now,1,Number.MAX_SAFE_INTEGER),'invalid-operation');
 const desired=occupied+addCount;
 check(desired<=LIMIT,'expansion-capacity-limit');
 const needed=Math.max(0,desired-room.capacity);
 if(!needed)return {capacity:room.capacity,reserved:held,newlyReserved:0,reservation:room.reservation??null,inventoryPatch:null};
 check(actorUid===room.ownerUid,'expansion-owner-required');
 check(enabled===true&&int(maxCapacity,room.capacity,LIMIT),'expansion-unavailable');
 check(desired<=maxCapacity,'expansion-capacity-limit');
 const balance=stock(inventory,room.ownerUid);
 check(balance.held>=held,'expansion-reservation-mismatch');
 check(balance.available>=needed,'insufficient-expansion-tickets');
 const nextHeld=held+needed;
 return {capacity:room.base+nextHeld,reserved:nextHeld,newlyReserved:needed,
  reservation:{...identity,status:'reserved',held:nextHeld,updatedAt:now},
  inventoryPatch:{quantity:balance.available-needed,expansionReservedCount:balance.held+needed,lastReservedAt:now,updatedAt:now}};
}
// Called only after the existing room-state authority and draw checks. The
// projection is a read-only summary; it never holds or charges inventory.
function previewAtStart({room,eligibleCount,battleMode,formatType,playMode}){
 const {held}=roomState(room);
 check(int(eligibleCount,2,room.capacity)&&battleMode==='individual'&&formatType==='single'&&playMode==='standard','expansion-preview-unavailable');
 const charge=Math.max(0,eligibleCount-room.base);
 check(int(charge,0,held),'expansion-reservation-mismatch');
 return {version:1,baseCapacity:room.base,reserved:held,eligibleCount,activationCharge:1,
  expansionCharge:charge,expansionRelease:held-charge,battleMode,formatType,playMode};
}
function settleAtStart({room,inventory,eligibleCount,expectedCharge,now}){
 const {identity,held}=roomState(room);
 check(int(eligibleCount,2,room.capacity)&&int(now,1,Number.MAX_SAFE_INTEGER),'bracket-roster-changed');
 const charged=Math.max(0,eligibleCount-room.base),released=held-charged;
 check(int(charged,0,held)&&expectedCharge===charged,'expansion-confirmation-stale');
 if(!held)return {capacity:room.base,charged:0,released:0,reservation:null,inventoryPatch:null};
 const balance=stock(inventory,room.ownerUid);
 check(balance.held>=held&&balance.available+released<=MAX_STOCK,'expansion-reservation-mismatch');
 return {capacity:room.base+charged,charged,released,reservation:{...identity,status:'settled',held:0,charged,released,settledAt:now},inventoryPatch:{quantity:balance.available+released,expansionReservedCount:balance.held-held,updatedAt:now,...(charged?{lastUsedAt:now}:{})}};
}
function releaseBeforeStart({room,inventory,now}){
 const {identity,held}=roomState(room);
 check(int(now,1,Number.MAX_SAFE_INTEGER),'invalid-operation');
 if(!held)return {released:0,reservation:null,inventoryPatch:null};
 const balance=stock(inventory,room.ownerUid);
 check(balance.held>=held&&balance.available+held<=MAX_STOCK,'expansion-reservation-mismatch');
 return {released:held,reservation:{...identity,status:'released',held:0,charged:0,released:held,releasedAt:now},inventoryPatch:{quantity:balance.available+held,expansionReservedCount:balance.held-held,updatedAt:now}};
}
module.exports={inventoryId,stock,reserveForAddition,previewAtStart,settleAtStart,releaseBeforeStart};
