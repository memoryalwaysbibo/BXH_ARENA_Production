// Public artwork only. Both versions and the active pointer share one atomic IDB write.
window.BXHPlayerCard=(()=>{
 const jobs=new Map();
 let database,teamOwner,team;
 function open(){
  return database??=new Promise((resolve,reject)=>{
   const req=indexedDB.open('bxh-card-art-v1',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('art');
   req.onerror=req.onblocked=()=>reject(Error('storage'));
   req.onsuccess=()=>resolve(req.result);
  });
 }
 async function record(path,next){
  const db=await open();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('art',next?'readwrite':'readonly'),store=tx.objectStore('art');
   const read=store.get(path);
   read.onsuccess=()=>{
    if(!next)return;
    const old=read.result||{},active=old.active==='A'?'B':'A';
    store.put({...old,[active]:next,active},path);
   };
   tx.oncomplete=()=>resolve(read.result);
   tx.onabort=()=>reject(Error('storage'));
  });
 }
 async function verified(entry){
  if(!entry)return null;
  const bytes=await crypto.subtle.digest('SHA-256',await entry.blob.arrayBuffer());
  if(Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')!==entry.hash)return null;
  const url=URL.createObjectURL(entry.blob),img=new Image();
  try{img.src=url;await img.decode();return url}catch{URL.revokeObjectURL(url);return null}
 }
 async function resolveArt(path,hash){
  const saved=await record(path).catch(()=>null);
  const entries=saved?[saved[saved.active],saved[saved.active==='A'?'B':'A']].filter(Boolean):[];
  for(const entry of entries)if(entry.hash===hash){
   const url=await verified(entry);if(url)return url;
  }
  for(let attempt=0;attempt<2;attempt++){
   try{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    let blob;
    try{
     const src=path.startsWith('assets/rank-badges/')?path:'assets/card-art/'+hash+'.webp';
     const response=await fetch(src,{mode:'same-origin',signal:controller.signal,cache:attempt?'reload':'default'});
     if(!response.ok)throw Error('asset');
     blob=await response.blob();
    }finally{clearTimeout(timer)}
    const next={hash,blob},url=await verified(next);
    if(url){void record(path,next).catch(()=>{});return url}
   }catch{}
  }
  jobs.delete(path);
  for(const entry of entries){const url=await verified(entry);if(url)return url}
  return null;
 }
 function art(path,label){
  const text='<span>'+esc(label)+'</span>';
  if(!window.BXHCardArt?.[path])return text;
  return '<span class="hc-art" data-hc="'+esc(path)+'">'+text+'</span>';
 }
 function hydrate(){
  for(const el of document.querySelectorAll('.hc-art[data-hc]')){
   const path=el.dataset.hc,hash=window.BXHCardArt?.[path];
   if(!hash||el.querySelector('img'))continue;
   if(!jobs.has(path))jobs.set(path,resolveArt(path,hash).catch(()=>null));
   jobs.get(path).then(url=>{
    if(!url||!el.isConnected||el.dataset.hc!==path||el.querySelector('img'))return;
    const img=new Image();img.alt=el.textContent;img.src=url;el.replaceChildren(img);
   });
  }
 }
 function local(key,value){
  try{
   const k='bxh-card:'+currentAuthUid()+':'+key;
   if(value!==undefined){
    const v=JSON.stringify(value);if(localStorage.getItem(k)!==v)localStorage.setItem(k,v);
   }
   return JSON.parse(localStorage.getItem(k));
  }catch{return null}
 }
 function teamHtml(){
  if(!window.BXHTeamAdminPreview?.visible?.())return '<span class="hc-side">戰隊</span>';
  const t=teamOwner===currentAuthUid()?team:undefined;
  const emblem=/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]*={0,2}$/.test(t?.emblemSource||'')?'<img alt="" src="'+esc(t.emblemSource)+'">':t?window.BXHTeamEmblemPresets?.render(t.preset)||'':'';
  return '<button class="hc-side" data-action="player-switch-tab" data-card-route="team-preview" data-card-team><span>'+emblem+'</span><span>'+esc(t?.name||(t===null?'未加入':'戰隊'))+'</span></button>';
 }
 function updateTeam(uid,t){
  if(!uid||uid!==currentAuthUid())return;
  teamOwner=uid;team=t||null;
  const el=document.querySelector('[data-card-team]');
  if(el)el.outerHTML=teamHtml();
 }
 let rankedSource,rankedUid,rank;
 function html(p,account){
  const uid=currentAuthUid();
  if(rankedSource!==ladderPublicData.players||uid!==rankedUid){
   rankedSource=ladderPublicData.players;rankedUid=uid;
   rank=rankedSource?.length?rankLadderRows(rankedSource.filter(r=>r.seasonPoints>0)).find(r=>r.uid===uid):null;
   if(ladderPublicLoaded)local('rank',rank?{n:rank.__rank,b:ladderDisplayTier(rank)==='BXH 傳說'?'legend':['unranked','bronze','silver','gold','platinum','diamond','master','grandmaster'][LADDER_TIER_INDEX[ladderTierFromPoints(rank.seasonPoints)]]}:null);
  }
  const r=local('rank'),g=local('grade');
  const title=p.titleDisplayEnabled!==false&&p.equippedTitleId&&titleById(p.equippedTitleId);
  const frame=local('frame');
  const avatar=p.avatarUrl?'<img alt="" src="'+esc(p.avatarUrl)+'">':ROLE_ICON_PLAYER;
  return `<div class="hunter-card">
   <button data-action="hc-avatar" aria-label="頭像與頭像框"><span class="hc-face ${frame==='ice'?'ice':frame==='none'?'plain':''}">${avatar}</span></button>
   <button data-action="player-switch-tab" data-card-route="profile" data-card-title aria-label="我的稱號">${title&&earnedTitleIds().has(title.id)?art(titleArtworkPath(title.name,titleTierClass(title)),titleDisplayName(title.name)):'我的稱號'}</button>
   <button class="hc-side" data-action="player-switch-tab" data-card-route="ladder" aria-label="天梯排行"><span>${r?art('assets/rank-badges/rank-'+r.b+'.webp',''):'◇'}</span><span>${r?'NO.'+esc(String(r.n)):'排行'}</span></button>
   ${account}
   <button data-action="player-switch-tab" data-card-route="stats" data-card-grade aria-label="獵人執照">${g?art('assets/hunter-ranks/license-v911/'+g.tier+'.png',g.label):'獵人執照'}</button>
   ${teamHtml()}
  </div>`;
 }
 function avatar(){
  const d=document.createElement('dialog');
  d.className='hc-dialog';
  d.innerHTML='<h3>頭像與頭像框</h3><button data-action="player-select-avatar">更換頭像</button><p>頭像框 · 僅套用於此裝置</p><button data-frame="gold">曜金框</button><button data-frame="ice">冰藍框</button><button data-frame="none">無框</button><button data-close>關閉</button>';
  const owner=currentAuthUid();
  d.onclick=e=>{
   if(e.target.tagName!=='BUTTON')return;
   const f=e.target.dataset.frame;
   if(f&&owner===currentAuthUid()){local('frame',f);renderPreservingScroll()}
   d.close();
  };
  d.onclose=()=>d.remove();document.body.append(d);d.showModal();
 }
 return {hydrate,html,updateTeam,avatar,local};
})();
