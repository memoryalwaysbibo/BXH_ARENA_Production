'use strict';
// Independent exchange endpoint; deliberately never routes ordinary promotion.
const {createExchangeHandler}=require('./exchange.cjs');
const {authorized}=require('./service.cjs');
const {transition}=require('../../qr-checkin/backend/core.cjs');
const rejected=new Set(['not-found','room-changed','exchange-feature-unavailable','exchange-route-not-supported','corrupt-state','operation-conflict','operation-outdated','registration-state-conflict','registration-roster-stale','qr-checkin-stale','checkin-integration-required','duplicate-participant','exchange-roster-conflict','checkin-state-stale','court-lifecycle-stale','roster-too-large','feature-unavailable','checkin-closed']);
function createExchangeBinding({db,FieldValue,Timestamp,onCall,HttpsError,stagedOnly=false,clock=Date.now}){
 const handler=createExchangeHandler(db,{authorized,qrTransition:transition,clock,timestamp:()=>FieldValue.serverTimestamp(),auditTimestamp:now=>Timestamp.fromMillis(now),enabled:async(code,roomId,tx)=>{
  const config=(await tx.get(db.doc('systemSettings/registrationExchangeV1'))).data();
  return config?.enabled===true&&config.writerGuardsVerified===true&&Object.hasOwn(config.rooms||{},code)&&config.rooms[code]===roomId;
 }});
 return onCall({region:'asia-east1',enforceAppCheck:true,cors:true,timeoutSeconds:60,maxInstances:5},async request=>{
  if(stagedOnly)throw new HttpsError('failed-precondition','exchange-feature-unavailable',{reason:'exchange-feature-unavailable'});
  try{return await handler(request);}catch(e){
   const reason=e?.message,code=reason==='unauthenticated'?'unauthenticated':reason==='permission-denied'?'permission-denied':reason==='invalid-request'?'invalid-argument':rejected.has(reason)?'failed-precondition':'unavailable';
   const safe=code==='unavailable'?'exchange-unconfirmed':reason;throw new HttpsError(code,safe,{reason:safe});
  }
 });
}
module.exports={createExchangeBinding};
