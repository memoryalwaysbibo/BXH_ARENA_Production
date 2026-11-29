(function(root){
'use strict';
const reasonOf=e=>e?.details?.reason||e?.message;
function create(ctx){
 const key='bxh-prestart-recovery:'+JSON.stringify([ctx.uid,ctx.code,ctx.roomId]);
 let busy=false;
 const load=()=>{const raw=ctx.storage.getItem(key);if(!raw)return null;const x=JSON.parse(raw);if(x?.code!==ctx.code||x.roomId!==ctx.roomId||x.action!=='cancelUnusedDraw'||!x.operationId)throw Error('recovery-storage-invalid');return x;};
 const base={code:ctx.code,roomId:ctx.roomId};
 async function run(fn){if(busy||!ctx.current())throw Error('recovery-busy');busy=true;ctx.changed();try{return await fn();}finally{busy=false;if(ctx.current())ctx.changed();}}
 async function confirm(req){
  if(!ctx.current())throw Error('stale-session');
  const snapshot=await ctx.read();
  if(!ctx.current()||!snapshot?.ok||snapshot.data?.id!==ctx.roomId||snapshot.data.startedAt||snapshot.publicData?.startedAt||snapshot.data?.bracketSize!==0||snapshot.publicData?.bracketSize!==0||snapshot.data.matches?.length!==0||snapshot.publicData.matches?.length!==0||snapshot.data.bracketDraw?.cancelled!==true)throw Error('recovery-readback-unconfirmed');
  const result=await ctx.call({...base,action:'verify',operationId:req.operationId});
  if(!ctx.current()||result?.verified!==true||result.drawId!==snapshot.data.bracketDraw.id||result.revision!==snapshot.data.bracketDraw.revision)throw Error('recovery-readback-unconfirmed');
  ctx.apply(snapshot.data);ctx.storage.removeItem(key);return result;
 }
 async function submit(req){
  try{const r=await ctx.call(req);if(r?.ok!==true||r.cancelled!==true)throw Error('recovery-unconfirmed');}
  catch(e){
   // A definitive stale preview means this request was rejected. A timeout or
   // unavailable response keeps the original operation for explicit retry.
   if(e?.code==='functions/failed-precondition'&&reasonOf(e)==='recovery-preview-stale')ctx.storage.removeItem(key);
   throw e;
  }
  return confirm(req);
 }
 return {
  busy:()=>busy,pending:load,blocked:()=>{try{return busy||!!load();}catch{return true;}},
  preview:()=>run(async()=>{if(load())throw Error('recovery-pending');const v=await ctx.call({...base,action:'preview'});if(!ctx.current()||v?.ok!==true||v.code!==ctx.code||v.roomId!==ctx.roomId||!/^[a-f0-9]{64}$/.test(v.token||''))throw Error('recovery-preview-unconfirmed');return v;}),
  apply:(preview,reason)=>run(async()=>{
   if(load())throw Error('recovery-pending');
   if(preview?.code!==ctx.code||preview.roomId!==ctx.roomId||!/^[a-f0-9]{64}$/.test(preview.token||'')||typeof reason!=='string'||reason.trim().length<8||reason.length>500)throw Error('invalid-operation');
   const req={...base,action:'cancelUnusedDraw',token:preview.token,reason:reason.trim(),operationId:ctx.operationId()};
   ctx.storage.setItem(key,JSON.stringify(req));return submit(req);
  }),
  retry:()=>run(async()=>{const req=load();if(!req)throw Error('operation-not-found');return submit(req);}),
 };
}
const api={create};if(typeof module==='object'&&module.exports)module.exports=api;else root.BXHPrestartRecovery=api;
})(typeof window==='object'?window:globalThis);
