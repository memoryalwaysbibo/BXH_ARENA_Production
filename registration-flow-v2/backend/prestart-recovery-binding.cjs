'use strict';
// Standalone callable, separate from the registration queue and scoring writers.
const {createPrestartRecovery}=require('./prestart-recovery.cjs');
const preconditions=new Set(['feature-unavailable','room-missing','room-changed','recovery-mode-not-supported','operation-not-found','operation-conflict','recovery-preview-stale','corrupt-state','bracket-started','registration-roster-stale','court-dispatch-stale','invalid-version','recovery-snapshot-invalid','bracket-reset-real-play','bracket-not-drawn']);
function createRecoveryBinding({db,onCall,HttpsError,stagedOnly=false}){
 const handler=createPrestartRecovery({db,enabled:async(code,tx,roomId)=>{
  const config=(await tx.get(db.doc('systemSettings/prestartRecoveryV1'))).data();
  return config?.enabled===true&&config.writerGuardsVerified===true&&Object.hasOwn(config.rooms||{},code)&&config.rooms[code]===roomId;
 }});
 return onCall({region:'asia-east1',cors:true,enforceAppCheck:true,timeoutSeconds:30,maxInstances:5},async request=>{
  if(stagedOnly)throw new HttpsError('failed-precondition','feature-unavailable',{reason:'feature-unavailable'});
  try{return await handler(request);}
  catch(e){
   const reason=e?.message;
   const code=reason==='auth-required'?'unauthenticated':reason==='permission-denied'?'permission-denied':reason==='invalid-operation'?'invalid-argument':preconditions.has(reason)?'failed-precondition':'unavailable';
   const safe=code==='unavailable'?'recovery-unconfirmed':reason;
   throw new HttpsError(code,safe,{reason:safe});
  }
 });
}
module.exports={createRecoveryBinding};
