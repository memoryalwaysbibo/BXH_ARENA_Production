'use strict';
const {isPartnerRoomCode}=require('./ticket-host.cjs');
const {registrationQueueOwnsRoom}=require('./legacy-writer.cjs');
const int=v=>Number.isSafeInteger(v)&&v>=0;
function hasV3(room,pub,state,mirror){return [room,pub,state,mirror,state?.meta,mirror?.meta].some(x=>x?.registrationFlowVersion===3);}
async function lifecycleProtocol({db,tx,code,room,pub,state,mirror,roomRef,enabled,allowV3=async()=>false,requireReady=false}){
 if(!hasV3(room,pub,state,mirror))return registrationQueueOwnsRoom(room)&&await enabled(code,tx)?2:0;
 if(!isPartnerRoomCode(code)||room?.eventAuthority!=='ticket'||pub?.eventAuthority!=='ticket'||room.ptnSettlementVersion!==1||pub.ptnSettlementVersion!==1||room.registrationQueueVersion!==undefined||pub.registrationQueueVersion!==undefined||![room,pub,state,mirror,state?.meta,mirror?.meta].every(x=>x?.registrationFlowVersion===3)||await allowV3({db,tx,code,room,pub})!==true)return 0;
 const ledger=(await tx.get(roomRef.collection('registrationV3State').doc('ledger'))).data();
 if(!ledger||!['capacity','occupiedCount','pendingReviewCount','confirmedCount','sequence','revision','formalRevision'].every(k=>int(ledger[k]))||ledger.capacity!==room.capacity||ledger.capacity!==pub.capacity||ledger.occupiedCount!==ledger.pendingReviewCount+ledger.confirmedCount||ledger.occupiedCount>ledger.capacity||ledger.confirmedCount!==room.confirmedCount||ledger.confirmedCount!==pub.confirmedCount||room.registrationFormalRevision!==ledger.formalRevision||pub.registrationFormalRevision!==ledger.formalRevision||room.registrationSummaryRevision!==ledger.revision||pub.registrationSummaryRevision!==ledger.revision)throw Error('registration-roster-stale');
 if(requireReady&&ledger.pendingReviewCount!==0)throw Error('registration-queue-pending');
 return 3;
}
module.exports={lifecycleProtocol};
