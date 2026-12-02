'use strict';
// Offline candidate for the V1 receipt transport. Not attached to the current
// browser fallback or any callable. The caller must supply the existing
// authorized transport and authoritative server read-back.
function createOnsiteOperation({storage,newId,digest,send,verify,isCurrent}){
 if(!storage||![newId,digest,send,verify,isCurrent].every(x=>typeof x==='function'))throw Error('onsite-transport-required');
 return async ({uid,code,roomId,names})=>{
  const context={uid,code,roomId};
  if(!uid||!code||!roomId||!isCurrent(context)||!Array.isArray(names)||!names.length||names.length>320||names.some(n=>typeof n!=='string'||!n.trim()||n.length>100))throw Error('room-context-changed');
  const key='bxh.v1OnsiteAdd.'+JSON.stringify([uid,code,roomId]);
  const fingerprint=await digest(JSON.stringify(names.map(n=>n.trim())));
  if(typeof fingerprint!=='string'||!/^[0-9a-f]{64}$/.test(fingerprint))throw Error('receipt-fingerprint-unavailable');
  if(!isCurrent(context))throw Error('room-context-changed');
  let record;
  try{const stored=storage.getItem(key);record=stored?JSON.parse(stored):null;}catch{throw Error('receipt-storage-unavailable');}
  if(record&&(!/^[-A-Za-z0-9]{16,80}$/.test(record.operationId)||!/^[0-9a-f]{64}$/.test(record.fingerprint)))throw Error('receipt-storage-unavailable');
  if(record&&record.fingerprint!==fingerprint)return {status:'pending-other-operation'};
  if(!record){
   record={operationId:newId(),fingerprint};
   if(!/^[-A-Za-z0-9]{16,80}$/.test(record.operationId))throw Error('operation-id-unavailable');
   try{storage.setItem(key,JSON.stringify(record));}catch{throw Error('receipt-storage-unavailable');}
  }
  // Keep the same id after any ambiguous result, including permission denied
  // on a retry: the first request might have committed before role revocation.
  try{
   const result=await send({...context,operationId:record.operationId,names});
   if(!isCurrent(context))return {status:'pending',operationId:record.operationId};
   if(result?.ok!==true||result.operationId!==record.operationId||
      !await verify(context,result)||!isCurrent(context))return {status:'pending',operationId:record.operationId};
   storage.removeItem(key);
   return {status:'confirmed',result};
  }catch{return {status:'pending',operationId:record.operationId};}
 };
}
module.exports={createOnsiteOperation};
