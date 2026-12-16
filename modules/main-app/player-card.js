// Public artwork and account-scoped team previews. Both versions and the active pointer share one atomic IDB write.
window.BXHPlayerCard=(()=>{
 const jobs=new Map(),ready=new Map();
 let database,teamOwner,team,liveMembership;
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
    const previous=read.result;
    const reset=path.startsWith('team-preview:')&&(!next.src||previous?.[previous.active]?.id!==next.id);
    const old=reset?{}:previous||{},active=old.active==='A'?'B':'A';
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
 function measure(path){
  const key=path.startsWith('assets/rank-badges/')?'rank':path.startsWith('assets/hunter-ranks/')?'grade':'title';
  return window.BXHStartup?.track?.(key);
 }
 const entrySize=e=>e.data?.byteLength||e.blob?.size||0;
 const imageBytes=src=>Math.floor(src.slice(src.indexOf(',')+1).replace(/=+$/,'').length*3/4);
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
  const finish=measure(path);
  const saved=await record(path).catch(()=>null);
  const entries=saved?[saved[saved.active],saved[saved.active==='A'?'B':'A']].filter(Boolean):[];
  for(const entry of entries)if(entry.hash===hash){
   const url=await verified(entry);if(url){
    finish?.(entry===saved[saved.active]?'active':'backup',entrySize(entry));
    return {url,entries};
   }
  }
  return {entries};
 }
 async function resolveArt(path,hash){
  const finish=measure(path);
  const {url,entries}=await (warming.get(path)||readArt(path,hash));
  if(url)return url;
  for(let attempt=0;attempt<2;attempt++){
   try{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    let data;
    try{
     const src=path.startsWith('assets/rank-badges/')?path:'assets/card-art/'+hash+'.webp';
     finish?.("attempt");
     const response=await fetch(src,{mode:'same-origin',signal:controller.signal,cache:attempt?'reload':'default'});
     if(!response.ok)throw Error('asset');
     data=await response.arrayBuffer();
     finish?.("response",data.byteLength);
    }finally{clearTimeout(timer)}
    const next={hash,data},url=await verified(next);
    if(url){finish?.("fetch");void record(path,next).catch(()=>{});return url}
   }catch{}
  }

  for(const entry of entries){const url=await verified(entry);if(url){finish?.("stale");return url}}
  finish?.("error");
  return null;
 }
 function art(path,label){
  const text='<span>'+esc(label)+'</span>';
  if(!window.BXHCardArt?.[path])return text;
  const url=ready.get(path);
  const content=url?'<img alt="'+esc(label)+'" src="'+esc(url)+'">':text;
  return '<span class="hc-art" data-hc="'+esc(path)+'">'+content+'</span>';
 }
 function hydrateArt(card){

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
   jobs.get(path).then(url=>{
    if(!url||!el.isConnected||el.dataset.hc!==path||el.querySelector('img'))return;
    const img=new Image();img.alt=el.textContent;img.src=url;el.replaceChildren(img);window.BXHStartup?.visual?.();
   });
  }
 }
 function hydrate(){
  const card=document.querySelector('.hunter-card');
  if(!card)return;
  mountedTeam=card.querySelector('[data-card-team]');
  hydrateArt(card);
  if(!honor||honor.uid!==currentAuthUid())return;
  bindMenuRefresh();
  checkHonor();
 }
 function menuRefresh(){
  if(!honor||honor.uid!==currentAuthUid())return '';
  return '<div class="pm-sync"><small data-honor-status role="status"></small><button type="button" data-honor-refresh><svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" aria-hidden="true"><path d="M3 10a9 9 0 0 1 16-4l2 3m0-6v6h-6M21 14a9 9 0 0 1-16 4l-2-3m0 6v-6h6"/></svg>刷新榮譽</button></div>';
 }
 function bindMenuRefresh(){
  const state=honor,card=currentCard(state);
  const button=document.querySelector('.pm-sync [data-honor-refresh]');
  if(!button||!card)return;
  button.onclick=()=>refreshHonor(state,true);
  showStatus(card,state);
 }
 const day=ms=>Math.floor((ms+10800000)/86400000);
 const gradeNames={ungraded:'未分級',e:'E 級獵人',d:'D 級獵人',c:'C 級獵人',b:'B 級獵人',a:'A 級獵人',s:'S 級獵人',national:'國家級獵人',pending:'對手資料待核對'};
 let honor=null,timer;
 function validC(c){
  return c&&Number.isSafeInteger(c.at)&&c.at>0&&
   (c.grade===null||Object.hasOwn(gradeNames,c.grade))&&
   (c.rank===null||(Number.isSafeInteger(c.rank?.n)&&c.rank.n>0&&/^(bronze|silver|gold|platinum|diamond|master|grandmaster|legend)$/.test(c.rank.b)))&&
   (c.team===null||(typeof c.team?.id==='string'&&typeof c.team.name==='string'))&&
   (c.title===null||(typeof c.title?.id==='string'&&typeof c.title.name==='string'));
 }
 function context(uid,p){
  if(!uid||typeof window.cloudSync?.readPlayerHonorC!=='function'){honor=null;clearTimeout(timer);return null}
  if(honor?.uid!==uid){
   clearTimeout(timer);
   const stored=local('honor-C1');
   honor={uid,c:validC(stored)?stored:null,next:0,busy:false,error:false};
  }
  honor.profile=p;
  return honor;
 }
 function titleC(c,p){
  if(p.equippedTitleId==='winter26_collector'&&engagementSnapshot&&engagementSnapshotUid===currentAuthUid())return equipped(p,currentAuthUid());
  const t=c.title;
  if(!t||p.titleDisplayEnabled===false||p.equippedTitleId!==t.id)return '我的稱號';
  if(engagementSnapshot&&engagementSnapshotUid===currentAuthUid()&&!earnedTitleIds().has(t.id))return '我的稱號';
  const name=titleDisplayName(t.name);
  return art(titleArtworkPath(name,titleTierClass(t)),name);
 }
 function rankC(r){
  return '<span>'+(r?art('assets/rank-badges/rank-'+r.b+'.webp',''):'◇')+'</span><span>'+(r?'NO.'+esc(String(r.n)):'未上榜')+'</span>';
 }
 function gradeC(g){
  return g?art('assets/hunter-ranks/license-v911/'+g+'.png',gradeNames[g]):'獵人執照';
 }
 function teamC(){
  const uid=currentAuthUid();
  const cached=honor&&honor.uid===uid?honor.c:null;
  const mine=uid&&teamOwner===uid;
  const t=mine&&liveMembership!==undefined?liveMembership:cached?cached.team:mine?team:undefined;
  const sameTeam=mine&&team&&t&&(t.id?team.id===t.id:team.id===t.id&&team.name===t.name);
  const emblem=sameTeam?team.emblem||'':'';
  return '<span>'+emblem+'</span><span>'+esc(t?.name??(t===null?'未加入':'戰隊'))+'</span>';
 }
 function rememberHonor(state){
  // Keep this account's last confirmed membership on reopen without redating the other honors.
  const latest=teamOwner===state.uid?liveMembership:undefined;
  const usable=latest===null||typeof latest?.id==='string';
  local('honor-C1',usable?{...state.c,team:latest}:state.c);
 }
 function repaintTeam(){
  const el=document.querySelector('[data-card-team]');
  if(el&&el===mountedTeam&&window.BXHTeamAdminPreview?.visible?.()){
   el.innerHTML=teamC();
   window.BXHStartup?.visual?.();
  }
 }
 function showStatus(card,state){
  const bar=card&&currentCard(state)===card?document.querySelector('.pm-sync'):null;
  const button=bar?.querySelector('[data-honor-refresh]');
  if(!button)return;
  button.disabled=state.busy;
  const status=bar.querySelector('[data-honor-status]');
  status.textContent=state.busy?'更新中…':state.error?'更新失敗，可重試':state.c?'更新於 '+new Date(state.c.at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false,month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
 }
 function currentCard(state){
  if(!state||honor!==state||currentAuthUid()!==state.uid)return null;
  const card=document.querySelector('.hunter-card');
  return card?.dataset.honorUid===state.uid?card:null;
 }
 function scheduleHonor(state){
  clearTimeout(timer);
  const next=(day(Date.now())+1)*86400000-10800000;
  timer=setTimeout(checkHonor,Math.max(50,(state.error&&(!state.c||day(state.c.at)!==day(Date.now()))?Math.min(next,state.next):next)-Date.now()+20));
 }
 function checkHonor(){
  const state=honor;
  if(!state||!currentCard(state)||document.hidden||state.busy)return;
  if((!state.c||day(state.c.at)!==day(Date.now()))&&Date.now()>=state.next)void refreshHonor(state,false);
  else scheduleHonor(state);
 }
 document.addEventListener('visibilitychange',checkHonor);
 async function refreshHonor(state,force){
  const card=currentCard(state);
  if(!card||state.busy)return;
  state.busy=true;state.error=false;showStatus(card,state);
  try{
   const c=await window.cloudSync.readPlayerHonorC(force);
   if(!validC(c))throw Error('invalid-honor');
   if(honor!==state||currentAuthUid()!==state.uid)return;
   state.c=c;state.next=Date.now()+60000;
   rememberHonor(state);
   const active=currentCard(state);
   if(active){
    active.querySelector('[data-card-title]').innerHTML=titleC(c,state.profile);
    active.querySelector('[data-card-route="ladder"]').innerHTML=rankC(c.rank);
    active.querySelector('[data-card-grade]').innerHTML=gradeC(c.grade);
    const cell=active.querySelector('[data-card-team]');
    if(cell)cell.innerHTML=teamC();
    hydrateArt(active);
   }
  }catch{state.error=true;state.next=Date.now()+60000}
  finally{
   state.busy=false;
   if(honor===state&&currentAuthUid()===state.uid){
    showStatus(currentCard(state),state);
    scheduleHonor(state);
   }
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
 let revision=0,requestNumber=0,mountedTeam,restoring;
 const current=(uid,ticket)=>ticket===revision&&uid===currentAuthUid()&&teamOwner===uid;
 const teamKey=uid=>'team-preview:'+uid;
 const versionOf=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)?v:null;
 async function checksum(src){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(src));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
 }
 function paintTeam(next){
  const previous=team;
  team=next;
  if(previous!==undefined&&previous?.name===next?.name&&previous?.emblem===next?.emblem)return;
  repaintTeam();
 }
 async function saveTeam(uid,next,ticket){
  // One atomic record per account. A leave, transfer or preset replaces both slots.
  const {id,name,preset,src,version}=next||{};
  const entry=next?{id,name,preset,src,version,hash:src?await checksum(src):null}:{empty:true};
  if(!current(uid,ticket))return;
  await record(teamKey(uid),entry);
  if(current(uid,ticket))local('team-preview',null);
 }
 async function displayTeam(t,cached){
  let src=t.src||null;
  if(src){
   if(typeof src!=='string'||src.length>174787||!(webp.test(src)||(cached&&png.test(src))))throw Error('invalid-emblem');
   const img=new Image();img.src=src;await img.decode();
   if(!cached&&Math.max(img.width,img.height)>96){
    const canvas=document.createElement('canvas'),scale=96/Math.max(img.width,img.height);
    canvas.width=Math.max(1,Math.round(img.width*scale));
    canvas.height=Math.max(1,Math.round(img.height*scale));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    const thumb=canvas.toDataURL('image/webp',.9);
    if((webp.test(thumb)||png.test(thumb))&&thumb.length<src.length){img.src=thumb;await img.decode();src=thumb}
   }
  }
  const emblem=src?'<img alt="" src="'+esc(src)+'">':window.BXHTeamEmblemPresets?.render(t.preset)||'';
  return {id:t.id,name:t.name,preset:t.preset,version:versionOf(t.version),src,emblem};
 }
 async function readTeam(uid,ticket){
  const finish=window.BXHStartup?.track?.("emblem");
  const saved=await record(teamKey(uid)).catch(()=>null);
  if(!current(uid,ticket))return;
  const legacy=!saved&&local('team-preview');
  const active=saved?.[saved.active]||(legacy?.expires>Date.now()?legacy:null);
  if(!active)return;
  if(active.empty===true){paintTeam(null);return}
  const backup=saved?.[saved.active==='A'?'B':'A'];
  for(const entry of [active,backup]){
   if(!entry||entry.id!==active.id||typeof entry.name!=='string')continue;
   try{
    if(saved&&entry.hash&&(!entry.src||await checksum(entry.src)!==entry.hash))continue;
    const next=await displayTeam(entry,true);
    if(!current(uid,ticket))return;
    if(next.src)finish?.(legacy?'legacy':entry===active?'active':'backup',imageBytes(next.src));
    paintTeam(next);
    if(legacy)await saveTeam(uid,next,ticket).catch(()=>{});
    return;
   }catch{ /* Try the other verified revision of the same team. */ }
  }
 }
 function restoreTeam(uid){
  if(teamOwner===uid)return restoring;
  mountedTeam=null;teamOwner=uid;team=undefined;liveMembership=undefined;revision++;
  restoring=uid?readTeam(uid,revision):null;
  return restoring;
 }
 function prewarm(uid){
  if(!uid||uid!==currentAuthUid())return;
  const c=local('honor-C1');
  if(validC(c)){
   const t=c.title;
   return Promise.allSettled([
    t&&warmArt(titleArtworkPath(titleDisplayName(t.name),titleTierClass(t))),
    c.grade&&warmArt('assets/hunter-ranks/license-v911/'+c.grade+'.png'),
    c.rank&&warmArt('assets/rank-badges/rank-'+c.rank.b+'.webp'),
    restoreTeam(uid)
   ]);
  }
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
  return '<button class="hc-side" data-action="player-switch-tab" data-card-route="team-preview" data-card-team>'+teamC()+'</button>';
 }
 async function updateTeam(uid,t,readEmblem){
  if(!uid||uid!==currentAuthUid()||t===undefined)return;
  if(t!==null&&typeof t?.name!=='string')return;
  const request=++requestNumber;
  const restore=restoreTeam(uid);
  const changed=liveMembership===undefined||liveMembership?.id!==t?.id||liveMembership?.name!==t?.name;
  liveMembership=t&&{id:t.id,name:t.name};
  if(changed){
   if(honor?.uid===uid&&honor.c)rememberHonor(honor);
   repaintTeam();
  }
  const version=versionOf(t?.emblemVersion);
  const custom=t?.id&&t.preset===null&&!t.emblemSource&&typeof readEmblem==='function';
  // A fast membership response can race the IndexedDB read.
  if(custom&&team===undefined&&restore)await restore;
  if(request!==requestNumber||uid!==currentAuthUid()||uid!==teamOwner)return;
  const ticket=++revision;
  if(!t){
   if(team===null)return;
   local('team-preview',null);
   paintTeam(null);
   return saveTeam(uid,null,ticket).catch(()=>{});
  }
  const id=t.id,name=t.name,preset=t.preset;
  const same=team&&team.id===id;
  if(!same&&team){
   paintTeam(undefined);
   local('team-preview',null);
   void saveTeam(uid,null,ticket).catch(()=>{});
  }
  const finish=window.BXHStartup?.track?.("emblem");
  let src=t.emblemSource,actual=version,next;
  // Older services have no validator. Bound retries while that version is in use.
  const unchanged=version?team?.version===version:team?.legacyUntil>Date.now();
  if(custom&&same&&team.src&&unchanged){
   if(team.name===name)return;
   next={...team,name};
  }else{
   try{
    if(custom){
     finish?.("attempt");
     const reply=await readEmblem(id);
     if(!current(uid,ticket))return;
     if(reply?.image?.contentType!=='image/webp')throw Error('missing-emblem');
     actual=versionOf(reply.emblemVersion);
     src='data:image/webp;base64,'+reply.image.base64;
     finish?.('response',imageBytes(src));
    }
    next=await displayTeam({id,name,preset,src,version:actual},false);
    if(custom)finish?.('fetch');
    if(custom&&!version)next.legacyUntil=Date.now()+300000;
   }catch{
    if(!current(uid,ticket))return;
    if(custom)finish?.("error");
    if(same&&team.src){paintTeam({...team,name});return}
    next=await displayTeam({id,name,preset},false);
   }
  }
  if(!current(uid,ticket))return;
  if(same&&team.name===name&&team.src===next.src&&team.version===next.version&&team.emblem===next.emblem){
   team.legacyUntil=next.legacyUntil;
   return;
  }
  paintTeam(next);
  await saveTeam(uid,next,ticket).catch(()=>{});
 }
 let rankedSource,rankedUid,rank;
 function html(p,account){
  const uid=currentAuthUid();
  const state=context(uid,p),c=state?.c;
  if(!c&&(rankedSource!==ladderPublicData.players||uid!==rankedUid)){
   rankedSource=ladderPublicData.players;rankedUid=uid;
   rank=rankedSource?.length?rankLadderRows(rankedSource.filter(r=>r.seasonPoints>0)).find(r=>r.uid===uid):null;
   if(ladderPublicLoaded)local('rank',rank?{n:rank.__rank,b:ladderDisplayTier(rank)==='BXH 傳說'?'legend':['unranked','bronze','silver','gold','platinum','diamond','master','grandmaster'][LADDER_TIER_INDEX[ladderTierFromPoints(rank.seasonPoints)]]}:null);
  }
  const r=local('rank'),g=local('grade');
  const title=c?titleC(c,p):equipped(p,uid);
  const frame=local('frame'),ring=window.BXHWinter?.ring(frame)||'';
  const avatar=p.avatarUrl?'<img alt="" src="'+esc(p.avatarUrl)+'">':ROLE_ICON_PLAYER;
  return `<div class="hunter-card" data-honor-uid="${esc(uid||'')}">
   <button data-action="hc-avatar" aria-label="頭像與頭像框"><span class="hc-face ${ring?'w26-active':frame==='ice'?'ice':frame==='none'?'plain':''}">${avatar}${ring}</span></button>
   <button data-action="player-switch-tab" data-card-route="profile" data-card-title aria-label="我的稱號">${title}</button>
   <button class="hc-side" data-action="player-switch-tab" data-card-route="ladder" aria-label="天梯排行">${c?rankC(c.rank):`<span>${r?art('assets/rank-badges/rank-'+r.b+'.webp',''):'◇'}</span><span>${r?'NO.'+esc(String(r.n)):'排行'}</span>`}</button>
   ${account}
   <button data-action="player-switch-tab" data-card-route="stats" data-card-grade aria-label="獵人執照">${c?gradeC(c.grade):g?art('assets/hunter-ranks/license-v911/'+g.tier+'.png',g.label):'獵人執照'}</button>
   ${teamHtml()}
  </div>`;
 }
 function avatar(){
  const d=document.createElement('dialog');
  d.className='hc-dialog';
  d.innerHTML='<h3>頭像與頭像框</h3><button data-action="player-select-avatar">更換頭像</button><p>頭像框 · 僅套用於此裝置</p><button data-winter>我的聖誕頭像框</button><button data-frame="gold">曜金框'+(window.BXHWorks?' · '+window.BXHWorks.frame('gold'):'')+'</button><button data-frame="ice">冰藍框'+(window.BXHWorks?' · '+window.BXHWorks.frame('ice'):'')+'</button><button data-frame="none">無框</button><button data-close>關閉</button>';
  const owner=currentAuthUid();
  d.onclick=e=>{
   if(e.target.tagName!=='BUTTON')return;
   if(e.target.hasAttribute('data-winter')&&owner===currentAuthUid()){d.close();window.BXHWinter?.open();return}
   const f=e.target.dataset.frame;
   if(f&&owner===currentAuthUid()){local('frame',f);renderPreservingScroll()}
   d.close();
  };
  d.onclose=()=>d.remove();document.body.append(d);d.showModal();
 }
 return {hydrate,html,menuRefresh,bindMenuRefresh,updateTeam,avatar,local,prewarm,teamReady:()=>team!==undefined};
})();
