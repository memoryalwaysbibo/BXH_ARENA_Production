'use strict';
// Offline candidate for the V1 receipt transport. Not attached to the current
// browser fallback or any callable. The caller must supply the existing
// authorized transport and authoritative server read-back.
function createOnsiteOperation({storage,newId,digest,send,verify,isCurrent}){
 if(!storage||![newId,digest,send,verify,isCurrent].every(x=>typeof x==='function'))throw Error('onsite-transport-required');
 return async ({uid,code,roomId,names})=>{
  const context={uid,code,roomId};
  if(!uid||!code||!roomId||!isCurrent(context)||!Array.isArray(names)||!names.length||names.length>320||names.some(n=>typeof n!=='string'||!n.trim()||n.length>100||/[\r\n\x00]/.test(n)))throw Error('room-context-changed');
  const normalized=names.map(n=>n.trim());
  const key='bxh.v1OnsiteAdd.'+JSON.stringify([uid,code,roomId]);
  const fingerprint=await digest(JSON.stringify(normalized));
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
   const result=await send({...context,operationId:record.operationId,names:normalized});
   if(!isCurrent(context))return {status:'pending',operationId:record.operationId};
   if(result?.ok!==true||result.roomId!==roomId||result.operationId!==record.operationId||
      result.addedCount!==normalized.length||!Array.isArray(result.playerIds)||result.playerIds.length!==normalized.length||
      new Set(result.playerIds).size!==normalized.length||result.playerIds.some(id=>typeof id!=='string'||!id)||
      !Number.isSafeInteger(result.registrationRosterRevision)||result.registrationRosterRevision<1)return {status:'pending',operationId:record.operationId};
   const proof=await verify(context,result);
   if(proof?.reason==='operation-superseded'&&proof.roomId===roomId&&proof.operationId===record.operationId&&isCurrent(context))
      return {status:'superseded',operationId:record.operationId};
   if(proof?.ok!==true||proof.verified!==true||proof.roomId!==roomId||proof.operationId!==record.operationId||
      proof.addedCount!==result.addedCount||!Array.isArray(proof.playerIds)||
      JSON.stringify(proof.playerIds)!==JSON.stringify(result.playerIds)||
      !Number.isSafeInteger(proof.registrationRosterRevision)||proof.registrationRosterRevision<result.registrationRosterRevision||
      !isCurrent(context))return {status:'pending',operationId:record.operationId};
   // A second tab or overlapping response can have already completed this
   // operation and stored a newer one. Never delete its pending receipt.
   const latest=JSON.parse(storage.getItem(key)||'null');
   if(latest?.operationId===record.operationId&&latest.fingerprint===record.fingerprint)storage.removeItem(key);
   return {status:'confirmed',result};
  }catch{return {status:'pending',operationId:record.operationId};}
 };
}
// Independent read-only recovery contract for a known operation ID. The
// caller supplies already authorized server transports. Deliberately no
// send(), name payload, local mutation, or automatic new operation ID.
function createOnsiteReceiptRecovery({lookup,verifyCurrent,isCurrent}){
 if(![lookup,verifyCurrent,isCurrent].every(x=>typeof x==='function'))throw Error('onsite-recovery-transport-required');
 return async ({uid,code,roomId,operationId})=>{
  if(typeof uid!=='string'||!uid||!/^BXH-[A-Z0-9]{4,16}$/.test(code||'')||
     typeof roomId!=='string'||!roomId||roomId.length>200||!/^[-A-Za-z0-9]{16,80}$/.test(operationId||''))throw Error('invalid-operation');
  const context={uid,code,roomId,operationId};
  if(!isCurrent(context))return {status:'context-changed'};
  const historical=await Promise.resolve().then(()=>lookup({...context})).catch(()=>null);
  if(!isCurrent(context))return {status:'context-changed'};
  if(historical?.ok!==true||historical.committed!==true||historical.currentMembershipVerified!==false||
     historical.roomId!==roomId||historical.operationId!==operationId||
     !Number.isSafeInteger(historical.addedCount)||historical.addedCount<1||historical.addedCount>320||
     !Number.isSafeInteger(historical.registrationRosterRevision)||historical.registrationRosterRevision<1)
     return {status:'pending'};
  const receipt={roomId,operationId,addedCount:historical.addedCount,registrationRosterRevision:historical.registrationRosterRevision};
  const proof=await Promise.resolve().then(()=>verifyCurrent({...context})).catch(()=>null);
  if(!isCurrent(context))return {status:'context-changed'};
  const matches=proof?.roomId===roomId&&proof?.operationId===operationId&&
    Number.isSafeInteger(proof.registrationRosterRevision)&&proof.registrationRosterRevision>=receipt.registrationRosterRevision;
  if(matches&&proof?.ok===false&&proof.reason==='operation-superseded')
    return {status:'superseded',receipt};
  if(matches&&proof?.ok===true&&proof.verified===true&&proof.addedCount===receipt.addedCount&&
     Array.isArray(proof.playerIds)&&proof.playerIds.length===receipt.addedCount&&
     new Set(proof.playerIds).size===receipt.addedCount&&proof.playerIds.every(id=>typeof id==='string'&&id))
    return {status:'confirmed-current',receipt,currentRevision:proof.registrationRosterRevision};
  // A durable receipt alone only proves a historical commit, not membership
  // or permission to mutate. Preserve this distinction on offline/rollback.
  return {status:'historical-committed',receipt};
 };
}
// Offline transport adapter: existing authenticated caller owns identity;
// never serialize the local uid as a server request field. The transport is
// injected, not loaded from any deployed endpoint.
function createOnsiteTransportAdapter({transport,isCurrent}){
 if(!transport||![transport.onsiteAdd,transport.onsiteHistory,transport.onsiteCurrent,isCurrent].every(x=>typeof x==='function'))
  throw Error('onsite-transport-required');
 const invoke=(name,context,fields)=>{
  if(!isCurrent(context))throw Error('room-context-changed');
  return transport[name](fields);
 };
 const exact=x=>({code:x.code,roomId:x.roomId,operationId:x.operationId});
 return {
  send:context=>invoke('onsiteAdd',context,{...exact(context),names:[...context.names]}),
  verify:(context,result)=>invoke('onsiteCurrent',context,exact({...context,operationId:result.operationId})),
  lookup:context=>invoke('onsiteHistory',context,exact(context)),
  verifyCurrent:context=>invoke('onsiteCurrent',context,exact(context))
 };
}
module.exports={createOnsiteOperation,createOnsiteReceiptRecovery,createOnsiteTransportAdapter};
