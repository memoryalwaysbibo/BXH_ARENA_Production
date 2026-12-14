// View hints only affect fetch timing. Authorization stays in the existing UI and services.
window.BXHStartup=(()=>{
 'use strict';
 const groups=new Map(), loaded=new Set(), times=new Map();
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
 function template(key,check){
  const paths=Array.from(document.querySelector('#startup-'+key).content.querySelectorAll('script'),s=>s.src);
  register(key,paths,check);
  if(!returning)load(key).catch(()=>{});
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
 const labels={shop:'商城與訂單',team:'戰隊',ladder:'排行榜',history:'版本更新'};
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
 // Keep only durations in this document. No user identifiers or analytics requests.
 function observe(){
  if(!document.querySelector('.hunter-card'))return;
  if(!times.has('card'))times.set('card',performance.now());
  if(times.has('lobby')||!document.querySelector('[data-lobby-root]'))return;
  times.set('lobby',performance.now());
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(document.querySelector('.hunter-card')&&document.querySelector('[data-lobby-root]'))times.set('paint',performance.now());
  }));
 }
 function report(){
  if(!isSuperAdmin())return;
  const nav=performance.getEntriesByType('navigation')[0];
  const ms=v=>v>0?Math.round(v)+' ms':'尚無紀錄';
  const message=[
   '頁面開始至 DOM 就緒　'+ms(nav?.domContentLoadedEventEnd),
   '頁面開始至名片建立　'+ms(times.get('card')),
   '頁面開始至大廳建立　'+ms(times.get('lobby')),
   '大廳建立至下一次繪製估計　'+ms(times.get('paint')-times.get('lobby')),
   '本次啟動　'+(returning?'玩家回訪':'一般載入'),
   '僅記錄本頁，含登入等待時間。畫面建立時間不代表資料已全部同步。'
  ].join('\n');
  openModal({type:'generic',title:'啟動時間',message,confirmLabel:'關閉'});
 }
 return {register,template,load,pending,retry,observe,report,returning};
})();
