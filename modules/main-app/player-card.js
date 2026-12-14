// Public artwork only. Both versions and the active pointer share one atomic IDB write.
window.BXHPlayerCard=(()=>{
 const jobs=new Map(),ready=new Map();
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
  // Keep existing Blob slots readable. WebKit may reject Blob writes in IndexedDB.
  const data=entry.data instanceof ArrayBuffer?entry.data:await entry.blob?.arrayBuffer?.();
  if(!data)return null;
  const bytes=await crypto.subtle.digest('SHA-256',data);
  if(Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')!==entry.hash)return null;
  const url=URL.createObjectURL(new Blob([data],{type:'image/webp'})),img=new Image();
  try{img.src=url;await img.decode();return url}catch{URL.revokeObjectURL(url);return null}
 }
 const warming=new Map();
 // Read only local assets while the authenticated profile is in flight.
 // A missing or obsolete slot must not trigger a speculative download.
 function warmArt(path){
  const hash=window.BXHCardArt?.[path];
  if(!hash||ready.has(path)||jobs.has(path))return;
  if(warming.has(path))return warming.get(path);
  const task=readArt(path,hash).then(result=>{
   if(result.url)ready.set(path,result.url);
   return result;
  }).catch(()=>({entries:[]})).finally(()=>warming.delete(path));
  warming.set(path,task);
  return task;
 }
 async function readArt(path,hash){
  const saved=await record(path).catch(()=>null);
  const entries=saved?[saved[saved.active],saved[saved.active==='A'?'B':'A']].filter(Boolean):[];
  for(const entry of entries)if(entry.hash===hash){
   const url=await verified(entry);if(url)return {url,entries};
  }
  return {entries};
 }
 async function resolveArt(path,hash){
  const {url,entries}=await (warming.get(path)||readArt(path,hash));
  if(url)return url;
  for(let attempt=0;attempt<2;attempt++){
   try{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    let data;
    try{
     const src=path.startsWith('assets/rank-badges/')?path:'assets/card-art/'+hash+'.webp';
     const response=await fetch(src,{mode:'same-origin',signal:controller.signal,cache:attempt?'reload':'default'});
     if(!response.ok)throw Error('asset');
     data=await response.arrayBuffer();
    }finally{clearTimeout(timer)}
    const next={hash,data},url=await verified(next);
    if(url){void record(path,next).catch(()=>{});return url}
   }catch{}
  }

  for(const entry of entries){const url=await verified(entry);if(url)return url}
  return null;
 }
 function art(path,label){
  const text='<span>'+esc(label)+'</span>';
  if(!window.BXHCardArt?.[path])return text;
  const url=ready.get(path);
  const content=url?'<img alt="'+esc(label)+'" src="'+esc(url)+'">':text;
  return '<span class="hc-art" data-hc="'+esc(path)+'">'+content+'</span>';
 }
 function hydrate(){
  const card=document.querySelector('.hunter-card');
  if(!card)return;
  mountedTeam=card.querySelector('[data-card-team]');
  const pending=[];
  for(const el of card.querySelectorAll('.hc-art[data-hc]')){
   const path=el.dataset.hc,hash=window.BXHCardArt?.[path];
   if(!hash||el.querySelector('img'))continue;
   if(!jobs.has(path)){
    const job=resolveArt(path,hash).catch(()=>null).then(url=>{
     if(url)ready.set(path,url);
     else setTimeout(()=>jobs.delete(path),30000);
     return url;
    });
    jobs.set(path,job);
   }
   pending.push({el,path,job:jobs.get(path)});
  }
  if(!pending.length)return;
  // Commit hot images together. A network miss must not hold up cached siblings.
  let timer;
  const deadline=new Promise(resolve=>{timer=setTimeout(resolve,80)});
  const batch=Promise.race([Promise.all(pending.map(x=>x.job)),deadline]).then(()=>clearTimeout(timer));
  for(const {el,path,job} of pending){
   Promise.all([job,batch]).then(([url])=>{
    if(!url||!el.isConnected||el.dataset.hc!==path||el.querySelector('img'))return;
    const img=new Image();img.alt=el.textContent;img.src=url;el.replaceChildren(img);
   });
  }
 }
 function equipped(p,uid){
  const id=p.equippedTitleId;
  if(!uid||!id||p.titleDisplayEnabled===false)return '我的稱號';
  const fresh=engagementSnapshot&&engagementSnapshotUid===uid;
  if(fresh){
   const title=titleById(id);
   if(!title||!earnedTitleIds().has(id)){local('title',null);return '我的稱號'}
   const path=titleArtworkPath(title.name,titleTierClass(title)),label=titleDisplayName(title.name);
   local('title',{id,path,label});
   return art(path,label);
  }
  const saved=local('title');
  return saved?.id===id&&typeof saved.label==='string'?art(saved.path,saved.label):'我的稱號';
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
 const webp=/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]*={0,2}$/;
 const png=/^data:image\/png;base64,iVBOR[A-Za-z0-9+/]*={0,2}$/;
 let revision=0,lastSource,mountedTeam;
 function restoreTeam(uid){
  if(teamOwner===uid)return;
  mountedTeam=null;teamOwner=uid;team=undefined;lastSource=null;revision++;
  const cached=uid&&local('team-preview');
  if(cached?.expires>Date.now()){
   if(cached.empty===true)team=null;
   else if(typeof cached.name==='string')return prepare(uid,cached,revision,true);
  }
 }
 function prewarm(uid){
  if(!uid||uid!==currentAuthUid())return;
  const title=local('title'),grade=local('grade'),rank=local('rank');
  return Promise.allSettled([
   typeof title?.path==='string'&&warmArt(title.path),
   typeof grade?.tier==='string'&&warmArt('assets/hunter-ranks/license-v911/'+grade.tier+'.png'),
   typeof rank?.b==='string'&&warmArt('assets/rank-badges/rank-'+rank.b+'.webp'),
   restoreTeam(uid)
  ]);
 }
 function teamHtml(){
  if(!window.BXHTeamAdminPreview?.visible?.())return '<span class="hc-side">戰隊</span>';
  const uid=currentAuthUid();
  restoreTeam(uid);
  if(team&&!team.emblem)team.emblem=window.BXHTeamEmblemPresets?.render(team.preset)||'';
  return '<button class="hc-side" data-action="player-switch-tab" data-card-route="team-preview" data-card-team><span>'+ (team?.emblem||'')+'</span><span>'+esc(team?.name||(team===null?'未加入':'戰隊'))+'</span></button>';
 }
 async function prepare(uid,t,ticket,cached){
  let emblem='',src=t?.src;
  const preset=t?.preset;
  if(typeof src==='string'&&src.length<=174787&&(webp.test(src)||(cached&&png.test(src)))){
   try{
    const img=new Image();img.src=src;await img.decode();
    if(!cached&&Math.max(img.width,img.height)>96){
     const canvas=document.createElement('canvas');
     const scale=96/Math.max(img.width,img.height);
     canvas.width=Math.max(1,Math.round(img.width*scale));
     canvas.height=Math.max(1,Math.round(img.height*scale));
     canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
     const thumb=canvas.toDataURL('image/webp',.9);
     if((webp.test(thumb)||png.test(thumb))&&thumb.length<src.length){img.src=thumb;await img.decode();src=thumb}
    }
    emblem='<img alt="" src="'+esc(src)+'">';
   }catch{src=null}
  }else src=null;
  if(ticket!==revision||uid!==currentAuthUid()||teamOwner!==uid)return;
  if(t?.src&&!src)lastSource=null;
  if(t&&!emblem)emblem=window.BXHTeamEmblemPresets?.render(preset)||'';
  const next=t?{name:t.name,emblem,preset}:null;
  if(!cached){
   const expires=Date.now()+86400000;
   const cacheable=(!t?.src||src)&&(!src||src.length<48000);
   local('team-preview',!t?{empty:true,expires}:cacheable?{name:t.name,preset,src,expires}:null);
  }
  if(team?.name===next?.name&&team?.emblem===next?.emblem&&team!==undefined)return;
  team=next;
  const el=document.querySelector('[data-card-team]');
  if(el!==mountedTeam)return;
  if(el&&window.BXHTeamAdminPreview?.visible?.()){
   el.firstElementChild.innerHTML=emblem;
   el.lastElementChild.textContent=team?.name||'未加入';
  }
 }
 function updateTeam(uid,t){
  if(!uid||uid!==currentAuthUid()||t===undefined)return;
  const source=t?{name:t.name,preset:t.preset,src:t.emblemSource}:null;
  if(teamOwner===uid&&lastSource&&source&&lastSource.name===source.name&&lastSource.src===source.src&&JSON.stringify(lastSource.preset)===JSON.stringify(source.preset))return;
  if(teamOwner!==uid){team=undefined;mountedTeam=null;}
  teamOwner=uid;lastSource=source;
  void prepare(uid,source,++revision,false);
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
  const title=equipped(p,uid);
  const frame=local('frame');
  const avatar=p.avatarUrl?'<img alt="" src="'+esc(p.avatarUrl)+'">':ROLE_ICON_PLAYER;
  return `<div class="hunter-card">
   <button data-action="hc-avatar" aria-label="頭像與頭像框"><span class="hc-face ${frame==='ice'?'ice':frame==='none'?'plain':''}">${avatar}</span></button>
   <button data-action="player-switch-tab" data-card-route="profile" data-card-title aria-label="我的稱號">${title}</button>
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
 return {hydrate,html,updateTeam,avatar,local,prewarm};
})();
