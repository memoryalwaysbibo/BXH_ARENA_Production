// Permanent work identifiers. Never assign by display order or reuse retired codes.
window.BXHWorks=(()=>{
 const skins=Object.freeze({gold:'SK-001',blue:'SK-002',red:'SK-003',green:'SK-004',directive:'SK-005',
  'three-gods':'SK-006',hunter:'SK-007',akatsuki:'SK-008',clow:'SK-009',zeon:'SK-010',gundam:'SK-011',noel:'SK-012'});
 const frames=Object.freeze({gold:'FR-001',ice:'FR-002','winter26-glory':'FR-003','winter26-deer':'FR-004',
  'winter26-frost':'FR-005','winter26-cookie':'FR-006'});
 return Object.freeze({
  skin:id=>Object.hasOwn(skins,id)?skins[id]:'',
  frame:id=>Object.hasOwn(frames,id)?frames[id]:'',
  title:id=>id==='winter26_collector'?'TL-001':id?'TL-ID-'+id:'',
  product:id=>id?'SK-P-'+id:''
 });
})();
window.BXHWinter=(()=>{
 'use strict';
 const ids=['glory','deer','frost','cookie'],names=['聖誕榮耀','黑曜聖鹿','冰霜王冠','薑餅奇緣'];
 const deadline='兌換至 2027/01/15（台灣時間）';
 const prefix='winter26-';
 function ring(value){
  const i=ids.findIndex(id=>prefix+id===value);
  return i<0?'':'<span aria-hidden="true" class="w26-ring w26-'+i+'"></span>';
 }
 function banner(){
  return '<button class="w26-banner" data-action="commerce-winter26"><small>' + deadline + '</small><strong>聖誕典藏祭</strong>集齊四款頭像框，解鎖聖夜典藏者</button>';
 }
 let active;
 function open(){
  const uid=currentAuthUid(),epoch=engagementSessionEpoch;
  if(!uid||active)return;
  const d=document.createElement('dialog');
  active=d;
  d.className='w26';d.setAttribute('aria-label','聖誕頭像框');
  let pendingCheck=false,data,busy=false,confirming=false,index=Math.max(0,ids.findIndex(id=>prefix+id===BXHPlayerCard.local('frame')));
  const valid=()=>active===d&&uid===currentAuthUid()&&epoch===engagementSessionEpoch;
  function draw(message=''){
   if(!valid()){d.close();return}
   const id=ids[index],has=data?.owned.includes(id),using=BXHPlayerCard.local('frame')===prefix+id;
   const disabled=!has&&(data?.open!==true||data.balance<500);
   const label=has?(using?'卸下頭像框':'套用頭像框'):data?.open!==true?'目前未開放兌換':
    data.balance<500?'還差 '+(500-data.balance)+' 點':confirming?'確認扣除 500 點':'兌換 · 500 點';
   d.innerHTML='<header><strong>聖誕頭像框</strong><button aria-label="關閉" data-close>×</button></header>'+
    (data?`<section class="w26-preview"><small>${deadline}</small><div class="w26-face"><img alt="">${ring(prefix+id)}</div>
     <b>${names[index]} · ${window.BXHWorks.frame(prefix+id)}</b><div>活躍點數　${data.balance.toLocaleString('zh-TW')} 點</div></section>
     <div class="w26-grid">${ids.map((v,i)=>`<button data-i="${i}" aria-pressed="${index===i}" ${busy?'disabled':''}>
      <span class="w26-face">${ring(prefix+v)}</span>${names[i]}<small>${data.owned.includes(v)?(BXHPlayerCard.local('frame')===prefix+v?'使用中':'已擁有'):'500 點'}</small></button>`).join('')}</div>
     <p role="status">${busy?'正在確認兌換…':message||(confirming?'兌換「'+names[index]+'」後剩 '+(data.balance-500)+' 點':'每款永久持有，可隨時更換')}</p>
     <button class="w26-main" data-apply ${busy||disabled?'disabled':''}>${label}</button>
     ${confirming&&!busy?'<button data-cancel>取消</button>':''}
     <footer><small>${window.BXHWorks.title("winter26_collector")}</small> · 收藏進度　${data.owned.length} / 4<img alt="聖夜典藏者" src="assets/title-limited-winter26.webp">
     ${data.owned.length===4?'已集齊 · 聖夜典藏者<button type="button" class="w26-main" data-titles>前往我的稱號</button>':'集齊四款，解鎖「聖夜典藏者」'}</footer>`:
     busy?'<p role="status">正在讀取收藏…</p>':'<p role="alert">'+message+'</p><button data-retry>重新查詢收藏與餘額</button>');
   const photo=d.querySelector('.w26-face img');
   if(photo)photo.src=document.querySelector('.hunter-card .hc-face img')?.src||'assets/bxh-logo-gods-arena.webp';
  }
  async function load(buy=false){
   if(busy||!valid())return;
   if(buy)pendingCheck=true;
   busy=true;draw();
   let message='';
   try{
    const result=await window.BXHWinterPoints(uid,epoch,buy?ids[index]:null);
    if(!valid())return;
    if(result.uid!==uid||result.price!==500||!Number.isSafeInteger(result.balance)||result.balance<0||
      !Array.isArray(result.owned)||!result.owned.every(v=>ids.includes(v))||new Set(result.owned).size!==result.owned.length||
      (buy&&!result.owned.includes(ids[index])))throw Error();
    data=result;
    const checking=pendingCheck&&!buy;
    pendingCheck=false;
    if(checking)message=data.owned.includes(ids[index])?
     '已確認持有「'+names[index]+'」 · 本次查詢未扣點':
     '目前尚未查到此相框，請稍後核對積分紀錄。';
    if(data.owned.length===4&&(buy||checking))requestEngagementSnapshot(true);
    if(buy)message=result.charged===500?'兌換成功 · 已扣除 500 點':'已擁有，未重複扣點';
   }catch{
    data=null;
    message=pendingCheck?'兌換結果待確認。請重新查詢收藏與餘額，查詢不會扣點。':'暫時無法讀取收藏，請稍後再試。';
   }finally{busy=false;confirming=false;if(valid())draw(message)}
  }
  d.onclick=e=>{
   const b=e.target.closest('button');
   if(!b||!valid())return;
   if(b.hasAttribute('data-close'))return d.close();
   if(busy)return;
   if(b.hasAttribute('data-titles')&&data?.owned.length===4){
    const route=document.querySelector('.hunter-card [data-card-title]');
    if(!route){draw('請至「我的資料 → 我的稱號」裝備');return}
    d.close();route.click();return;
   }
   if(b.hasAttribute('data-retry'))return load();
   if(b.dataset.i!==undefined){index=Number(b.dataset.i);confirming=false;draw();return}
   if(b.hasAttribute('data-cancel')){confirming=false;draw();return}
   if(!b.hasAttribute('data-apply')||!data)return;
   const id=ids[index],value=prefix+id;
   if(data.owned.includes(id)){
    BXHPlayerCard.local('frame',BXHPlayerCard.local('frame')===value?'none':value);
    renderPreservingScroll();d.close();return;
   }
   if(data.open!==true||data.balance<500)return;
   if(confirming)return load(true);
   confirming=true;draw();
  };
  const timer=setInterval(()=>{if(!valid())d.close()},300);
  d.onclose=()=>{clearInterval(timer);active=null;d.remove()};
  document.body.append(d);d.showModal();load();
 }
 return {open,banner,ring};
})();
