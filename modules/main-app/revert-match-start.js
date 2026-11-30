(function(root){
'use strict';
// Isolated presentation contract. No runtime registration, cloud write, or room mutation.
// A verified room-specific capability and authoritative result evidence are required.
const dialog={
 title:'確定撤銷開賽？',
 message:[
 '確認撤銷後：',
 '賽事退回「尚未開始」狀態。',
 '恢復合法的賽前名單修正功能。',
 '原有對戰表及對戰場次分配將失效。',
 '報名名單、報到紀錄及裁判席位完整保留。',
 '裁判台將恢復等待開賽，裁判不需要重新入席。',
 '完成名單修正後，必須重新抽籤才能再次開賽。'
 ].join('\n'),
 confirmLabel:'確認撤銷開賽',
 danger:true
};
function buttonModel({status,verifiedRoom=false,authorized=false,scoreEvidence,pending=false}={}){
 if(status!=='live'||verifiedRoom!==true||authorized!==true)return {visible:false,disabled:true};
 if(pending)return {visible:true,disabled:true,label:'雲端儲存中',hint:'尚未取得雲端確認，請勿重複操作。'};
 if(scoreEvidence==='recorded')return {visible:true,disabled:true,label:'撤銷開賽',hint:'已有比賽紀錄，不可撤銷開賽。'};
 if(scoreEvidence!=='clear')return {visible:true,disabled:true,label:'撤銷開賽',hint:'尚未確認比分及計分狀態。'};
 return {visible:true,disabled:false,label:'撤銷開賽',hint:''};
}
// The integration adapter supplies authenticated server readback, not local state.
function confirmed(readback,request){
 const {receipt,privateData,publicData}=readback||{};
 return readback?.ok===true&&receipt?.ok===true&&receipt.operationId===request.operationId&&
   receipt.roomId===request.roomId&&receipt.code===request.code&&receipt.oldDrawId===request.drawId&&
   typeof receipt.drawId==='string'&&receipt.drawId.length>0&&receipt.drawId!==request.drawId&&Number.isSafeInteger(receipt.drawRevision)&&receipt.drawRevision>0&&
   privateData?.id===request.roomId&&privateData.cloudCode===request.code&&
   privateData.bracketDraw?.id===receipt.drawId&&privateData.bracketDraw?.revision===receipt.drawRevision&&privateData.bracketDraw?.cancelled===true&&
   privateData.startedAt===null&&publicData?.startedAt===null&&privateData.drawnAt===null&&publicData.drawnAt===null&&
   privateData.bracketSize===0&&publicData.bracketSize===0&&
   Array.isArray(privateData.matches)&&privateData.matches.length===0&&
   Array.isArray(publicData.matches)&&publicData.matches.length===0&&
   privateData.rosterLocked===false&&Object.keys(privateData.courtAssignments||{}).length===0&&Object.keys(publicData.courtAssignments||{}).length===0&&
   readback.privatePhase==='waiting'&&readback.publicPhase==='waiting'&&
   ['open','closed','full','draft','scheduled',null].includes(readback.privateRegistrationStatus)&&readback.privateRegistrationStatus===readback.publicRegistrationStatus&&privateData.meta?.registrationStatus===readback.privateRegistrationStatus;
}
function liveMirrorsAgree(result){
 const a=result.privateData,b=result.publicData;
 if(!Number.isSafeInteger(a?.bracketSize)||a.bracketSize<2||a.bracketSize!==b?.bracketSize||a.drawnAt!==b.drawnAt||!Array.isArray(a.matches)||!Array.isArray(b.matches)||a.matches.length!==b.matches.length)return false;
 const identity=m=>JSON.stringify([m.id,m.a?.playerId??null,m.b?.playerId??null,m.scoreA,m.scoreB,!!m.completed,m.winnerId??null,m.loserId??null]);
 return a.matches.map(identity).sort().join('\n')===b.matches.map(identity).sort().join('\n')&&result.privateRegistrationStatus==='started'&&result.publicRegistrationStatus==='started';
}
function createConfirmationController(ctx){
 const key='bxh-revert-start-pending-v1:'+ctx.key;
 let pending=null,busy=false,error='';
 try{pending=JSON.parse(ctx.storage.getItem(key)||'null');}catch{error='pending-storage-unavailable';}
 const change=()=>ctx.changed?.();
 const deadline=async work=>{
  let timer;
  try{return await Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('confirmation-timeout')),ctx.timeoutMs??20000);})]);}
  finally{clearTimeout(timer);}
 };
 async function reconcile(){
  const current=pending;
  try{
   const {terminalRejected,...serverRequest}=current;
   const result=await deadline(()=>ctx.read(serverRequest));
   if(!ctx.current()||pending!==current)return false;
   if(confirmed(result,current)){
    // Apply only a fresh authoritative private snapshot after both mirrors match.
    if(await ctx.apply(result.privateData)!==true||!ctx.current()){error='confirmation-unresolved';return false;}ctx.storage.removeItem(key);pending=null;error='';ctx.success?.();return true;
   }
   // Only a definitive, server-confirmed non-commit for this operation can unlock.
   if(result?.ok===true&&((result.outcome==='rejected'&&result.operationId===current.operationId)||(result.outcome==='unknown'&&current.terminalRejected===true&&!result.receipt))&&
    result.privateData?.id===current.roomId&&result.privateData?.cloudCode===current.code&&
    result.privateData?.startedAt===current.startedAt&&result.publicData?.startedAt===current.startedAt&&
    result.privateData?.bracketDraw?.id===current.drawId&&result.privatePhase==='live'&&result.publicPhase==='live'&&liveMirrorsAgree(result)){
     if(await ctx.apply(result.privateData)!==true||!ctx.current()){error='confirmation-unresolved';return false;}ctx.storage.removeItem(key);pending=null;error='rejected';ctx.rejected?.();return false;
   }
   error='confirmation-unresolved';return false;
  }catch{error='confirmation-unresolved';return false;}
 }
 async function begin(request){
  if(busy||pending||error==='pending-storage-unavailable'||!ctx.current())return false;
  if(!request?.operationId||!request.roomId||!request.code||!request.drawId||!request.startedAt)return false;
  const candidate={code:request.code,roomId:request.roomId,drawId:request.drawId,startedAt:request.startedAt,operationId:request.operationId};
  try{ctx.storage.setItem(key,JSON.stringify(candidate));}catch{error='pending-storage-unavailable';change();return false;}
  pending=candidate;busy=true;error='';change();
  try{
   try{
    const result=await deadline(()=>ctx.submit(candidate));
    if(result?.ok===false&&result.outcome==='rejected'&&result.operationId===candidate.operationId){
     candidate.terminalRejected=true;
     ctx.storage.setItem(key,JSON.stringify(candidate));
    }
   }catch{} // Unknown outcome is not a rejection.
   return ctx.current()?await reconcile():false;
  }finally{busy=false;change();}
 }
 async function check(){
  if(busy||!pending||!ctx.current())return false;
  busy=true;change();try{return await reconcile();}finally{busy=false;change();}
 }
 return {begin,check,status:()=>({busy,pending:!!pending,blocked:busy||!!pending||error==='pending-storage-unavailable',error})};
}
function buttonHtml(input){
 const model=buttonModel(input);
 if(!model.visible)return '';
 const hint=model.hint?' aria-label="'+model.label+'；'+model.hint+'" title="'+model.hint+'"':'';
 return '<button type="button" class="btn btn-danger" data-action="revert-match-start"'+(model.disabled?' disabled':'')+hint+'>'+model.label+'</button>';
}
const api=Object.freeze({dialog:Object.freeze(dialog),buttonModel,buttonHtml,confirmed,createConfirmationController});
if(typeof module==='object'&&module.exports)module.exports=api;
else root.BXHRevertMatchStart=api;
})(typeof window!=='undefined'?window:globalThis);
