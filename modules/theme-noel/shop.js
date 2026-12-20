window.Wishes=(()=>{
'use strict';
const price=10;
const begin=Date.parse('2026-12-20T00:00:00+08:00'),end=Date.parse('2027-01-01T00:00:00+08:00'),stop=Date.parse('2027-01-16T00:00:00+08:00');
const trial=()=>Date.now()>=begin&&Date.now()<end;
let current=null,dialog;
function key(uid){return 'bxh.noel26.mode.'+uid}
function session(uid){
 if(current?.uid!==uid||current?.epoch!==engagementSessionEpoch){
  dialog?.close();current={uid,epoch:engagementSessionEpoch};
 }
 return current;
}
function mode(uid){try{return localStorage.getItem(key(uid))}catch{return null}}
function set(uid,value){
 if(!uid)return;
 const owner=session(uid);
 // Override stale storage only for this login. Ownership still comes from winter26Status.
 owner.temporary=value;
 let reason='無法儲存偏好';
 try{
  const k=key(uid);
  localStorage.setItem(k,value);
  if(localStorage.getItem(k)===value){
   delete owner.temporary;
   return;
  }
 }catch(error){
  if(error?.name==='QuotaExceededError')reason='網站儲存空間不足';
  if(error?.name==='SecurityError')reason='瀏覽器限制網站儲存';
 }
 showToast(reason+'。本次已套用，重新開啟後可能需再選一次。',true);
}
function resolve(original,uid,preference,entranceUid){
 const ownerState=session(uid);
 const pick=uid?(ownerState.temporary??mode(uid)):entranceUid?mode(entranceUid):null;
 if(pick==='own'&&uid){
  if(!current.checked&&window.BXHWinterPoints){
   const owner=current;
   owner.checked=true;
   Promise.resolve().then(()=>BXHWinterPoints(uid,owner.epoch)).then(x=>{
    if(current!==owner||owner.changed)return;
    owner.owned=x.skinOwned===true;syncInterfaceThemeVisibility();
   }).catch(()=>{if(current===owner)owner.failed=true});
  }
  return current.owned?'noel':original;
 }
 return trial()&&(pick==='auto'||(!pick&&original==='gold'&&preference==='gold'))?'noel':original;
}
function entry(){
 if(Date.now()>=stop)return '';
 return '<button type="button" class="nw-shop" data-nw><b>聖夜星願'+(window.BXHWorks?' · '+window.BXHWorks.skin("noel"):'')+'</b><small>聖誕限定 ・ '+price+' 活躍點數 ・ 永久</small></button>';
}
async function open(){
 const uid=currentAuthUid(),epoch=engagementSessionEpoch;
 if(!uid||dialog)return;
 session(uid);
 const d=document.createElement('dialog');dialog=d;d.className='nw-dialog';
 document.body.append(d);
 d.onclose=()=>{if(dialog===d)dialog=null;d.remove()};
 const valid=()=>d.open&&uid===currentAuthUid()&&epoch===engagementSessionEpoch;
 let data,busy=false;
 function paint(message=''){
  const owned=data?.skinOwned===true,can=Date.now()<stop&&data?.open===true&&data.skinPrice===price&&!owned;
  d.innerHTML='<div class="nw-head"><button data-exit aria-label="關閉">×</button><b>聖夜星願'+(window.BXHWorks?' · '+window.BXHWorks.skin("noel"):'')+'</b><small>Christmas Wishes</small></div>'+
  '<p>12/20 至 12/31 預設體驗<br>永久收藏可兌換至 2027/01/15（台灣時間）</p>'+
  '<p role="status">'+(message||(owned?'已永久持有':can?'餘額 '+data.balance+' 點 ・ 每人限兌換一次':'目前未開放兌換'))+'</p>'+
  (busy?'':(owned?'<button data-pick="own">套用聖夜星願</button>':can?'<button data-buy '+(data.balance<price?'disabled':'')+'>'+(data.balance<price?'點數不足':''+price+' 活躍點數兌換')+'</button>':!data?'<button data-refresh>重新讀取</button>':'')+
  '<button data-pick="auto">跟隨節慶排程</button><button data-pick="off">恢復原主題</button>');
 }
 async function load(buy=false){
  if(busy||!valid())return;
  busy=true;paint(buy?'正在確認兌換…':'正在讀取收藏…');
  try{
   const fresh=await BXHWinterPoints(uid,epoch,buy?'noel':undefined);
   if(!valid())return;
   if(!Number.isSafeInteger(fresh.balance)||fresh.balance<0||fresh.skinPrice!==price||fresh.uid!==uid||typeof fresh.skinOwned!=='boolean'||(buy&&!fresh.skinOwned))throw Error();
   data=fresh;
   if(current?.uid===uid&&current.epoch===epoch){
    current.changed=true;current.owned=fresh.skinOwned;current.checked=true;
    syncInterfaceThemeVisibility();
   }
   busy=false;paint(buy?'已永久收藏聖夜星願':'');
  }catch{
   if(valid()){busy=false;data=null;paint(buy?'兌換結果待確認，請重新讀取。':'暫時無法讀取收藏。')}
  }
 }
 d.onclick=e=>{
  if(!valid())return;
  const t=e.target.dataset;
  if('exit' in t){d.close();return}
  if(busy)return;
  if('refresh' in t)return load();
  if('buy' in t&&data?.open&&data.balance>=price){
   d.innerHTML='<h3>確認兌換聖夜星願？</h3><p>扣除 '+price+' 活躍點數後剩 '+(data.balance-price)+' 點。</p><button data-pay>確認兌換</button><button data-cancel>取消</button>';return;
  }
  if('cancel' in t)return paint();
  if('pay' in t&&data?.open)return Date.now()<stop?load(true):paint('兌換已截止');
  if(t.pick&&['auto','off','own'].includes(t.pick)&&(t.pick!=='own'||data?.skinOwned)){
   set(uid,t.pick);d.close();syncInterfaceThemeVisibility();render();
  }
 };
 d.showModal();await load();
}
document.addEventListener('click',e=>{if(e.target.closest?.('[data-nw]'))open()});
function update(){
 if(typeof syncInterfaceThemeVisibility==='function')syncInterfaceThemeVisibility();
 if(Date.now()>=stop)document.querySelectorAll('[data-nw]').forEach(el=>{
  if(!el.closest('.account-theme-panel'))el.remove();
 });
}
function schedule(){
 const next=[begin,end,stop].find(n=>n>Date.now());
 if(next)setTimeout(()=>{update();schedule()},Math.min(2147483647,next-Date.now()+50));
}
schedule();document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});
return {price,entry,resolve,standard:uid=>set(uid,'off')};
})();
