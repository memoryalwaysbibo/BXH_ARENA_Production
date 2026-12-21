// View hints only affect fetch timing. Authorization stays in the existing UI and services.
window.BXHStartup=(()=>{
 'use strict';
 const groups=new Map(), loaded=new Set();
 let returning=false;
 try{
  const view=JSON.parse(sessionStorage.getItem('bxh_prod_auth_view_v1'));
  const query=new URLSearchParams(location.search);
  query.delete('bxh_build');
  query.delete('bxh_force');
  returning=view?.mode==='player'&&view.phase==='player-center'&&!query.toString()&&!location.hash;
 }catch{}
 function register(key,paths,check){
  groups.set(key,{paths,check});
 }
 function template(key,check,eager=!returning){
  const paths=Array.from(document.querySelector('#startup-'+key).content.querySelectorAll('script'),s=>s.src);
  register(key,paths,check);
  if(eager)load(key).catch(()=>{});
 }
 function load(key){
  const group=groups.get(key);
  if(!group)return Promise.reject(Error('Unknown feature'));
  if(group.check())return Promise.resolve();
  if(group.job)return group.job;
  group.failed=false;
  group.job=(async()=>{
   for(const src of group.paths){
    if(loaded.has(src))continue;
    await new Promise((ok,fail)=>{
     const script=document.createElement('script');
     script.onload=()=>{loaded.add(src);ok()};
     script.onerror=()=>{script.remove();fail(Error('Feature unavailable'))};
     script.src=src;document.head.append(script);
    });
   }
   if(!group.check())throw Error('Feature not ready');
  })().catch(error=>{group.failed=true;group.job=null;throw error});
  return group.job;
 }
 const labels={shop:'商城與訂單',team:'戰隊',ladder:'排行榜','team-board':'戰隊榜','hunter-board':'獵人榜',history:'版本更新'};
 function pending(key){
  const group=groups.get(key);
  if(!group||group.check())return '';
  if(!group.failed&&!group.waiting){
   group.waiting=true;
   load(key).catch(()=>{}).then(()=>{
    group.waiting=false;
    if(document.querySelector('[data-loading-feature="'+key+'"]'))renderPreservingScroll();
   });
  }
  const retry=group.failed?'<button class="btn btn-sm" data-action="retry-startup" data-feature="'+key+'">重新載入</button>':'';
  return '<section role="status" class="panel" data-loading-feature="'+key+'">'+labels[key]+(retry?'暫時無法載入。':'載入中…')+retry+'</section>';
 }
 function retry(key){
  const group=groups.get(key);
  if(group?.failed){group.failed=false;renderPreservingScroll()}
 }
 // No persistence or reporting endpoint. Discard callbacks from an earlier sign-in.
 let owner,session,dialog;
 function reset(uid){
  dialog?.close();
  dialog=null;
  owner=uid;
  session={times:{},samples:{},bytes:0,requests:0};
 }
 function current(){
  const uid=currentAuthUid();
  if(!session||uid!==owner)reset(uid);
  return session;
 }
 function track(key){
  const s=current(),start=performance.now();
  return (source,bytes=0,code)=>{
   if(s!==session)return;
   if(source==='attempt'){s.requests++;return}
   if(source==='response'){
    s.bytes+=bytes;
    return;
   }
   if(key==='team'){
    const reason=String(code||'').replace(/^functions\//,'');
    const known=['deadline-exceeded','unavailable','network-request-failed','unauthenticated','permission-denied','app-check-unavailable','auth-required','service-unavailable','stale-session','internal','not-found','resource-exhausted'];
    s.teamLatest={source,reason:source==='error'?(known.includes(reason)?reason:'unknown'):null,count:(s.teamLatest?.count||0)+1};
   }
   // Count the first resolved lookup per artwork slot. Repainting is not a hit.
   if(!s.samples[key])s.samples[key]={source,ms:performance.now()-start,bytes};
  };
 }
 const watching=new WeakSet(),avatars=new WeakSet();
 function visual(){
  if(!session||session.times.visual||!session.times.card||!isSuperAdmin())return;
  const card=document.querySelector('.hunter-card');
  if(!card)return;
  const s=session,t=s.times;
  const avatar=card.querySelector('.hc-face img');
  if(avatar&&!s.samples.avatar){
   const done=()=>{if(s===session&&avatar.isConnected&&!s.samples.avatar){
    s.samples.avatar={source:avatar.naturalWidth?'visible':'error',ms:performance.now()-t.card};
   }};
   if(avatar.complete)done();
   else if(!avatars.has(avatar)){
    avatars.add(avatar);
    avatar.addEventListener('load',done,{once:true});
    avatar.addEventListener('error',done,{once:true});
   }
  }
  if(card.querySelector('[data-card-team]')&&!window.BXHPlayerCard?.teamReady?.())return;
  for(const el of card.querySelectorAll('.hc-art'))if(!el.querySelector('img'))return;
  for(const img of card.querySelectorAll('img')){
   if(img.complete&&img.naturalWidth)continue;
   if(!watching.has(img)){
    watching.add(img);
    img.addEventListener('load',visual,{once:true});
   }
   return;
  }
  if(t.frame)return;
  t.frame=true;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   t.frame=false;
   if(s!==session||!isSuperAdmin())return;
   if(!card.isConnected)return visual();
   if([...card.querySelectorAll('img')].every(img=>img.complete&&img.naturalWidth))t.visual=performance.now();
  }));
 }
 function observe(){
  const s=current(),t=s.times;
  if(!isSuperAdmin())dialog?.close();
  if(!document.querySelector('.hunter-card'))return;
  t.card??=performance.now();
  visual();
  if(t.lobby||!document.querySelector('[data-lobby-root]'))return;
  t.lobby=performance.now();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(s===session&&document.querySelector('.hunter-card')&&document.querySelector('[data-lobby-root]'))t.paint=performance.now();
  }));
 }
 register('diagnostics',['modules/main-app/card-diagnostics.js?v=20261216-team-1'],()=>!!window.BXHCardDiagnostics);
 async function report(){
  if(!isSuperAdmin()||!currentAuthUid())return;
  const s=current();
  const allowed=()=>s===session&&owner===currentAuthUid()&&isSuperAdmin();
  try{await load('diagnostics')}catch{
   if(allowed())showToast('診斷面板載入失敗，請再試一次。',true);
   return;
  }
  if(!allowed()||dialog?.open)return;
  dialog=window.BXHCardDiagnostics(s,returning,allowed);
 }
 return {register,template,load,pending,retry,observe,report,returning,reset,track,visual};
})();
