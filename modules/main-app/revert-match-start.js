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
const remakeDialog=Object.freeze({
 type:'generic',focusCancel:true,title:'賽事已產生比分，是否重製賽果？',
 message:'確認重製後，現行比分、勝負、晉級及勝利方式將備份並失效。賽事退回尚未開始，名單、報到及裁判席位完整保留，必須重新抽籤。尚未結算的積分不派發。',
 cancelLabel:'保留既有賽果',confirmLabel:'確認重製賽果',danger:true
});
function buttonModel({status,verifiedRoom=false,authorized=false,scoreEvidence,pending=false,remakeAuthorized=false,remakeVerified=false,settlementEvidence}={}){
 const remake=scoreEvidence==='recorded'&&remakeAuthorized===true&&remakeVerified===true&&settlementEvidence==='unsettled';
 if((status!=='live'&&!(status==='settling'&&remake))||verifiedRoom!==true||authorized!==true)return {visible:false,disabled:true};
 if(pending)return {visible:true,disabled:true,label:'雲端儲存中',hint:'尚未取得雲端確認，請勿重複操作。'};
 if(remake)return {visible:true,disabled:false,label:'撤銷開賽',hint:'已有比賽紀錄，須再次確認重製賽果。',mode:'remake'};
 if(scoreEvidence==='recorded')return {visible:true,disabled:true,label:'撤銷開賽',hint:'已有比賽紀錄，不可撤銷開賽。'};
 if(scoreEvidence!=='clear')return {visible:true,disabled:true,label:'撤銷開賽',hint:'尚未確認比分及計分狀態。'};
 return {visible:true,disabled:false,label:'撤銷開賽',hint:''};
}
// The integration adapter supplies authenticated server readback, not local state.
function confirmed(readback,request){
 const {receipt,privateData,publicData}=readback||{};
 return readback?.ok===true&&receipt?.ok===true&&receipt.operationId===request.operationId&&
   receipt.roomId===request.roomId&&receipt.code===request.code&&receipt.oldDrawId===request.drawId&&
   (receipt.qrCheckinRevision!=null?Number.isSafeInteger(receipt.qrCheckinRevision)&&receipt.qrCheckinRevision>0&&privateData?.qrCheckinManaged===true&&publicData?.qrCheckinManaged===true&&privateData.qrCheckinRevision===receipt.qrCheckinRevision&&publicData.qrCheckinRevision===receipt.qrCheckinRevision:privateData?.qrCheckinManaged!==true)&&
   (receipt.registrationVersion===3?(privateData?.registrationFlowVersion===3&&privateData.meta?.registrationFlowVersion===3&&publicData?.registrationFlowVersion===3&&publicData.meta?.registrationFlowVersion===3&&Number.isSafeInteger(privateData.registrationRosterRevision)&&privateData.registrationRosterRevision>=0&&privateData.registrationRosterRevision===publicData.registrationRosterRevision):privateData?.registrationFlowVersion!==3)&&
   (request.mode==='remake'?receipt.mode==='remake'&&receipt.confirmationDigest===request.confirmationDigest&&privateData?.bracketDraw?.remade===true:receipt.mode!=='remake')&&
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
 return a.matches.map(identity).sort().join('\n')===b.matches.map(identity).sort().join('\n')&&(
  a.registrationFlowVersion===3?b.registrationFlowVersion===3&&a.meta?.registrationFlowVersion===3&&b.meta?.registrationFlowVersion===3&&Number.isSafeInteger(a.registrationRosterRevision)&&a.registrationRosterRevision>=0&&a.registrationRosterRevision===b.registrationRosterRevision&&['open','closed','full','scheduled'].includes(result.privateRegistrationStatus)&&result.privateRegistrationStatus===result.publicRegistrationStatus&&a.meta.registrationStatus===result.privateRegistrationStatus
  :result.privateRegistrationStatus==='started'&&result.publicRegistrationStatus==='started');
}
const pendingKey=key=>'bxh-revert-start-pending-v1:'+key;
function hasPending(storage,key,{code,roomId}){
 try{
  const request=JSON.parse(storage.getItem(pendingKey(key))||'null');
  return !!request&&request.code===code&&request.roomId===roomId&&typeof request.operationId==='string'&&!!request.operationId;
 }catch{return false;}
}
function createConfirmationController(ctx){
 const key=pendingKey(ctx.key);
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
    result.privateData?.bracketDraw?.id===current.drawId&&['live',...(current.mode==='remake'?['settling']:[])].includes(result.privatePhase)&&result.publicPhase===result.privatePhase&&liveMirrorsAgree(result)){
     if(await ctx.apply(result.privateData)!==true||!ctx.current()){error='confirmation-unresolved';return false;}ctx.storage.removeItem(key);pending=null;error='rejected';ctx.rejected?.();return false;
   }
   error='confirmation-unresolved';return false;
  }catch{error='confirmation-unresolved';return false;}
 }
 async function begin(request){
  if(busy||pending||error==='pending-storage-unavailable'||!ctx.current())return false;
  if(!request?.operationId||!request.roomId||!request.code||!request.drawId||!request.startedAt)return false;
  if(request.mode==='remake'&&!/^[a-f0-9]{64}$/.test(request.confirmationDigest||''))return false;
  if(request.mode!=null&&request.mode!=='remake')return false;
  const candidate={code:request.code,roomId:request.roomId,drawId:request.drawId,startedAt:request.startedAt,operationId:request.operationId,...(request.mode==='remake'?{mode:'remake',confirmationDigest:request.confirmationDigest}:{})};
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
// The first dialog requests a read-only server preview; the second is an
// explicit choice. Closing or keeping results never submits a write.
function createRemakeChoice(ctx){
 let preview=null,busy=false,generation=0;
 function keep(){generation++;preview=null;}
 async function prepare(request){
  if(busy||!ctx.current())return null;
  busy=true;const token=++generation;preview=null;
  try{
   let timer;
   let p;
   try{p=await Promise.race([Promise.resolve().then(()=>ctx.preview(request)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('preview-timeout')),ctx.timeoutMs??20000);})]);}
   finally{clearTimeout(timer);}
   if(token!==generation||!ctx.current()||p?.ok!==true||p.mode!=='remake'||
    !['code','roomId','drawId','startedAt','operationId'].every(k=>p[k]===request[k])||!/^[a-f0-9]{64}$/.test(p.confirmationDigest||''))return null;
   preview={code:p.code,roomId:p.roomId,drawId:p.drawId,startedAt:p.startedAt,operationId:p.operationId,mode:'remake',confirmationDigest:p.confirmationDigest};
   return {...remakeDialog,matchCount:p.matchCount,completedMatchCount:p.completedMatchCount};
  }catch{return null;}finally{busy=false;}
 }
 async function confirm(){
  if(busy||!preview||!ctx.current())return false;
  const request=preview;keep();return await ctx.controller.begin(request);
 }
 return {prepare,keep,confirm,status:()=>({busy,ready:!!preview})};
}
// Candidate callable transport: auth and App Check are supplied by the existing
// cloud transport factory. Never cache capability across actor/room/draw changes.
function createTransport({invoke,current}){
 if(typeof invoke!=='function'||typeof current!=='function')throw Error('revert-transport-required');
 let cached=null,generation=0;
 const fields=['actorUid','code','roomId','drawId','startedAt'];
 const same=(a,b)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
 const invalidate=()=>{generation++;cached=null;};
 async function refresh(snapshot){
  invalidate();const token=generation;
  if(!same(snapshot,current()))return null;
  const payload=Object.fromEntries(fields.filter(k=>k!=='actorUid').map(k=>[k,snapshot[k]]));
  try{
   const result=await invoke({action:'capability',payload});
   if(token!==generation||!same(snapshot,current())||result?.ok!==true||!same(result,snapshot))return null;
   cached={...result};return {...cached};
  }catch{return null;}
 }
 const call=(action,payload)=>invoke({action,payload});
 return Object.freeze({refresh,invalidate,capability:snapshot=>same(snapshot,current())&&same(snapshot,cached)?{...cached}:null,
  submit:payload=>{invalidate();return call('submit',payload);},read:payload=>call('read',payload),preview:payload=>call('preview',payload)});
}
// Device-local evidence is an additional veto, not server authorization.
// Every retained legacy queue row for this room (including failed/conflicted)
// requires reconciliation before a lifecycle command. No scan of cloud data.
async function localScoreQuiescent({code,roomId,matches,uploads,busyKeys,readQueue,online,recovering}){
 if(!code||!roomId||typeof readQueue!=='function')return false;
 const value=x=>typeof x==='function'?x():x;
 const localClear=()=>value(online)===true&&value(recovering)!==true&&Array.isArray(value(matches))&&!value(matches).some(m=>m?.offlinePendingSync||m?.offlineOperationQueuedAt)&&
  !Array.from(typeof uploads==='function'?uploads():uploads||[]).some(u=>u?.roomId===roomId&&u.code===code&&(u.pending||['uploading','slow','unknown'].includes(u.phase)))&&
  !Array.from(busyKeys||[]).some(k=>typeof k==='string'&&k.startsWith(code+':'));
 let timer;
 try{
  if(!localClear())return false;
  const rows=await Promise.race([Promise.resolve().then(readQueue),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('queue-timeout')),5000);})]);
  return Array.isArray(rows)&&!rows.some(r=>!r||typeof r.tournamentCode!=='string'||r.tournamentCode.toUpperCase()===code.toUpperCase())&&localClear();
 }catch{return false;}finally{clearTimeout(timer);}
}
// Keep the existing draw controller. The staged start writer uses the existing
// cloud receipt controller for START only, never a parallel draw flow.
function combineStartController(draw,start){
 let last=draw;
 const active=()=>start.blocked()?start:draw.blocked()?draw:last;
 return {...draw,server:true,
  start:early=>{if(draw.blocked())return Promise.resolve(false);last=start;return start.start(early);},
  begin:options=>{if(start.blocked())return Promise.resolve(false);last=draw;return draw.begin(options);},
  blocked:()=>draw.blocked()||start.blocked(),status:()=>active().status(),
  retry:()=>active().retry(),
  submit:()=>active()===start?(start.status().pending?start.retry():Promise.resolve(false)):draw.submit(),
  discard:()=>start.blocked()?false:draw.discard?.(),
  verify:snapshot=>start.blocked()?Promise.resolve(false):draw.verify(snapshot)};
}
// Runtime entry contract. Capability must come from a verified server adapter
// bound to the current actor, room and draw; rendering never fetches evidence.
function createEntry(ctx){
 const controller=createConfirmationController(ctx);
 const choice=createRemakeChoice({...ctx,controller});
 let opening=false;
 const bound=()=>{
  if(!ctx.current())return null;
  let s,cap;try{s=ctx.snapshot();cap=ctx.capability(s);}catch{return null;}
  if(!s||!cap||!['code','roomId','drawId','startedAt','actorUid'].every(k=>cap[k]===s[k]))return null;
  return {s,cap};
 };
 function model(){
  const b=bound(),status=controller.status();
  return buttonModel({status:b?.s.status,verifiedRoom:b?.cap.verifiedRoom,authorized:b?.cap.authorized,
   scoreEvidence:b?.cap.scoreEvidence,remakeAuthorized:b?.cap.remakeAuthorized,remakeVerified:b?.cap.remakeVerified,
   settlementEvidence:b?.cap.settlementEvidence,pending:status.blocked||opening});
 }
 function same(request,mode){
  const b=bound();if(!ctx.current()||!b||!['code','roomId','drawId','startedAt','actorUid'].every(k=>request[k]===b.s[k]))return false;
  const m=buttonModel({...b.cap,status:b.s.status});return m.visible&&!m.disabled&&!controller.status().blocked&&(mode==='remake'?m.mode==='remake':m.mode!=='remake');
 }
 async function open(){
  const b=bound(),m=model();if(opening||!b||m.disabled||!m.visible||!ctx.current())return false;
  const request={...b.s,operationId:ctx.operationId()},mode=m.mode;
  const payload=Object.fromEntries(['code','roomId','drawId','startedAt','operationId'].map(k=>[k,request[k]]));
  ctx.modal({...dialog,type:'generic',focusCancel:true,onConfirm:async()=>{
   if(opening||!same(request,mode))return;
   opening=true;ctx.changed?.();
   try{
    if(await ctx.flush()!==true||!same(request,mode)){ctx.warn?.('尚未確認前一筆雲端操作，請重新核對。');return;}
    if(mode==='remake'){
     const second=await choice.prepare(payload);
     if(!second||!same(request,mode)){choice.keep();ctx.warn?.('尚未確認賽果重製條件。');return;}
     ctx.modal({...second,revertCancel:choice.keep,onConfirm:async()=>{
      if(opening)return;
      if(!same(request,mode)){choice.keep();return;}
      opening=true;ctx.changed?.();
      try{
       if(await ctx.flush()!==true||!same(request,mode)){choice.keep();ctx.warn?.('尚未確認前一筆雲端操作，請重新核對。');return;}
       await choice.confirm();
      }finally{opening=false;ctx.changed?.();}
     }});
    }else await controller.begin(payload);
   }finally{opening=false;ctx.changed?.();}
  }});
  return true;
 }
 return {open,model,html:()=>renderButton(model()),blocked:()=>opening||controller.status().busy||controller.status().pending,check:()=>controller.check(),status:controller.status};
}
function renderButton(model){
 if(!model.visible)return '';
 const hint=model.hint?' aria-label="'+model.label+'；'+model.hint+'" title="'+model.hint+'"':'';
 return '<button type="button" class="btn btn-danger" data-action="revert-match-start"'+(model.disabled?' disabled':'')+hint+'>'+model.label+'</button>';
}
function buttonHtml(input){return renderButton(buttonModel(input));}
const api=Object.freeze({dialog:Object.freeze(dialog),remakeDialog,buttonModel,buttonHtml,confirmed,createConfirmationController,createRemakeChoice,createEntry,createTransport,localScoreQuiescent,combineStartController,hasPending});
if(typeof module==='object'&&module.exports)module.exports=api;
else root.BXHRevertMatchStart=api;
})(typeof window!=='undefined'?window:globalThis);
