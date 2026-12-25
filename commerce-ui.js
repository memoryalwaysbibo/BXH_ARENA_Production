/* Manual-bank commerce. Server owns price, eligibility, receipts and delivery. */
(function(){
'use strict';
let state=null;
const paymentLabels={pending:'待付款',reported:'待對帳',paid:'已確認收款',cancelled:'已取消',refund_pending:'退款處理中',refunded:'已退款'};
const deliveryLabels={not_started:'尚未交付',pending:'交付處理中',failed:'交付待處理',delivered:'已交付',revoked:'已收回',cancelled:'已取消交付'};
const kinds={room_quota:'開房次數',vip:'VIP 功能',skin:'Skin 外觀',item:'道具',ticket:'賽事啟動券',room_expansion:'賽事擴充券'};
const storefrontKinds=new Set(['skin','item','ticket','room_expansion']);
const canSeeTickets=()=>isPartnerOrganizerMode();
const canManagePtn=()=>canSeeTickets()||isSuperAdmin();
const storefrontKindVisible=kind=>storefrontKinds.has(kind)&&(!['ticket','room_expansion'].includes(kind)||canSeeTickets());
const ticketPrices=[300,600,1000,1500,2000];
const ticketPreviews=[32,64,96,128,160].map((capacity,index)=>({
 id:`tournament_activation_${capacity}`,name:`賽事啟動券｜${capacity} 人`,capacity,
 priceTwd:ticketPrices[index],
 imageUrl:`assets/commerce/tickets/tournament-activation-${capacity}-${['green','blue','purple','orange','red'][index]}.png`,
 previewOnly:true,delivery:{kind:'ticket'}
}));
const ticketPreviewIds=new Set(ticketPreviews.map(p=>p.id));
function visibleProducts(c){
 const catalog=c.products||[];
 const otherProducts=catalog.filter(p=>p?.delivery?.kind!=='ticket'&&storefrontKindVisible(p?.delivery?.kind)&&!ticketPreviewIds.has(p.id)).filter(p=>p.delivery.kind!=='room_expansion'||(p.id==='tournament_expansion_1'&&p.audience==='partner_organizer'&&p.status==='published'&&p.delivery.quantity===1&&p.delivery.durationDays===0&&p.delivery.assetId===p.id&&Number.isSafeInteger(p.priceTwd)&&p.priceTwd>0&&Number.isSafeInteger(p.version)&&p.version>0)).map(p=>p.delivery.kind==='room_expansion'?{...p,imageUrl:'assets/commerce/tickets/tournament-expansion-1.png'}:p);
 if(!canSeeTickets())return otherProducts;
 const ticketCards=ticketPreviews.map(preview=>{
  const offer=c.storeOpen===true&&catalog.find(p=>p?.delivery?.kind==='ticket'
   &&typeof p.id==='string'&&p.id&&p.status==='published'&&p.audience==='partner_organizer'
   &&p.delivery.assetId===String(preview.capacity)&&p.delivery.quantity===1&&p.delivery.durationDays===0
   &&p.priceTwd===preview.priceTwd
   &&Number.isSafeInteger(p.priceTwd)&&p.priceTwd>0&&Number.isSafeInteger(p.version)&&p.version>0);
  return offer?{...offer,id:preview.id,orderProductId:offer.id,imageUrl:preview.imageUrl,previewOnly:false}:preview;
 });
 return [...ticketCards,...otherProducts];
}
function purchasable(p){return p?.purchasable===true&&!p.previewOnly;}
const expansionCapacityLimit=room=>Number.isSafeInteger(room?.expansionMaxCapacity)?Math.min(192,room.expansionMaxCapacity):0;
const expansionAvailable=room=>canSeeTickets()&&room?.expansionEnabled===true&&room.phase==='waiting'&&room.canAssignDelegate===true&&Number.isSafeInteger(room.capacity)&&room.capacity>0&&expansionCapacityLimit(room)>room.capacity;
const expansionUseLimit=(c,room)=>Math.max(0,Math.min(Number.isSafeInteger(c.expansionBalance)?c.expansionBalance:0,expansionCapacityLimit(room)-room.capacity));
function expansionBalancePanel(c){return `<p class="hint">我的擴充券：${Number.isSafeInteger(c.expansionBalance)?c.expansionBalance+' 張':'尚未確認'}｜無使用期限</p><button type="button" class="btn btn-ghost btn-sm" data-action="commerce-expansion-refresh" ${c.loading||c.busy?'disabled':''}>更新擴充券庫存</button>`;}
function audienceLabel(audience){
 return ({signed_organizer:'有效簽約活動主辦',partner_organizer:'有效合作主辦'})[audience]||'符合資格的會員';
}
const cartKey=()=> 'bxh.commerce.cart.v1:'+currentAuthUid();
function readCart(){
 try{
  const rows=JSON.parse(sessionStorage.getItem(cartKey())||'[]');
  return Array.isArray(rows)?rows.filter(row=>row&&typeof row.id==='string'&&typeof row.name==='string'&&
   Number.isSafeInteger(row.price)&&row.price>0&&Number.isSafeInteger(row.limit)&&row.limit>=1&&
   Number.isSafeInteger(row.quantity)&&row.quantity>=1&&row.quantity<=row.limit).slice(0,20):[];
 }catch{return [];}
}
function saveCart(c,rows){
 try{sessionStorage.setItem(cartKey(),JSON.stringify(rows));c.cart=rows;return true;}
 catch{c.error='購物車尚未儲存，請重試。';return false;}
}
const storageKey=()=> 'bxh.commerce.pending.v1:'+currentAuthUid();
function context(){
 const session=currentAuthUid()+':'+engagementSessionEpoch;
 if(!state||state.session!==session){
  state?.refereeSession?.unsubscribe?.();state?.refereeHostListener?.unsubscribe?.();
  let pending=null;try{pending=JSON.parse(sessionStorage.getItem(storageKey())||'null');if(pending?.uid!==currentAuthUid())pending=null;}catch{}
  state={session,cart:readCart(),cartOpen:false,cartEnabled:false,products:null,productsCursor:null,tickets:null,ticketsOpen:false,ticketRoomOpen:false,ticketRoom:null,ticketDraft:null,peopleSection:'confirmed',ptnRoomCards:{},ptnRoomCardScheduled:false,ptnRoomCardLoading:false,ptnRoomLimit:5,orders:null,ordersCursor:null,config:null,capabilities:{},loading:false,busy:false,error:'',success:'',category:'',productId:'',order:null,adminZone:'orders',status:'reported',draft:null,configDraft:null,pending,formDrafts:{},generation:0,storeOpen:null};
 }
 if(state.refereeHostListener&&(state.refereeSession||state.view!=='ticket-manage'||typeof activeTab!=='undefined'&&activeTab!=='referee')){state.refereeHostListener.unsubscribe?.();state.refereeHostListener=null;}
 return state;
}
function errorMessage(e){
 const m=String(e?.message||e||'');
 const labels={'cart-checkout-unconfirmed':'尚未確認訂單，請按「確認原操作結果」查詢。','invalid-cart-ticket-count':'單筆啟動券總張數過多，請減少張數。','invalid-cart':'購物車內容已變更，請重新核對。','commerce-read-timeout':'商品或票券讀取逾時，請按重新整理重試。','commerce-read-response-invalid':'商品或票券資料格式尚未確認，請按重新整理重試。','expansion-unavailable':'擴充券功能尚未開放。','expansion-room-unavailable':'此房間目前不能擴充。','insufficient-expansion-tickets':'擴充券庫存不足，請更新庫存。','invalid-expansion-capacity':'超出可擴充人數，請重新確認容量。','ticket-capacity-invalid':'房間容量資料不一致，請聯絡 BXH。','service-unavailable':'商城服務準備中，請稍後再試。','store-closed':'商城尚未開放購買。','delivery-not-ready':'此類商品的交付功能尚未完成驗證，暫時不能上架或購買。','product-unavailable':'商品目前無法購買，請重新整理商城。','product-changed':'商品內容已更新，請重新整理後確認。','version-conflict':'資料已被更新，請重新整理後再編輯。','contract-required':'此商品限已簽約且授權有效的活動主辦購買。','contract-expired':'主辦合約尚未生效或已到期。','partner-organizer-required':'此商品限授權有效的合作主辦購買。','ticket-holding-limit':'已達同時持有 2 張的上限，待付款訂單也計入預留名額。','ticket-monthly-limit':'本月已達五款合計 4 張的限購上限。','ticket-quota-needs-review':'票券資料需要核對，請聯絡 BXH。','ticket-lifecycle-disabled':'目前沒有開放這間票券房的試點操作。','ticket-unavailable':'這張券目前無法用來建房，請重新整理票券。','ticket-expired':'啟動券已到期，或會在預定開賽前到期。','ticket-binding-invalid':'票券與房間資料不一致，請重新整理。','forfeit-room-not-live':'只有進行中的賽事可以登記棄權。','forfeit-match-stale':'對戰資料已更新，請重新整理後再操作。','forfeit-round-waiting':'這場對戰目前尚未開放。','ticket-ptn-slot-occupied':'PTN 試點房間數已達上限，請聯絡 BXH。','room-code-conflict':'試點房號已使用，請重新整理。','tournament-started':'正式開賽後不能透過此設定調整裁判台。','bracket-version-conflict':'抽籤資料已變更，請重新整理後再操作。','bracket-roster-changed':'可出賽名單已變更，請重新整理後再操作。','registration-roster-stale':'報名名單已更新，請重新整理後再操作。','registration-queue-pending':'報名資料正在更新，請稍後再試。','registration-queue-disabled':'這間賽事尚未開放 V2 操作。','early-start-confirmation-required':'尚未到預定開賽時間。','not-found':'目前找不到這間票券房。','unpaid-order-exists':'此商品已有未完成訂單，請到我的訂單查看。','already-owned':'你已持有此 Skin，無須重複購買。','bank-receipt-used':'這筆銀行交易已核銷，請確認是否重複使用。','amount-mismatch':'金額不符，請先釐清差額再確認。','payment-window-closed':'已超過付款期限或訂單狀態已變更，請聯絡 BXH。','invalid-remittance':'請填寫匯款末五碼與正確的轉帳時間。','refund-needs-review':'商品已有使用或後續異動，需要人工評估，暫不能自動收回。','transition-forbidden':'訂單狀態已變更，請重新讀取確認。','operation-conflict':'操作識別碼與原請求不一致，請保留訂單編號聯絡 BXH。','storage-unavailable':'瀏覽器無法保存待確認操作，請允許工作階段儲存後再試。','super-admin-required':'只有最高管理員可以執行此操作。','account-inactive':'帳號目前不可購買。','invalid-bank':'請確認三碼銀行代碼及收款帳號。','invalid-number':'請檢查金額、數量或期限。','invalid-text':'請完整填寫欄位。','invalid-image':'商品圖片請使用 HTTPS 網址。','invalid-vip-duration':'VIP 須設定有效天數，數量為 1。','invalid-quota-duration':'場次額度的期限沿用合約，商品天數請填 0。','cancel-unavailable':'這筆訂單已無法自行取消。','order-unavailable':'找不到可查看的訂單。','invalid-operation':'操作資料不符合規則，請核對欄位與時間後再試。','invalid-action':'無法執行這項操作。'};
 for(const [k,v]of Object.entries(labels))if(m.includes(k))return v;
 return '連線尚未確認，請重試；系統會沿用原操作避免重複下單。';
}
function ticketRoomReadError(e){
 const message=String(e?.message||e||'');
 if(message.includes('app-check-unavailable')||message.includes('網站驗證未完成'))return '網站驗證未完成，請重新載入頁面後重試。';
 if(message.includes('permission-denied')||message.includes('unauthenticated')||message.includes('auth-required'))return '管理權限驗證失敗，請確認目前登入的帳號與此房主辦或代理人相同。';
 if(message.includes('deadline-exceeded')||message.includes('initialization-timeout'))return '賽事資料讀取逾時，請重新整理賽事。';
 if(message.includes('unavailable')||message.includes('network-request-failed'))return '目前無法連接賽事服務，請確認網路後重新整理賽事。';
 if(e?.code==='functions/internal'||message.includes('functions/internal'))return '賽事服務處理失敗（internal），請聯絡 BXH 查詢服務紀錄。';
 const known=errorMessage(e);
 return known.includes('重複下單')?'賽事資料讀取失敗，請聯絡 BXH 查詢服務紀錄。':known;
}
function ticketRoomMutationError(e){
 const message=String(e?.message||e||'');
 if(message.includes('app-check-unavailable')||message.includes('網站驗證未完成'))return '網站驗證未完成，請重新載入頁面後再操作。';
 if(message.includes('permission-denied')||message.includes('unauthenticated')||message.includes('auth-required'))return '賽事管理權限驗證失敗。請重新整理房間，並確認目前登入的是這間房的主辦、代理人或最高管理員。';
 if(/registration-roster-stale|registration-state-conflict/.test(message))return '正取名單已變更，請同步後重新搜尋。';
 if(/registration-queue-pending/.test(message))return '還有報名正在處理，請稍後同步名單。';
 if(/expansion-reservation-mismatch|expansion-inventory-unavailable|legacy-expansion-review-required/.test(message))return '擴充券狀態需要核對，這次未新增選手。';
 if(/expansion-confirmation-stale/.test(message))return '扣券張數或名單已變更，請重新整理再確認開賽。';
 if(/already-registered/.test(message))return '這個帳號已報名，請同步最新正取名單。';
 if(/member-refine-search/.test(message))return '同名玩家過多，請改用完整玩家 ID。';
 if(/member-changed/.test(message))return '玩家帳號資料已變更，請重新搜尋。';
 if(/expansion-capacity-limit/.test(message))return '已達擴充上限，無法再新增。';
 if(/ptn-room-emergency-stopped|ptn-stop-state-invalid/.test(message))return '房間已暫停人員異動。';
 if(/same-name-review-required/.test(message))return '名單有同名選手，請重新整理並確認是否為不同選手。';
 if(/capacity-full/.test(message))return '正取名額不足，請調整新增人數。';
 if(/roster-locked/.test(message))return '已抽籤或開賽，現場名單不能再修改。';
 if(/guest-not-found|guest-roster-mismatch/.test(message))return '現場名單已變更，請重新整理確認。';
 if(/correction-unavailable|court-already-started|downstream-started/.test(message))return '上一場已無法安全修正：目前或下游賽事已有實際紀錄，請重新整理核對。';
 if(/source-no-longer-swappable|target-no-longer-swappable|station-mismatch/.test(message))return '場次已變更，請重新整理再選擇換場。';
 if(/no-pass-alternative/.test(message))return '本輪無可延後場次，請使用暫停比賽。';
 if(/score-match-stale/.test(message))return '對戰狀態已變更，請重新整理後確認比分或接管狀態。';
 if(/seat-stale|seat-occupied|request-unavailable|request-stale|already-seated/.test(message))return '裁判席位或交接狀態已變更，請重新整理後操作。';
 if(/ticket-invite-unavailable|release-not-ready/.test(message))return '目前合作賽事裁判邀請尚未開放。';
 if(/court-room-not-live|already-completed/.test(message))return '賽事已停止裁判台調整，請重新整理房間。';
 if(/court-plan-stale|court-exit-stale|current-match-changed|dispatch-stale|not-detached|target-retiring|offline-sync-pending/.test(message))return '裁判台或對戰狀態已變更，請重新整理再操作。';
 const known=errorMessage(e);
 if(!known.includes('重複下單'))return known;
 if(message.includes('unavailable')||message.includes('deadline-exceeded')||message.includes('network-request-failed'))return '賽事操作尚未確認，請先重新整理房間，再確認原操作結果。';
 return known;
}
const permanentErrors=/expansion-confirmation-stale|registration-state-conflict|already-registered|member-changed|operation-conflict|expansion-capacity-limit|expansion-reservation-mismatch|ptn-room-emergency-stopped|ptn-stop-state-invalid|legacy-expansion-review-required|expansion-inventory-unavailable|same-name-review-required|capacity-full|roster-locked|guest-not-found|guest-roster-mismatch|expansion-unavailable|expansion-room-unavailable|insufficient-expansion-tickets|ticket-capacity-invalid|correction-unavailable|court-already-started|downstream-started|source-no-longer-swappable|target-no-longer-swappable|station-mismatch|no-pass-alternative|score-(room-not-live|match-stale|round-waiting|result-not-ready)|court-room-not-live|court-plan-stale|court-exit-stale|current-match-changed|dispatch-stale|not-detached|target-retiring|offline-sync-pending|already-completed|forfeit-(room-not-live|match-stale|round-waiting)|registration-(queue-pending|queue-disabled|roster-stale)|early-start-confirmation-required|bracket-started|tournament-started|ticket-lifecycle-disabled|ticket-unavailable|ticket-expired|ticket-binding-invalid|room-code-conflict|ticket-ptn-slot-occupied|bracket-version-conflict|bracket-roster-changed|permission-denied|not-found|partner-organizer-required|ticket-holding-limit|ticket-monthly-limit|product-unavailable|store-closed|delivery-not-ready|product-changed|version-conflict|contract-required|contract-expired|unpaid-order-exists|already-owned|bank-receipt-used|amount-mismatch|payment-window-closed|invalid-|refund-needs-review|transition-forbidden|cancel-unavailable|account-inactive|super-admin-required|order-unavailable/;
const money=n=>'NT$ '+Number(n||0).toLocaleString('zh-TW');
const date=n=>n?new Date(n).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):'—';
function image(url){if(url==='assets/commerce/tickets/tournament-expansion-1.png')return url;if(/^assets\/commerce\/tickets\/tournament-activation-(32-green|64-blue|96-purple|128-orange|160-red)\.png$/.test(url))return url;try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
function notices(c){return `${c.error?`<p class="commerce-error" role="alert">${esc(c.error)}</p>`:''}${c.success?`<p class="commerce-success" role="status">${esc(c.success)}</p>`:''}${c.pending?`<div class="banner"><span>有一筆操作尚待確認。</span><button class="btn btn-primary" data-action="commerce-retry" ${c.busy?'disabled':''}>確認原操作結果</button></div>`:''}`;}
const pilotCode=()=>window.BXH_TICKET_ROOM_PILOT_CODE;
const ticketActions=new Set(['create-ticket-room','ticket-ptn-status','ticket-room-state','ticket-room-schedule','ticket-room-lobby-listing','ticket-room-stations','ticket-room-delegate','ticket-room-delegate-search','ticket-room-member-search','ticket-room-member-hold','ticket-room-member-link','ticket-room-member-drop','ticket-room-member-add','ticket-room-draw','ticket-room-start','ticket-room-remove','ticket-room-guest-add','ticket-room-guest-remove','ticket-room-forfeit','ticket-room-score','ticket-room-referee','ticket-room-expand']);
const ticketSaleMode=()=>canSeeTickets()&&window.BXH_PTN_TICKET_SALE===true;
const ticketPilot=()=>canSeeTickets()&&(ticketSaleMode()||typeof pilotCode()==='string'&&/^BXH-[A-Z0-9]{4,16}$/.test(pilotCode()));
const ticketCreationView=c=>c.view==='ticket-create'&&typeof activeTab!=='undefined'&&activeTab==='management';
const ptnCreation=c=>ticketCreationView(c)&&
 (ticketSaleMode()||window.BXH_TICKET_ROOM_PTN_PILOT===true);
const inManagement=()=>typeof activeTab!=='undefined'&&activeTab==='management';
const ticketManagementView=c=>canManagePtn()&&c.view==='ticket-manage'&&isPtnCode(c.ownedPtn?.code)
 &&(inManagement()||c.roomManageOpen&&['registrations','settings','people','live','bracket','referee','operations'].includes(activeTab));
const ticketRoomCode=c=>ticketManagementView(c)?c.ownedPtn.code:ptnCreation(c)?c.ptnStatus?.code:pilotCode();
const isPtnCode=code=>typeof code==='string'&&/^PTN-[A-Z0-9]{6}$/.test(code);
const ticketViewOpen=c=>ticketCreationView(c)||c.view==='shop'&&c.ticketsOpen;
const canOperateTicketRoom=c=>ticketManagementView(c)||(ticketPilot()&&ticketViewOpen(c));
const ticketAvailable=ticket=>ticket.status==='available'&&
 (ticket.expiresAt===null||ticket.expiresAt>Date.now());
async function call(payload){
 const service=window.engagementService;
 const handler=ticketActions.has(payload.action)?service?.ticketRoomOperation:service?.commerce;
 if(typeof handler!=='function')throw Error('service-unavailable');
 const r=await handler.call(service,payload);
 if(!r?.ok)throw Error(r?.error||'request-failed');
 return r;
}
function commerceReadError(e){
 const known=errorMessage(e);
 return known.includes('重複下單')?'商品或票券暫時無法讀取，請按重新整理重試。':known;
}
// Only these read-only endpoints get a UI watchdog. Writes and room operations
// retain their own confirmed-operation/retry behavior.
const boundedReadKinds=new Set(['catalog','my-tickets','my-expansion-balance']);
function boundedCommerceRead(kind,payload){
 if(!boundedReadKinds.has(kind))return call(payload);
 let timer;
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('commerce-read-timeout')),20000);});
 return Promise.race([call(payload),deadline]).finally(()=>{if(typeof clearTimeout==='function')clearTimeout(timer);});
}
async function load(kind,more=false,quiet=false){
 const c=context();if(c.loading||c.busy||!currentAuthUid())return;
 if(kind.startsWith('admin-')&&(!isSuperAdmin()||c.adminZone==='sales'))return;
 if(['my-tickets','my-expansion-balance'].includes(kind)&&!canSeeTickets())return;
 if(kind==='ticket-room-state'&&(!canOperateTicketRoom(c)||!ticketRoomCode(c)))return;
 if(kind==='ticket-ptn-status'&&(!ticketPilot()||!ptnCreation(c)))return;
 const generation=++c.generation;c.loading=true;c.error='';
 try{
  if(!quiet)render();
  const cursor=more?(kind.includes('products')||kind==='catalog'?c.productsCursor:c.ordersCursor):null;
  const payload=kind==='ticket-room-state'?{action:kind,code:ticketRoomCode(c)}:kind==='ticket-ptn-status'?{action:kind}:{action:kind,cursor,...(kind==='admin-orders'?{status:c.status}:{})};
  const r=await boundedCommerceRead(kind,payload);if(c!==context()||generation!==c.generation)return;
  if(kind==='catalog'&&(!Array.isArray(r.products)||r.products.some(p=>!p||typeof p!=='object'))||kind==='my-tickets'&&(!Array.isArray(r.tickets)||r.tickets.some(t=>!t||typeof t!=='object')))throw Error('commerce-read-response-invalid');
  if(kind==='ticket-room-state'){
   if(c.view==='ticket-manage'&&r.code!==c.ownedPtn?.code)throw Error('not-found');
   c.memberSearch=null;c.ticketRoom=r;c.scheduleDraft=null;c.stationDraft=null;c.delegateSearch=null;
   if(ticketManagementView(c)&&r.ok===true&&r.code===c.ownedPtn?.code)c.selectedPtnCode=r.code;
   if(c.roomEntryPending&&ticketManagementView(c)){
    c.roomEntryPending=false;
    if(inManagement())window.BXHTicketManagementNavigate?.(c.ptnArchiveEntry&&r.phase==='done'?'bracket':'registrations');
   }
  }
  if(kind==='ticket-ptn-status')c.ptnStatus=r;
  if(kind==='catalog')c.cartEnabled=r.cartEnabled===true;
  if(typeof r.storeOpen==='boolean')c.storeOpen=r.storeOpen;
  if(r.products){c.products=more?[...(c.products||[]),...r.products]:r.products;c.productsCursor=r.nextCursor;}
  if(kind==='my-tickets'&&Array.isArray(r.tickets))c.tickets=r.tickets;
  if(kind==='my-expansion-balance'){if(!Number.isSafeInteger(r.quantity)||r.quantity<0)throw Error('invalid-expansion-balance');c.expansionBalance=r.quantity;}
  if(r.orders){c.orders=more?[...(c.orders||[]),...r.orders]:r.orders;c.ordersCursor=r.nextCursor;}
  if(kind==='admin-config'){c.config=r.config;c.capabilities=r.capabilities;c.configDraft={enabled:r.config?.enabled===true,paymentHours:r.config?.paymentHours||48,bankCode:r.config?.bank?.bankCode||'',bankName:r.config?.bank?.bankName||'',branch:r.config?.bank?.branch||'',accountName:r.config?.bank?.accountName||'',accountNumber:r.config?.bank?.accountNumber||''};}
  return r;
 }catch(e){if(c===context()&&generation===c.generation)c.error=kind==='ticket-room-state'?ticketRoomReadError(e):kind==='my-expansion-balance'?'擴充券庫存尚未確認，請更新擴充券庫存後重試。':boundedReadKinds.has(kind)?commerceReadError(e):errorMessage(e);}finally{if(c===context()&&generation===c.generation){c.loading=false;render();}}
}
async function mutate(payload){
 const c=context();if(c.busy||c.loading)return;
 const retry=c.pending?.payload;
 if(retry?.action==='ticket-room-score'&&(payload!==retry||c.refereeSession||verifiedTicketRoom()?.roomId!==retry.roomId||ticketRoomCode(c)!==retry.code)){
  c.error='請返回原賽事裁判台確認這筆計分操作。';render();return;
 }
 const view=c.view,scoring=payload.action==='ticket-room-score',owner=c.ownedPtn;
 let scoreReceipt=null;
 c.busy=true;c.error='';c.success='';render();
 try{
  if(!c.pending){
   const pending={uid:currentAuthUid(),payload:{...payload,operationId:crypto.randomUUID()}};
   try{sessionStorage.setItem(storageKey(),JSON.stringify(pending));}catch{throw Error('storage-unavailable');}c.pending=pending;
  }
  const action=c.pending.payload.action;
  const r=await call(c.pending.payload);if(c!==context())return;
  if(action==='ticket-room-lobby-listing'){
   const sent=c.pending.payload;
   if(r.code!==sent.code||r.roomId!==sent.roomId||r.lobbyListed!==sent.lobbyListed)throw Error('registration-operation-unconfirmed');
   const latest=await call({action:'ticket-room-state',code:sent.code});
   if(c!==context()||view!==c.view||ticketRoomCode(c)!==sent.code)return;
   if(latest.roomId!==sent.roomId||latest.lobbyListed!==sent.lobbyListed)throw Error('registration-operation-unconfirmed');
   c.pending=null;try{sessionStorage.removeItem(storageKey());}catch{}
   c.ticketRoom=latest;delete c.ptnRoomCards[sent.code];c.success=sent.lobbyListed?'大廳已開啟顯示':'大廳已關閉顯示';return;
  }
  if(['ticket-room-member-add','ticket-room-member-hold','ticket-room-member-link','ticket-room-member-drop'].includes(action)){
   const sent=c.pending.payload;
   const hold=action==='ticket-room-member-hold',drop=action==='ticket-room-member-drop';
   if(r.code!==sent.code||r.roomId!==sent.roomId||r.status!==(hold?'onsite':drop?'removed':'confirmed')||
      (sent.seatId&&(r.seatId!==sent.seatId||r.newlyReserved!==0))||(hold&&!r.seatId)||
      (action==='ticket-room-member-add'&&r.registrationId!==sent.targetUid)||
      r.rosterRevision!==sent.rosterRevision+1||![0,1].includes(r.newlyReserved))throw Error('registration-operation-unconfirmed');
   c.memberSearch=null;c.expansionBalance=null;delete c.ptnRoomCards[sent.code];
   if(ticketRoomCode(c)===sent.code)c.peopleSection='confirmed';
  }
  if(['ticket-room-guest-add','ticket-room-guest-remove'].includes(action)){
   const sent=c.pending.payload;
   if(r.code!==sent.code||r.roomId!==sent.roomId||!Number.isSafeInteger(r.rosterRevision)||r.rosterRevision!==sent.rosterRevision+1||
    !Array.isArray(r.changed)||r.changed.length!==(action==='ticket-room-guest-add'?sent.names.length:1)||
    action==='ticket-room-guest-remove'&&r.changed[0]!==sent.guestId)throw Error('registration-operation-unconfirmed');
   if(c.guestDraft?.code===sent.code&&c.guestDraft.roomId===sent.roomId)c.guestDraft=null;
   delete c.ptnRoomCards[sent.code];
  }
  if(action==='ticket-room-start'&&Object.hasOwn(c.pending.payload,'expectedExpansionCharge')){
   const x=r.expansion,sent=c.pending.payload;
   if(!x||x.charged!==sent.expectedExpansionCharge||!Number.isSafeInteger(x.released)||x.released<0||!Number.isSafeInteger(x.capacity)||x.capacity<32||x.capacity>192)throw Error('registration-operation-unconfirmed');
  }
  if(action==='create-order'&&c.pending.payload.lines){
   if(!r.order?.id||!Array.isArray(r.order.lines))throw Error('cart-checkout-unconfirmed');
   saveCart(c,[]);c.cartOpen=false;
  }
  c.pending=null;try{sessionStorage.removeItem(storageKey());}catch{}
  if(r.order?.expansionPurchase||r.order?.lines?.some(line=>line.expansionPurchase))c.expansionBalance=null;
  if(r.order&&view===c.view){delete c.formDrafts[r.order.id];c.order=r.order;c.orders=null;c.productId='';c.category='';}
  if(r.product){c.draft={...r.product,delivery:{...r.product.delivery}};c.products=null;}
  if(r.config){c.config=r.config;c.configDraft=null;}
  if(action==='ticket-room-expand'){c.expansionBalance=null;delete c.ptnRoomCards[r.code];}
  if(ticketActions.has(action)){
   c.tickets=null;c.ticketDraft=null;if(!scoring)c.ticketRoom=null;c.scheduleDraft=null;c.stationDraft=null;c.delegateSearch=null;
   if(scoring&&c.ownedPtn===owner&&c.ticketRoom?.code===payload.code&&c.ticketRoom.roomId===payload.roomId){
    scoreReceipt=r;
    const match=c.ticketRoom.bracket?.find(item=>item.id===payload.matchId);
    if(match){match.scoreA=r.scoreA;match.scoreB=r.scoreB;match.completed=r.completed;match.canScore=!r.completed&&payload.command!=='skip';if(Array.isArray(r.faultActions))match.faultActions=r.faultActions;if(r.status)match.status=r.status;}
   }
   if(action==='create-ticket-room'&&isPtnCode(r.code))c.ownedPtn={code:r.code};
   if(view===c.view&&canOperateTicketRoom(c)){
    if(action==='create-ticket-room'&&ptnCreation(c)&&isPtnCode(r.code)){
     if(ticketSaleMode()){if(c.resumedDraft)c.createDraft=null;c.view='ticket-manage';c.roomManageOpen=true;c.roomEntryPending=true;}
     else c.ptnStatus={ok:true,code:r.code};
    }
    c.ticketRoomOpen=true;
   }
  }
  c.success=({ 'create-ticket-room':'已建房並綁定啟動券。','ticket-room-schedule':'報名與開賽時間已更新。','ticket-room-stations':({exit:'裁判台已退場，比分保留。',claim:'已接管對戰。','claim-skipped':'已安排 PASS 回補。',swap:'已完成跨台換場。',correct:'已重新開啟上一場對戰。',reopen:'裁判台已重新開放。'})[payload.command]||'裁判台數量已更新。','ticket-room-delegate':'代理權已更新。','ticket-room-draw':'抽籤完成。','ticket-room-start':r.expansion?`已開賽。啟動券扣用 1 張，擴充券扣用 ${r.expansion.charged} 張、返還 ${r.expansion.released} 張。`:'正式開賽，啟動券已扣用。','ticket-room-remove':'已移除選手。請重新抽籤。','ticket-room-member-link':'已確認帳號，正取人數不變。','ticket-room-member-drop':'已移除待確認選手。','ticket-room-member-hold':r.newlyReserved?'已加入正取，待確認帳號。已預留 1 張擴充券。':'已加入正取，待確認帳號。','ticket-room-member-add':r.newlyReserved?'已加入正取。已預留 1 張擴充券，正式開賽再依實際人數扣用。':'已加入正取。','ticket-room-guest-add':'已新增現場選手。','ticket-room-guest-remove':'已移除現場選手。','ticket-room-expand':`已扣用 ${r.quantity||0} 張擴充券，正取上限 ${r.capacityAfter||0} 人。`,'ticket-room-forfeit':'已登記棄權，對手晉級。','ticket-room-score':r.completed?'賽果已確認，選手已晉級。':'分數已儲存。'})[action]||'操作已確認完成。';
 }catch(e){if(c===context()){
  const failedAction=c.pending?.payload?.action||payload.action;
  c.error=failedAction?.startsWith('ticket-room-')?ticketRoomMutationError(e):errorMessage(e);
  if(permanentErrors.test(String(e?.message||e))){c.pending=null;try{sessionStorage.removeItem(storageKey());}catch{}}
 }}finally{if(c===context()){
  c.busy=false;
  // Keep the current court mounted until the authoritative post-score read arrives.
  if(scoring&&!c.pending&&c.ownedPtn===owner&&c.ticketRoom?.roomId===payload.roomId){
   const latest=await load('ticket-room-state',false,true);
   if(c===context()&&c.ownedPtn===owner&&latest&&latest===c.ticketRoom)offerTicketScoreResult(c,null,payload,scoreReceipt);
  }
  else render();
 }}
}
function schedule(kind,empty){
 const c=context();if(!empty||c.loading||c.busy||c.error)return;
 // A queued catalog/wallet read must belong to the still-visible surface.
 // Do not allow an old timer to acquire the current view's loading lock.
 if(!boundedReadKinds.has(kind)){setTimeout(()=>load(kind),0);return;}
 const surface=()=>[typeof activeTab==='undefined'?null:activeTab,c.view,c.ticketsOpen,c.ticketRoomOpen,c.generation].join('|');
 const version=surface(),scheduled=c.scheduledCommerceReads||(c.scheduledCommerceReads=new Map());
 if(scheduled.get(kind)?.version===version)return;
 const token={version};scheduled.set(kind,token);
 setTimeout(()=>{
  if(scheduled.get(kind)!==token)return;scheduled.delete(kind);
  if(c!==context()||surface()!==version||c.loading||c.busy||c.error)return;
  if(kind==='catalog'?c.products!==null:kind==='my-tickets'?c.tickets!==null:Number.isSafeInteger(c.expansionBalance))return;
  void load(kind);
 },0);
}
function purchaseLimit(p){
 if(p?.delivery?.kind==='room_expansion')return 10000;
 return p?.delivery?.kind==='ticket'&&Number.isSafeInteger(p.activationQuantityLimit)&&p.activationQuantityLimit>1?p.activationQuantityLimit:0;
}
function cartLimit(p){
 if(['item','room_quota'].includes(p.delivery.kind))return 10000;
 return purchaseLimit(p)||1;
}
function cartButton(c){
 const count=c.cart.reduce((sum,r)=>sum+r.quantity,0);
 return `<button type="button" class="btn btn-ghost btn-sm" data-action="commerce-cart-open" aria-label="購物車，${count} 件商品">🛒 購物車 <span aria-live="polite">${count}</span></button>`;
}
function cartPanel(c){
 if(!c.cart.length)return '<h3>購物車</h3><p>購物車是空的。</p><button class="btn btn-ghost" data-action="commerce-cart-close">繼續選購</button>';
 const locked=c.pending||c.busy||c.loading?'disabled':'';
 const rows=c.cart.map(row=>`<article class="panel"><h3>${esc(row.name)}</h3><p>單價 ${money(row.price)}</p><details><summary>購買說明</summary><p>${esc(row.description||'')}</p><p>${esc(row.terms||'')}</p></details>
  <label>數量 <input type="number" inputmode="numeric" step="1" min="1" max="${row.limit}" value="${row.quantity}" data-cart-quantity="${esc(row.id)}" ${locked}></label>
  <p>小計 ${money(row.price*row.quantity)}</p><button class="btn btn-ghost" data-action="commerce-cart-remove" data-id="${esc(row.id)}" ${locked}>移除</button></article>`).join('');
 const total=c.cart.reduce((sum,r)=>sum+r.price*r.quantity,0);
 return `<h3>購物車</h3>${rows}<p><strong>合計 ${money(total)}</strong></p>
  <label><input type="checkbox" data-cart-consent> 我已確認各項商品內容、數量與購買說明</label>
  <button class="btn btn-primary" data-action="commerce-cart-checkout" ${locked||(!c.cartEnabled||!c.storeOpen?'disabled':'')}>結帳</button>
  <button class="btn btn-ghost" data-action="commerce-cart-close">繼續選購</button>`;
}
function productDetails(p,c){
 const expansion=p.delivery.kind==='room_expansion',limit=purchaseLimit(p);
 const qty=Number.isInteger(c.purchaseQty)?c.purchaseQty:1;
 if(p.previewOnly)return `<section class="panel commerce-detail"><button class="btn btn-ghost" data-action="commerce-back-products">返回商品清單</button><img class="commerce-hero" src="${esc(image(p.imageUrl))}" alt="${esc(p.name)}"><h2>${esc(p.name)}</h2>${p.delivery?.kind==='skin'&&window.BXHWorks?`<small style="overflow-wrap:anywhere">${esc(window.BXHWorks.product(p.id))}</small>`:''}<p class="commerce-ticket-status" role="status">尚未開放購買</p><p class="commerce-price">${money(p.priceTwd)}</p><p class="commerce-copy">單場積分賽適用，基本正取上限 ${p.capacity} 人。開房時選券並綁定房間，開賽後使用一張券。</p><dl class="commerce-facts"><dt>購買資格</dt><dd>授權有效的合作主辦</dd><dt>使用期限</dt><dd>無期限，開賽後扣用</dd></dl><button class="btn btn-primary" disabled aria-disabled="true">尚未開放購買</button></section>`;
 return `<section class="panel commerce-detail"><button class="btn btn-ghost" data-action="commerce-back-products">返回商品清單</button>${image(p.imageUrl)?`<img class="commerce-hero" src="${esc(image(p.imageUrl))}" alt="${esc(p.name)}">`:''}<h2>${esc(p.name)}</h2>${p.delivery?.kind==='skin'&&window.BXHWorks?`<small style="overflow-wrap:anywhere">${esc(window.BXHWorks.product(p.id))}</small>`:''}<p class="commerce-price">${money(p.priceTwd)}</p><p class="commerce-copy">${esc(p.description)}</p><dl class="commerce-facts"><dt>商品類型</dt><dd>${esc(kinds[p.delivery.kind])}</dd><dt>購買資格</dt><dd>${audienceLabel(p.audience)}</dd><dt>內容數量</dt><dd>${Number(p.delivery.quantity)}</dd><dt>持有／使用期限</dt><dd>${p.delivery.kind==='room_quota'?'依主辦合約與商品條款':p.delivery.durationDays?Number(p.delivery.durationDays)+' 天':'無使用期限'}</dd></dl><h3>購買說明</h3><p class="commerce-copy">${esc(p.terms)}</p><p class="hint">銀行轉帳後，請至我的訂單回報匯款資訊。BXH 確認收款後交付。</p>${!purchasable(p)?`<p role="status">${esc(errorMessage(p.unavailableReason))}</p>`:''}${limit?`<label>購買張數<input type="number" inputmode="numeric" data-expansion-quantity min="1" max="${limit}" step="1" value="${qty}"></label>${expansion?'<p>每張增加 1 人，收款後存入票券庫，無使用期限。</p>':''}<p data-expansion-total>合計 ${money(p.priceTwd*qty)}</p>`:''}<label class="commerce-consent"><input type="checkbox" data-commerce-consent> 我已閱讀商品內容、資格、期限與購買說明</label><button class="btn btn-primary" data-action="commerce-buy" data-id="${esc(p.id)}" ${c.busy||c.loading||c.pending||!purchasable(p)?'disabled':''}>直接購買${limit?'':'｜'+money(p.priceTwd)}</button>${purchasable(p)&&c.cartEnabled?`<button type="button" class="btn btn-ghost" data-action="commerce-cart-add" data-id="${esc(p.id)}" ${c.busy||c.loading||c.pending?'disabled':''}>放入購物車</button>`:''}</section>`;
}
function enter(view){const c=context();if(c.view!==view){c.view=view;c.salesToken=null;c.sales=null;c.salesBusy=false;c.salesError=false;c.expansionBalance=null;c.generation++;c.loading=false;c.storeOpen=null;c.products=null;c.tickets=null;c.ticketsOpen=false;c.ticketRoomOpen=false;c.ticketRoom=null;c.delegateSearch=null;c.ticketDraft=null;c.roomManageOpen=false;c.roomEntryPending=false;c.roomManageTab='registrations';c.peopleSection='confirmed';c.ptnStatus=null;c.orders=null;c.order=null;c.error='';c.success='';}return c;}
function ticketWallet(c){
 const locked=c.loading||c.busy||!!c.pending;
 const managePilot=!ticketSaleMode()&&ticketPilot()&&c.tickets&&
  !c.tickets.some(ticket=>ticket.boundRoomCode===pilotCode());
 const controls=ticket=>!ticketPilot()?'':ticket.status==='available'
  ?`<button class="btn btn-primary" data-action="commerce-ticket-bind" data-id="${esc(ticket.id)}" ${locked?'disabled':''}>選這張券建房</button>`
  :isPtnCode(ticket.boundRoomCode)?`<button class="btn btn-ghost" data-action="commerce-open-ticket-room" data-id="${esc(ticket.boundRoomCode)}" ${locked?'disabled':''}>管理賽事</button>`:'';
 return `<section class="commerce"><div class="panel-title"><h2>我的啟動券</h2><button class="btn btn-ghost" data-action="commerce-close-tickets">返回商城</button></div>${notices(c)}${c.loading?'<p role="status">正在讀取啟動券……</p>':c.tickets===null?'':c.tickets.length?`<div class="commerce-orders">${c.tickets.map(ticket=>`<article class="panel commerce-order"><span><strong>賽事啟動券｜${Number(ticket.capacity)} 人</strong><small>${ticket.status==='reserved'?'已綁定房間 '+esc(ticket.boundRoomCode):'可使用'}</small>${controls(ticket)}</span><span><small>${ticket.expiresAt===null?'無使用期限':'到期時間（台灣時間）<br>'+date(ticket.expiresAt)}</small></span></article>`).join('')}</div>`:'<div class="empty-state">目前沒有有效的啟動券。</div>'}${managePilot?`<button class="btn btn-ghost" data-action="commerce-ticket-room" ${locked?'disabled':''}>管理試點賽事</button>`:''}<button class="btn btn-ghost" data-action="commerce-refresh-tickets" ${c.loading?'disabled':''}>重新整理</button></section>`;
}
function ticketForfeitPanel(room,pending){
 if(room.phase!=='live'||!room.matches?.length)return '';
 return `<details><summary>登記對戰棄權</summary><ul>${room.matches.map(match=>`
  <li>第 ${Number(match.seq)+1} 場
   <button type="button" class="btn btn-ghost" data-action="commerce-ticket-forfeit" data-id="${esc(match.id)}" data-side="a" ${pending?'disabled':''}>${esc(match.a.name)} 棄權</button>
   <button type="button" class="btn btn-ghost" data-action="commerce-ticket-forfeit" data-id="${esc(match.id)}" data-side="b" ${pending?'disabled':''}>${esc(match.b.name)} 棄權</button></li>`).join('')}</ul></details>`;
}
function ticketBracketPanel(room,pending){
 const shared=window.BXHSharedTicketBracket?.render(room.phase==='waiting'&&!room.drawId?{...room,bracket:[]}:room,pending);
 return (room.drawReady===false?'<div class="banner warn">正取名單已變更，請重新抽籤。</div>':'')+
  (shared||'<div class="empty-state">對戰資料尚未取得，請重新整理房間。</div>');
}

function ticketLivePanel(room){
 return window.BXHSharedTicketLive?.render(room,ticketOccupiedCount(room),context().loading)||'<p>即時戰況尚未載入，請重新整理。</p>';
}
function ticketCourtControl(room){return room.phase==='live'&&room.courtControl?.version===1&&Array.isArray(room.courtControl.courts)&&Array.isArray(room.courtControl.detached)?room.courtControl:null;}
function ticketCourtMaintenance(room,pending){
 const control=ticketCourtControl(room);if(!control)return '';
 const enabledCourts=control.courts.filter(c=>!c.closed&&!c.draining);
 const courts=control.courts.map(c=>`<div class="btn-row"><strong>${Number(c.station)} 號台</strong><span>${c.closed?'已退場':c.draining?'退場中':c.currentMatchId?'已指派賽事':'未指派賽事'}</span>${c.closed&&!c.draining?`<button type="button" class="btn btn-ghost" data-action="commerce-ticket-court" data-command="reopen" data-id="${Number(c.station)}" ${pending?'disabled':''}>重新開台</button>`:!c.closed&&c.currentMatchId?`<button type="button" class="btn btn-ghost" data-action="commerce-ticket-court" data-command="exit" data-id="${Number(c.station)}" ${pending?'disabled':''}>退場</button>`:''}</div>`).join('');
 const detached=control.detached.map(id=>{const m=room.bracket?.find(x=>x.id===id);if(!m)return '';return `<form data-commerce-form="ticket-court-claim" data-match-id="${esc(id)}"><p>${esc(m.a?.name||'選手 A')} ${Number(m.scoreA||0)} : ${Number(m.scoreB||0)} ${esc(m.b?.name||'選手 B')}</p><select name="station" aria-label="接管裁判台" required>${enabledCourts.map(c=>`<option value="${Number(c.station)}">${Number(c.station)} 號台</option>`).join('')}</select><button class="btn btn-primary" ${pending||!enabledCourts.length?'disabled':''}>接管對戰</button></form>`;}).join('');
 const deferred=(control.deferred||[]).map(id=>{const m=room.bracket?.find(x=>x.id===id);if(!m)return '';return `<form data-commerce-form="ticket-court-pass-claim" data-match-id="${esc(id)}"><p>${esc(m.a?.name||'選手 A')} ${Number(m.scoreA||0)} : ${Number(m.scoreB||0)} ${esc(m.b?.name||'選手 B')}</p><select name="station" aria-label="PASS 回補台" required>${enabledCourts.map(c=>`<option value="${Number(c.station)}">${Number(c.station)} 號台</option>`).join('')}</select><button class="btn btn-primary" ${pending||!enabledCourts.length?'disabled':''}>安排 PASS 回補</button></form>`;}).join('');
 const routing=enabledCourts.map(c=>{
  const match=room.bracket?.find(m=>m.id===c.currentMatchId),previous=room.bracket?.find(m=>m.id===c.previousMatchId);
  const candidates=(c.swapTargets||[]).map(id=>room.bracket?.find(m=>m.id===id)).filter(Boolean);
  const caption=m=>`${esc(m.a?.name||'選手 A')} 對 ${esc(m.b?.name||'選手 B')}`;
  const swap=match&&candidates.length?`<form data-commerce-form="ticket-court-swap" data-station="${Number(c.station)}" data-match-id="${esc(match.id)}"><p>${Number(c.station)} 號台｜${caption(match)}</p><select name="targetMatchId" aria-label="換場對戰" required>${candidates.map(m=>`<option value="${esc(m.id)}">${Number(m.station)} 號台｜${caption(m)}</option>`).join('')}</select><button class="btn btn-primary" ${pending?'disabled':''}>跨台換場</button></form>`:'';
  const correct=previous?`<form class="ref-previous-correction" data-commerce-form="ticket-court-correct" data-station="${Number(c.station)}" data-match-id="${esc(previous.id)}"><p>${Number(c.station)} 號台上一場｜${caption(previous)}｜${Number(previous.scoreA||0)}：${Number(previous.scoreB||0)}</p><select name="mode" aria-label="上一場修正方式"><option value="edit">保留比分，修正結果</option><option value="reset">撤回結果，重新計分</option></select><button class="btn btn-ghost" ${pending?'disabled':''}>修正上一場</button></form>`:'';
  return swap+correct;
 }).join('');
 return `<section class="panel ref-court-maintenance"><details ${control.detached.length||deferred?'open':''}><summary>更多操作・裁判台退場</summary><p class="hint">目標 ${Number(control.targetCount)} 台，目前 ${Number(room.stations)} 台；已指派的對戰保留到完成或退場。</p>${courts}${detached?'<h3>待接管對戰</h3>'+detached:''}${deferred?'<h3>PASS 待回補對戰</h3>'+deferred:''}${routing?'<h3>換場／上一場修正</h3>'+routing:''}</details></section>`;
}
function verifiedTicketRoom(){const c=context();return ticketManagementView(c)&&c.ticketRoom?.ok&&c.ticketRoom.code===ticketRoomCode(c)?c.ticketRoom:null;}
function ticketInviteHostRoom(){const r=currentTicketSeatRoom();return r?.refereeSeatControl?.canInvite===true?r:null;}
function currentTicketSeatRoom(){const c=context();return c.refereeSession?c.refereeSession.room:verifiedTicketRoom();}
async function ticketInviteCommand(data){
 const c=context(),{action,...fields}=data;
 if(!isPtnCode(fields.code))throw Error('invalid-operation');
 const result=await call({...fields,action:'ticket-room-referee',seatAction:action});
 if(c!==context())throw Error('permission-denied');
 if(!['view','find-invite-player','inspect-qr'].includes(action)){if(c.refereeSession?.code===fields.code)await refreshTicketRefereeSession(c.refereeSession);else if(verifiedTicketRoom()?.code===fields.code)await load('ticket-room-state',false,true);}
 return result;
}
async function openTicketRefereeSession(code,station){
 const c=context(),actor=currentAuthUid(),attempt={};
 if(!actor||!isPtnCode(code))throw Error('permission-denied');
 c.refereeOpenAttempt=attempt;
 const room=await ticketInviteCommand({action:'view',code,operationId:crypto.randomUUID()});
 if(c!==context()||c.refereeOpenAttempt!==attempt||actor!==currentAuthUid())throw Error('permission-denied');
 if(room.code!==code||!room.roomId||room.refereeSeatControl?.version!==1||!Object.keys(room.refereeSeatControl.courts||{}).length||station&&!room.refereeSeatControl.courts[station])throw Error('referee-room-unavailable');
 c.refereeSession?.unsubscribe?.();c.refereeHostListener?.unsubscribe?.();c.refereeHostListener=null;
 const session=c.refereeSession={code,actor,name:room.name,roomId:room.roomId,room:{...room,scoped:true},busy:false,error:'',pending:null,lastVersion:Number(room.updatedAt||0)};
 session.unsubscribe=window.cloudSync?.subscribePublic?.(code,(_public,version)=>{
  if(c!==context()||c.refereeSession!==session||!Number.isFinite(Number(version))||Number(version)<session.lastVersion)return;
  const result=publicTicketResult(session,_public);
  if(result){session.result={...result,code:session.code,roomId:session.roomId,name:session.name,scoped:true};session.lastVersion=Number(version);session.error='';render();return;}
  if(session.result||session.awaitingSettlement||Number(version)===session.lastVersion)return;
  session.pendingVersion=Math.max(session.pendingVersion||0,Number(version));
  drainTicketRefereeRefresh(session);
 });render();
}
function drainTicketRefereeRefresh(session){
 const c=context();if(c.refereeSession!==session||session.busy||!(session.pendingVersion>session.lastVersion))return;
 session.pendingVersion=0;session.busy=true;
 void refreshTicketRefereeSession(session).finally(()=>{if(c===context()&&c.refereeSession===session){session.busy=false;render();drainTicketRefereeRefresh(session);}});
}
async function refreshTicketRefereeSession(session){
 const c=context();if(c.refereeSession!==session||session.actor!==currentAuthUid())return;
 try{
  const room=await ticketInviteCommand({action:'view',code:session.code,operationId:crypto.randomUUID()});
  if(c===context()&&c.refereeSession===session){if(room.code!==session.code||room.roomId!==session.roomId||room.refereeSeatControl?.version!==1)throw Error('ticket-binding-invalid');session.awaitingSettlement=false;session.room={...room,scoped:true};session.lastVersion=Math.max(session.lastVersion,Number(room.updatedAt||0));session.error='';}
 }catch(e){
  if(c!==context()||c.refereeSession!==session||session.result)return;
  session.room=null;
  // The scoring grant closes as soon as a champion exists. Keep the public
  // result subscription until settlement, without restoring any seat controls.
  if(/room-read-only/.test(String(e?.message||e))){
   session.awaitingSettlement=true;
   session.error='計分已關閉，等待公開賽果。';
   return;
  }
  session.error='裁判台讀取失敗，請重新整理或返回。';
  if(/permission-denied|not-event-staff|ticket-binding-invalid/.test(String(e?.message||e)))session.unsubscribe?.();
 }
}
async function scopedTicketMutation(data){
 const c=context(),session=c.refereeSession;if(!session||session.actor!==currentAuthUid()||session.busy)return;
 session.busy=true;session.error='';
 if(!session.pending)session.pending={...data,operationId:crypto.randomUUID()};
 render();
 let receipt=null;
 try{receipt=await call(session.pending);if(c!==context()||c.refereeSession!==session)return;session.pending=null;await refreshTicketRefereeSession(session);}
 catch(error){if(c===context()&&c.refereeSession===session){const message=String(error?.message||error);session.error=ticketRoomMutationError(error);if(permanentErrors.test(message)||/seat-stale|ticket-invite-unavailable|request-unavailable|not-event-staff|invitation-required|seat-occupied|already-seated|request-stale/.test(message)){session.pending=null;await refreshTicketRefereeSession(session);if(session.room)session.error=ticketRoomMutationError(error);}}}
 finally{if(c===context()&&c.refereeSession===session){
  session.busy=false;render();offerTicketScoreResult(c,session,data,receipt);drainTicketRefereeRefresh(session);
 }}
}
function renderTicketSeatGrid(station,room){
 const control=room?.refereeSeatControl,court=control?.courts?.[station],c=context(),actor=currentAuthUid();
 if(control?.version!==1||!court||!window.BXHRefereeSeats?.renderSeatGrid)return '';
 if(ticketFinalStage(room))return '<div class="ref-seat-section">'+window.BXHRefereeSeats.renderSeatGrid(station,court,{projectionOnly:true,emptyCaption:'空席'})+'</div>';
 const pending=(room.scoped?c.refereeSession?.busy||!!c.refereeSession?.pending:c.busy||c.loading||!!c.pending)||court.closed;
 const base=window.BXHRefereeSeats.renderSeatGrid(station,court,{actorUid:actor,busy:pending,canInvite:control.canInvite,canJoin:control.canJoin,invitationMode:true,ticket:true});
 const requests=(control.requests||[]).filter(r=>r.station===station).map(r=>{
  const attrs=`data-ptn-seat-action="respond" data-station="${station}" data-request="${esc(r.id)}" data-slot="${esc(r.slot)}"`;
  if(r.kind==='handoff'&&r.toUid===actor)return `<div class="ref-seat-wait">${esc(r.fromName||'裁判')} 申請交接 <button type="button" class="btn btn-ghost" ${attrs} data-response="accept" ${pending?'disabled':''}>同意</button><button type="button" class="btn btn-ghost" ${attrs} data-response="reject" ${pending?'disabled':''}>拒絕</button></div>`;
  if(r.fromUid===actor)return `<div class="ref-seat-wait">等待對方確認中 <button type="button" class="btn btn-ghost btn-sm" data-ptn-seat-action="cancel" data-station="${station}" data-slot="${esc(r.slot)}" data-request="${esc(r.id)}" ${pending?'disabled':''}>取消申請</button></div>`;
  return '';
 }).join('');
 return '<div class="ref-seat-section">'+base+requests+'</div>';
}
async function ticketSeatClick(target){
 const room=currentTicketSeatRoom(),c=context(),control=room?.refereeSeatControl,station=Number(target.dataset.station),slot=target.dataset.slot,action=target.dataset.ptnSeatAction,court=control?.courts?.[station],actor=currentAuthUid();
 if(!room||control?.version!==1||!court||court.closed||target.disabled||(room.scoped?c.refereeSession?.busy||c.refereeSession?.pending:c.busy||c.loading||c.pending)||!['main','backup1','backup2'].includes(slot))return;
 const seat=court[slot],base={code:room.code,station,slot,expectedCourtRevision:court.revision,expectedUid:seat?.uid||null};
 const send=async(action,extra={})=>{
  if(c!==context()||currentTicketSeatRoom()!==room||actor!==currentAuthUid())return;
  if(c.refereeSession)return scopedTicketMutation({...base,...extra,action:'ticket-room-referee',seatAction:action});
  let error='';c.busy=true;render();try{await call({...base,...extra,action:'ticket-room-referee',seatAction:action,operationId:crypto.randomUUID()});}catch(e){error=ticketRoomMutationError(e);}finally{if(c===context()){c.busy=false;await load('ticket-room-state',false,true);if(c===context()&&error)c.error=error;render();}}
 };
 if(action==='respond'||action==='cancel'){
  const request=control.requests?.find(r=>r.id===target.dataset.request&&r.station===station&&r.slot===slot);
  if(!request)return;
  if(action==='respond'&&request.kind==='handoff'&&request.toUid===actor&&['accept','reject'].includes(target.dataset.response))return send(action,{requestId:request.id,response:target.dataset.response});
  if(action==='cancel'&&request.fromUid===actor)return send(action,{requestId:request.id});return;
 }
 if(action!=='seat')return;
 if(!seat){if(control.canInvite)return window.BXHCommunityRefereeInvite?.open(base,room.code);if(control.canJoin)return send('claim');return;}
 const modal=window.BXHRefereeSeats?.modal;
 if(seat.uid===actor)return modal?.(`是否退出 ${station} 號台裁判席？`,[{label:'確定',run:()=>send('leave')},{label:'取消'}]);
 const choices=[{label:'提出權限交接',run:()=>send('request')}];
 if(control.canManage||slot!=='main'&&court.main?.uid===actor)choices.push({label:'撤銷此席位',danger:true,run:()=>send('revoke')});
 choices.push({label:'取消'});return modal?.(`${station} 號台：${seat.name}`,choices);
}
function ticketRefereeSessionView(){
 const session=context().refereeSession;if(!session||session.actor!==currentAuthUid())return '';
 const room=session.result||session.room;
 return `<section class="commerce commerce-ptn-management"><div class="panel-title"><button class="btn btn-ghost" data-action="commerce-ticket-referee-back">← 返回</button><strong>${esc(room?.name||session.code)}｜${esc(session.code)}</strong><button class="btn btn-ghost" data-action="commerce-ticket-referee-refresh" ${session.busy?'disabled':''}>重新整理</button></div>${session.error?`<p role="alert" class="commerce-error">${esc(session.error)}</p>`:''}${session.pending?`<button class="btn btn-primary" data-action="commerce-ticket-referee-retry" ${session.busy?'disabled':''}>確認原操作結果</button>`:''}${room?ticketRefereePanel(room,session.busy||!!session.pending):''}</section>`;
}
function ticketRefereeSupportPanel(allowed){const c=context();return !allowed?'':`<details class="panel"><summary>PTN 合作賽事裁判協助</summary><form data-commerce-form="ticket-referee-open">${input('code','合作賽事房號','','text','placeholder="PTN-XXXXXX" maxlength="10" required')}<button class="btn btn-primary">進入裁判台</button></form>${c.refereeSupportError?`<p role="alert">${esc(c.refereeSupportError)}</p>`:''}</details>`;}
const ticketStandardCommands=['fault','rematch','pause','resume','skip'];
function ticketResultMatch(c,session,code,roomId,id){
 if(c!==context()||(c.refereeSession||null)!==session)return null;
 if(!session&&(typeof appPhase!=='undefined'&&appPhase!=='app'||typeof activeTab==="undefined"||activeTab!=="referee"||!c.roomManageOpen||!c.ticketRoomOpen||!ticketManagementView(c)))return null;
 const room=session?session.room:verifiedTicketRoom();
 if(!roomId||room?.roomId!==roomId||room.code!==code||room.phase!=="live")return null;
 const match=room.bracket?.find(item=>item.id===id);
 if(!match?.canScore||match.completed||!match.a||!match.b||!checkWinnerSide(match))return null;
 const seat=room.refereeSeatControl?.courts?.[match.station];
 if(session&&(session.actor!==currentAuthUid()||seat?.main?.uid!==session.actor||seat.closed))return null;
 const control=ticketCourtControl(room);
 if(control&&!control.courts.some(court=>!court.closed&&court.station===match.station&&court.currentMatchId===id))return null;
 return match;
}
function offerTicketScoreResult(c,session,sent,receipt){
 if(!['score','fault'].includes(sent.command)||receipt?.matchId!==sent.matchId||receipt.completed!==false)return;
 const match=ticketResultMatch(c,session,sent.code,sent.roomId,sent.matchId);
 if(!match||match.updatedAt<=sent.matchUpdatedAt||match.scoreA!==receipt.scoreA||match.scoreB!==receipt.scoreB)return;
 if(session&&(match.station!==sent.station||session.room.refereeSeatControl.courts[match.station].revision!==sent.expectedCourtRevision))return;
 openTicketResult(c,session,sent.code,sent.roomId,match);
}
function openTicketResult(c,session,code,roomId,match){
 if(typeof pendingModal!=="undefined"&&pendingModal)return;
 const {id,station,updatedAt,scoreA,scoreB}=match;
 const owner=c.ownedPtn;
 const revision=session?.room.refereeSeatControl.courts[station].revision;
 function isCurrent(){
  const current=ticketResultMatch(c,session,code,roomId,id);
  return !!current&&current.updatedAt===updatedAt&&current.station===station&&current.scoreA===scoreA&&current.scoreB===scoreB&&
   (session?session.room.refereeSeatControl.courts[station].revision===revision:c.ownedPtn===owner);
 }
 if(!isCurrent())return;
 openModal({type:"ptn-confirm-result",title:"確認比賽結果",confirmLabel:"確認比分並送出結果",
  winName:scoreA>scoreB?match.a.name:match.b.name,winScore:Math.max(scoreA,scoreB),isCurrent,
  isBusy:()=>session?!!(session.busy||session.pending):!!(c.busy||c.loading||c.pending),
  onConfirm(){
   if(!isCurrent()||(session?session.busy||session.pending:c.loading||c.busy||c.pending))return;
   const payload={action:"ticket-room-score",code,roomId,matchId:id,matchUpdatedAt:updatedAt,command:"confirm"};
   return session?scopedTicketMutation({...payload,station,expectedCourtRevision:revision}):mutate(payload);
  }});
}
function validTicketScoreCommand(match,command,side,finish){
 if(!match||!['score','undo','confirm',...ticketStandardCommands].includes(command))return false;
 if(ticketStandardCommands.includes(command)&&match.standardControls!==true)return false;
 if(command==='score')return ['A','B'].includes(side)&&['spin','knockout','burst','extreme'].includes(finish);
 if(command==='fault')return ['A','B'].includes(side)&&finish===undefined;
 if(command==='pause')return match.status==='in_progress';
 if(command==='resume')return match.status==='paused';
 if(command==='skip')return match.canSkip===true;
 return true;
}
// Only accept a completed public result for this exact room generation.
// Invited referees normally receive only their assigned, active matches.
function publicTicketResult(room,state){
 if(!room.roomId||state?.id!==room.roomId||state.cloudCode!==room.code||state.settlementPhase!=='completed'||
    state.archiveStatus!=='completed'||!state.championId||!Array.isArray(state.players)||!Array.isArray(state.matches))return null;
 const names=new Map(state.players.map(p=>[p.id,p.name]));
 const side=s=>s?.playerId?{id:s.playerId,name:names.get(s.playerId)}:null;
 if(!names.get(state.championId))return null;
 return {phase:'done',championName:names.get(state.championId),ladderSettlementStatus:state.ladderSettlementStatus,
  ladderNoAwardReason:state.ladderNoAwardReason,bracket:state.matches.map(m=>({
   bracket:m.bracket,round:m.round,completed:m.completed,isBye:m.isBye,a:side(m.a),b:side(m.b),
   winnerId:m.winnerId,scoreA:m.scoreA,scoreB:m.scoreB,forfeit:m.forfeit
  }))};
}
function ticketPodiumButton(room,data){
 if(!isPtnCode(room.code)||!room.roomId||room.phase!=='done'||!data.championId||!window.BXHTicketCelebration)return '';
 const c=context(),key=JSON.stringify([room.code,room.roomId]);
 const storage='bxh.ptn.podium:'+currentAuthUid()+':'+key;
 requestAnimationFrame(()=>{
  const button=document.querySelector('.ptn-finish [data-podium]');
  if(c!==context()||button?.dataset.podium!==key)return;
  const show=()=>window.BXHTicketCelebration.show(data,room,button);
  button.onclick=show;
  if(c.loading||c.busy||c.pending||c.refereeSession?.busy||c.refereeSession?.pending||document.querySelector('dialog[open]'))return;
  if(c.lastPodium===key)return;
  try{if(sessionStorage.getItem(storage))return;}catch{}
  if(!show())return;
  c.lastPodium=key;
  try{sessionStorage.setItem(storage,'1');}catch{}
 });
 return `<button type="button" class="btn btn-primary" data-podium="${esc(key)}">查看王者榮耀</button>`;
}
function ticketResultPanel(room){
 const done=room.phase==='done';
 const matches=Array.isArray(room.bracket)?room.bracket:[];
 const rounds=matches.filter(m=>m.bracket==='SE'&&Number.isInteger(m.round));
 const last=Math.max(...rounds.map(m=>m.round));
 const final=rounds.find(m=>m.round===last);
 function outcome(m){
  if(!m?.completed||m.isBye||!m.a?.id||!m.b?.id||m.a.id===m.b.id||!m.a.name||!m.b.name)return null;
  if(m.winnerId===m.a.id)return [m.a,m.b,m.scoreA,m.scoreB];
  if(m.winnerId===m.b.id)return [m.b,m.a,m.scoreB,m.scoreA];
  return null;
 }
 const result=outcome(final);
 const podiumData={name:room.name||room.code};
 const ranks=[];
 const add=(label,players)=>{if(players.length)ranks.push(`<div><dt>${label}</dt><dd>${players.map(p=>esc(p.name)).join('、')}</dd></div>`);};
 let score='';
 if(result&&(!room.championName||room.championName===result[0].name)){
  const [winner,runner,a,b]=result;
  Object.assign(podiumData,{championId:winner.id,championName:winner.name,runnerUpId:runner.id,runnerUpName:runner.name});
  add('冠軍',[winner]);add('亞軍',[runner]);
  if(!final.forfeit&&Number.isInteger(a)&&Number.isInteger(b)&&a!==b)score=`<span>決賽 <b>${a} : ${b}</b></span>`;
  const bronze=matches.find(m=>m.bracket==='BZ'),podium=outcome(bronze);
  if(podium){
   Object.assign(podiumData,{thirdId:podium[0].id,thirdName:podium[0].name,fourthId:podium[1].id,fourthName:podium[1].name});
   add('季軍',[podium[0]]);add('殿軍',[podium[1]]);}
  for(let round=last-1;round>=0;round--){
   if(bronze&&round===last-1)continue;
   const eliminated=rounds.filter(m=>m.round===round).map(m=>outcome(m)?.[1]).filter(Boolean);
   if(round===last-1){
    if(eliminated.length===1)Object.assign(podiumData,{thirdId:eliminated[0].id,thirdName:eliminated[0].name});
    else podiumData.thirdLabel=eliminated.map(p=>p.name).join('、');
    add(eliminated.length===1?'季軍':'並列季軍',eliminated);
   }else add((2**(last-round+1))+' 強',eliminated);
  }
 }else if(room.championName)add('冠軍',[{name:room.championName}]);
 const points=room.ladderSettlementStatus==='not-awarded'?
  (room.ladderNoAwardReason==='insufficient-eligible-players'?'符合積分資格的人數不足，本場未發放天梯積分。':'本場未發放天梯積分。'):'';
 return `<section class="ptn-finish${done?'':' is-settling'}" aria-label="賽事結果">
  <header role="status"><strong><i aria-hidden="true">${done?'✓':'…'}</i>${done?'結算成功':'結算中'}</strong>${score}</header>
  <h3>${done?'最終排名':'目前賽果'}</h3>
  ${ranks.length?`<dl>${ranks.join('')}</dl>`:''}
  ${ticketPodiumButton(room,podiumData)}
  ${!done?'<p>正在等待系統確認結算，完成後會自動更新。</p>':ranks.length<2?'<p>完整名次尚未取得，請重新整理。</p>':points?`<p>${points}</p>`:''}
 </section>`;
}
function ticketFinalStage(room){
 return room.phase==='done'||room.phase==='settling'||(room.phase==='live'&&(
  (!!room.championName&&!(room.ladderMode==='general'&&room.bracket?.some(m=>!m.completed&&!m.isBye)))||(!room.scoped&&room.bracket?.length>0&&room.bracket.every(m=>m.completed||m.isBye)&&
   room.bracket.some(m=>m.bracket==='SE'&&!m.isBye&&m.completed))));
}
function ticketCourtKey(room){
 return JSON.stringify([room.code,room.roomId,!!room.scoped]);
}
function ticketCourtStations(room,control){
 if(room.phase==="waiting"&&(!Number.isInteger(room.stations)||room.stations<1||room.stations>12))return [];
 const seats=Object.keys(room.refereeSeatControl?.courts||{}).map(Number);
 const configured=room.scoped?seats:control?control.courts.map(c=>Number(c.station)):
  Number.isInteger(room.stations)&&room.stations>0&&room.stations<=12?Array.from({length:room.stations},(_,i)=>i+1):
  [...seats,...(room.bracket||[]).map(m=>Number(m.station))];
 return [...new Set(configured.filter(n=>Number.isInteger(n)&&n>=1&&n<=12))].sort((a,b)=>a-b);
}
function ticketIdleTools(room,control,n,pending){
 const court=control?.courts.find(c=>c.station===n);
 if(room.scoped||court?.closed||court?.draining)return '';
 if(room.phase==='done')return window.BXHPassReturnUI?.idlePanel(0,'')||'';
 if(!court||court.currentMatchId)return '';
 const candidates=[...control.detached,...(control.deferred||[])].map(id=>room.bracket?.find(m=>m.id===id&&!m.completed)).filter(Boolean);
 const rows=candidates.slice(0,12).map(m=>{
  const pass=control.deferred?.includes(m.id);
  return `<form class="pass-return-row" data-commerce-form="${pass?'ticket-court-pass-claim':'ticket-court-claim'}" data-match-id="${esc(m.id)}">
   <input type="hidden" name="station" value="${n}"><strong>${esc(m.a?.name||'選手 A')} vs ${esc(m.b?.name||'選手 B')}</strong>
   <button type="submit" class="btn btn-ghost btn-sm" ${pending?'disabled':''}>${pass?'安排 PASS 回補':'接管對戰'}</button></form>`;
 }).join('');
 return window.BXHPassReturnUI?.idlePanel(candidates.length,rows)||'';
}
function ticketRefereePanel(room,pending){
 const final=ticketFinalStage(room),result=final?ticketResultPanel(room):'';
 if(final&&(room.phase!=='done'||room.scoped))return result;
 if(!['live','waiting','done'].includes(room.phase))return '<p>賽事已停止計分。</p>';
 const control=ticketCourtControl(room);
 // A court is a workstation, not a list of scoreable bracket nodes. Only
 // the authoritative current assignment is displayed when that readback exists.
 const matches=room.phase!=='live'?[]:(room.bracket||[]).filter(match=>match.a&&match.b&&!match.completed&&(room.scoped||control?true:match.canScore)&&
  (!control||control.courts.some(c=>!c.closed&&c.station===Number(match.station)&&c.currentMatchId===match.id)));
 const shared=window.BXHSharedTicketWaitingCourts;
 const stations=ticketCourtStations(room,control);
 if(!stations.length)return result||(room.phase==='waiting'?'<p>賽事尚未開賽；尚未取得裁判台配置，請重新整理房間。</p>':'<p>目前沒有可記分的對戰；可至對戰表查看進度。</p>');
 const focus=context().ticketCourtFocus;
 const selected=focus?.key===ticketCourtKey(room)&&stations.includes(focus.station)&&stations.length>1?focus.station:0;
 const visible=selected?[selected]:stations,roomId=room.roomId||room.code;
 const selector=renderRefereeCourtSelector(stations.length,selected,{stations,roomId});
 const courtInfo=n=>room.refereeSeatControl?.courts?.[n]||control?.courts?.find(c=>c.station===n);
 const nextPreview=n=>{const next=courtInfo(n)?.nextMatch;return next?`<div class="ref-next-match"><span class="hint">下一場・第 ${Number(next.seq||0)+1} 場</span><strong>${esc(next.a?.name||'選手 A')} vs ${esc(next.b?.name||'選手 B')}</strong></div>`:'';};
 const finishes=[['spin','旋轉勝利＋1分'],['knockout','擊飛勝利＋2分'],['burst','爆裂勝利＋2分'],['extreme','極限勝利＋3分']];
 const card=match=>{
  const viewKey=room.code+':'+room.roomId+':'+match.id,swapped=context().ticketSwappedViews?.has(viewKey);
  const scoreA=Number(match.scoreA),scoreB=Number(match.scoreB),ready=Math.max(scoreA,scoreB)>=4&&scoreA!==scoreB,readOnly=!match.canScore,standard=match.standardControls===true,faults=Array.isArray(match.faultActions)?match.faultActions:[];
  const commandAttrs=command=>`data-action="commerce-ticket-score" data-id="${esc(match.id)}" data-command="${command}"`;
  const status=ready?'待確認賽果':match.status==='paused'?'已暫停':'進行中';
  const controls=standard&&['in_progress','paused'].includes(match.status)?`<button type="button" class="btn btn-ghost btn-sm" ${commandAttrs(match.status==='paused'?'resume':'pause')} ${pending||readOnly?'disabled':''}>${match.status==='paused'?'恢復比賽':'暫停比賽'}</button>${match.canSkip?`<button type="button" class="btn btn-ghost btn-sm" ${commandAttrs('skip')} ${pending||readOnly?'disabled':''}>跳過（PASS）</button>`:''}`:'';
  const scoreBtn=(side,finish)=>`<button type="button" ${commandAttrs('score')} data-side="${side}" data-finish="${finish}" data-type="${finish}" ${pending||ready||readOnly?'disabled':''}>${labels[finish]}</button>`;
  const faultBtn=side=>standard?`<button type="button" class="fault-btn ${faults.some(f=>f.side===side)?'has-fault':''}" ${commandAttrs('fault')} data-side="${side}" data-type="fault" ${pending||ready||readOnly?'disabled':''}>失誤 ${faults.filter(f=>f.side===side).length}/2</button>`:'';
  const center=standard?`<div class="ref-vs-mark"><button type="button" class="btn btn-ghost ref-swap" data-action="commerce-ticket-swap-view" data-id="${esc(match.id)}" aria-label="交換玩家位置" title="交換左右顯示位置">⇄</button></div>`:'<div class="ref-vs-mark" aria-hidden="true">VS</div>';
  const labels=Object.fromEntries(finishes);labels.fault='失誤得分＋1分';
  const log=standard?`<div class="score-log">${(match.scoreLog||[]).map(l=>`<span>${esc(l.side==='A'?match.a.name:match.b.name)} ${esc(labels[l.type]||'得分')}</span>`).join('')||'<span>尚無得分紀錄</span>'}</div>`:'';
  const actions=`<button type="button" class="btn btn-ghost ref-undo-score" data-action="commerce-ticket-score" data-id="${esc(match.id)}" data-command="undo" ${pending||readOnly||scoreA+scoreB===0&&!faults.length?'disabled':''}>${faults.length?'撤銷上一筆失誤':'撤回上一筆得分'}</button>${standard?`<button type="button" class="btn btn-ghost ref-rematch" ${commandAttrs('rematch')} ${pending||readOnly?'disabled':''}>本局重賽</button>`:''}<button type="button" class="btn btn-primary ref-confirm-result" data-action="commerce-ticket-score" data-id="${esc(match.id)}" data-command="confirm" ${pending||readOnly||!ready?'disabled':''}>確認比賽結果${ready?`（建議：${esc(scoreA>scoreB?match.a.name:match.b.name)} 勝）`:''}</button>`;
  const desk=renderStandardRefereeDesk({status,controls,aName:match.a.name,bName:match.b.name,scoreA,scoreB,
   winSide:ready?(scoreA>scoreB?'A':'B'):null,scoreBtn,faultBtn,viewClass:swapped?' swapped':'',swap:center,history:log,actions});
  const n=Number(match.station);
  return `<div class="panel court-card referee-workstation" id="court-card-${n}" style="${courtAtmosphereStyle(n,roomId)}" data-ptn-station="${n}">${shared.header(match,n,room)}${nextPreview(n)}${desk}</div>`;
 };
 const cards=visible.map(n=>{
  const match=matches.find(m=>Number(m.station)===n);
  if(match)return card(match);
  if(room.phase==='waiting')return shared.idle(n,room);
  const court=control?.courts.find(c=>c.station===n);
  const label=court?.closed||courtInfo(n)?.closed?'本台已退場':final?'本台賽程已完成':
   court?.currentMatchId?'等待對戰資料':(room.bracket||[]).some(m=>!m.completed&&!m.isBye&&Number(m.station)===n)?'等待晉級結果':'本台目前沒有對戰';
  const idle=nextPreview(n)+`<div class="empty-state"><div class="big">${label}</div></div>`+ticketIdleTools(room,control,n,pending);
  return shared.idle(n,room,idle);
 }).join('');
 return result+selector+`<div class="${refereeGridClass(visible.length)}">${cards}</div>`+ticketCourtMaintenance(room,pending);
}
function roomExpansionPanel(c,room,pending){
 if(!expansionAvailable(room))return '';
 const limit=expansionUseLimit(c,room);
 const qty=limit>0?1:0;
 return `<section class="panel"><div class="panel-title">賽事擴充券</div>${expansionBalancePanel(c)}<p>目前正取上限 ${room.capacity} 人｜可擴充至 ${expansionCapacityLimit(room)} 人</p><form data-commerce-form="ticket-expand"><label>使用張數<input type="number" name="quantity" min="1" max="${Math.max(1,limit)}" step="1" value="${qty}" required ${pending||!limit?'disabled':''}></label><p data-room-expansion-total>擴充後正取上限：${room.capacity+qty} 人</p><button class="btn btn-primary" ${pending||!limit?'disabled':''}>使用擴充券</button></form><button type="button" class="btn btn-ghost" data-action="switch-tab" data-tab="commerce-shop">前往商城購買擴充券</button></section>`;
}
// The backend advertises the matching capability only after its dependent
// writer, read model and settlement services have been verified.
function ticketGuestRoster(room){
 const control=room?.onsiteGuestControl,online=room?.participants;
 const guests=room?.onsiteGuests;
 if(room?.ok!==true||!isPtnCode(room?.code)||typeof room.roomId!=='string'||!room.roomId||control?.version!==1||typeof control.canEdit!=='boolean'||!Array.isArray(online)||!Array.isArray(guests)||
    !Number.isSafeInteger(room.capacity)||room.capacity<32||room.capacity>192||!Number.isSafeInteger(room.rosterRevision)||room.rosterRevision<0||
    !Number.isSafeInteger(room.confirmedCount)||room.confirmedCount!==online.length||
    room.onsiteCount!==guests.length||room.occupiedCount!==online.length+guests.length||room.occupiedCount>room.capacity||
    guests.some(g=>!g||typeof g.name!=='string'||typeof g.id!=='string'||g.checkedIn!==true)||
    new Set(guests.map(g=>g.id)).size!==guests.length)return null;
 const remaining=room.capacity-room.occupiedCount;
 const quote=control.batchQuote;
 const maxAdd=quote?.version===1&&quote.roomId===room.roomId&&quote.rosterRevision===room.rosterRevision&&
  Number.isSafeInteger(quote.maxAdd)&&quote.maxAdd>=remaining&&quote.maxAdd<=192-room.occupiedCount
  ?quote.maxAdd:remaining;
 return {guests,remaining,maxAdd,canEdit:control.canEdit===true&&room.phase==='waiting'&&!room.drawId};
}
function ticketRosterRows(room){
 const online=Array.isArray(room.participants)?room.participants:[];
 const seats=Array.isArray(room.memberSeats)?room.memberSeats:[];
 const held=new Set(seats.map(p=>p.id));
 const rows=[...online,...(ticketGuestRoster(room)?.guests||[]).filter(g=>!held.has(g.id)).map(g=>({...g,onsite:true}))];
 for(const seat of seats)rows.splice(seat.index,0,{...seat,onsite:true,memberPending:true});
 return rows;
}
function ticketOccupiedCount(room){
 return room?.memberSeats?.length?ticketRosterRows(room).length:ticketGuestRoster(room)?room.occupiedCount:Number(room.confirmedCount??room.eligibleCount??0);
}
function guestEditable(c,room){
 return ticketManagementView(c)&&c.ticketRoomOpen&&room?.code===ticketRoomCode(c)&&ticketGuestRoster(room)?.canEdit===true;
}
function canAddMember(c,room){
 return ticketManagementView(c)&&c.ticketRoomOpen&&c.roomManageOpen&&room?.code===ticketRoomCode(c)&&
  room?.registeredOnsiteV1===true&&room.phase==='waiting'&&!room.drawId&&Number.isSafeInteger(room.rosterRevision);
}
function memberForm(c,room,pending){
 if(!canAddMember(c,room))return '';
 const result=c.memberSearch?.room===room?c.memberSearch:null;
 const list=result?.players.map((p,i)=>`<div class="panel"><b>${esc(p.name)}</b>
  <div class="hint">玩家 ID ${esc(p.playerId||'未設定')} ｜ 遊戲 ID ${esc(p.gameId||'未設定')}</div>
  <button class="btn btn-ghost" type="button" data-action="commerce-ticket-member-hold" data-id="${i}" ${pending?'disabled':''}>先加入正取</button>
  <button class="btn btn-primary" type="button" data-action="commerce-ticket-member-confirm" data-id="${i}" ${pending?'disabled':''}>確認加入正取</button></div>`).join('');
 return `<div class="panel"><div class="panel-title">已註冊玩家現場報名</div>
  <form data-commerce-form="ticket-member-search"><div class="field"><label>玩家 ID、遊戲 ID 或完整本名<input type="search" name="query" required minlength="2" maxlength="60" value="${esc(result?.query||'')}" autocomplete="off"></label></div>
  <button class="btn btn-primary" ${pending?'disabled':''}>搜尋玩家</button></form>
  <p class="hint">先加入正取會占用名額並標示「（現場）」。核對帳號後，也可以直接確認加入正取。</p>
  <div data-member-results>${result?list||'<p role="status">查無符合的玩家，請核對完整資料。</p>':''}</div></div>`;
}
function memberSeatActions(c,room,player,pending){
 if(!player.memberPending||!canAddMember(c,room))return '';
 return `<div class="hint">玩家 ID ${esc(player.playerId||'未設定')} ｜ 遊戲 ID ${esc(player.gameId||'未設定')}</div>
  <button type="button" class="btn btn-primary btn-sm" data-action="commerce-ticket-member-link" data-id="${esc(player.id)}" ${pending?'disabled':''}>確認帳號</button>
  <button type="button" class="btn btn-ghost btn-sm" data-action="commerce-ticket-member-drop" data-id="${esc(player.id)}" ${pending?'disabled':''}>移除</button>`;
}
function guestForm(c,room,pending){
 const g=ticketGuestRoster(room);
 if(!g)return '';
 const draft=c.guestDraft?.code===room.code&&c.guestDraft.roomId===room.roomId?c.guestDraft.names:'';
 return `<div class="panel"><div class="panel-title">現場新增選手</div><p class="hint">每行輸入一位選手名稱，剩餘名額：${g.remaining} 人。${g.maxAdd>g.remaining?'含可預留擴充券，本批最多 '+g.maxAdd+' 人。':''}未綁定帳號的選手可參賽，不獲得帳號積分。</p>${g.canEdit?`<form data-commerce-form="ticket-guest-add"><label>選手名稱<textarea name="names" rows="5" required maxlength="19400" placeholder="每行一位選手">${esc(draft||'')}</textarea></label><button class="btn btn-primary" ${pending||g.maxAdd===0?'disabled':''}>新增現場選手</button></form>`:'<p class="hint">目前名單已鎖定，僅供查看。</p>'}</div>`;
}
function ticketPeoplePanel(c,room,pending,drawPanel,delegate){
 const roster=ticketRosterRows(room),capacity=Number(room.capacity||0);
 const section=c.peopleSection||'confirmed';
 const eligible=roster.filter(player=>!player.memberPending);
 const nav=[['confirmed','正取',roster.length],['pending','待報到',0],['checked','有效參賽',room.eligibleCount??eligible.length],['waitlist','備取／抽籤',null],['tools','新增／同步',null],['bracket','賽事編排',null],['staff','工作人員與裁判設定',null]];
 const subnav=peopleCategoryNav(nav,section,"",true);
 const rows=roster.map((player,i)=>`<tr><td class="people-col-index">${String(i+1).padStart(2,'0')}</td><td class="rank-name people-col-name">${esc(player.name)}</td><td class="people-col-source"><span class="badge badge-neon">${player.onsite?'現場新增':'線上報名'}</span></td><td class="people-col-checkin"><span class="badge badge-metal">${player.onsite?'已報到':'免報到'}</span></td><td class="people-col-actions">${player.memberPending?memberSeatActions(c,room,player,pending):`<details class="people-more-menu"><summary aria-label="${esc(player.name)}的更多操作">⋯</summary><div class="people-more-popover"><div class="people-more-meta">${player.onsite?'現場新增':'線上報名'}</div>${player.onsite&&ticketGuestRoster(room)?.canEdit?`<button type="button" class="btn btn-danger btn-sm" data-action="commerce-ticket-guest-remove" data-id="${esc(player.id)}" ${pending?'disabled':''}>移除選手</button>`:!player.onsite&&room.phase==='waiting'&&player.registrationId?`<button type="button" class="btn btn-danger btn-sm" data-action="commerce-ticket-remove" data-id="${esc(player.registrationId)}" ${pending?'disabled':''}>移除選手</button>`:'<span class="hint">賽事已開賽，名單僅供查看</span>'}</div></details>`}</td></tr>`).join('');
 const rosterPanel=`<div class="panel"><div class="panel-title">正取選手（${roster.length} / ${capacity}）</div>${roster.length?`<div class="table-scroll people-roster-scroll"><table class="rank-table people-roster-table"><thead><tr><th>#</th><th>姓名</th><th>來源</th><th>報到</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty-state">目前沒有已報名的選手。</div>'}</div>`;
 const tools=window.BXHRosterView?.controls({contextKey:currentAuthUid()+':'+room.code,section,enabled:section==='confirmed'})||'';
 const checked=`<div class="panel"><div class="panel-title">有效參賽（${room.eligibleCount??eligible.length}）</div>
  ${Number(room.eligibleCount??eligible.length)===eligible.length?eligible.map((p,i)=>`<div class="btn-row"><span class="hint">${i+1}</span><strong>${esc(p.name)}</strong></div>`).join('')||'<div class="empty-state">目前沒有可出賽選手。</div>':'<p class="hint">以雲端可出賽人數為準，請同步最新正取名單。</p>'}</div>`;
 const panels={checked,confirmed:rosterPanel,pending:'<div class="panel"><div class="panel-title">待報到（0）</div><div class="empty-state">此 PTN 房間目前設定為免報到；線上報名成功即列入正取。</div></div>',waitlist:'<div class="panel"><div class="panel-title">備取／現場抽籤</div><div class="empty-state">這間 PTN 房尚未啟用備取與現場抽籤。</div></div>',tools:`${memberForm(c,room,pending)}${guestForm(c,room,pending)}<div class="panel"><div class="panel-title">線上名單同步</div><p class="hint">線上報名會更新正取名單。可手動重新讀取最新房間資料。</p><button type="button" class="btn btn-primary" data-action="commerce-ticket-refresh" ${pending?'disabled':''}>同步最新正取名單</button>${ticketGuestRoster(room)?'':'<p class="hint">積分賽選手須以帳號報名；目前不提供無帳號的現場新增。</p>'}</div>`,staff:delegate||'<div class="panel"><div class="panel-title">工作人員</div><p>目前沒有指定房間代理人。</p></div>',bracket:drawPanel};
 return `<section class="people-management-page"><div class="people-page-heading"><h2>人員管理</h2></div>${subnav}<div id="people-roster-view">${section==='confirmed'?roomExpansionPanel(c,room,pending):''}${tools}${panels[section]||rosterPanel}</div></section>`;
}
function ticketSettingsPage(c,room,pending,delegate,status){
 const waiting=room.phase==='waiting';
 const localTime=key=>{
  const time=new Date(room[key]+8*3600000);
  return Number.isSafeInteger(room[key])&&room[key]>0&&Number.isFinite(time.getTime())?time.toISOString().slice(0,16):'';
 };
 const scheduleEditable=waiting&&['startAt','registrationOpenAt','registrationCloseAt'].every(key=>localTime(key));
 const roomKey=room.code+':'+(room.roomId||'');
 const open=captureSettingsLayoutOpen(roomKey);
 const sections=[
  ['basic','01','活動資訊','活動資訊','名稱、日期、時間與場地'],
  ['battle','02','對戰','對戰架構','對戰形式、賽制與裁判台'],
  ['registration','03','報名','線上報名設定','組別、名額、費用與發布狀態']
 ];
 const section=(i,body)=>{
  const [key,num,,title,description]=sections[i];
  return settingsLayoutSectionStart(key,num,title,description,open)+body+'</div></details>';
 };
 const locked=(label,value)=>`<label class="field">${label}<input disabled value="${esc(value??'未開放')}"></label>`;
 const lockedChoices=(label,choices,selected)=>`<div class="field"><label>${label}</label><div class="settings-choice-row">${choices.map(choice=>`<button type="button" disabled aria-pressed="${choice===selected}" class="btn ${choice===selected?'btn-primary':'btn-ghost'}">${choice}</button>`).join('')}</div></div>`;
 const timeField=(name,label,type,value)=>{
  const displayValue=scheduleEditable?(c.scheduleDraft?.[name]??value):value;
  const editable=scheduleEditable&&!pending;
  const precision=editable&&type!=='date'?' data-minute-precision="true"':'';
  return `<label class="field">${label}<span class="review-native-picker"><input name="${name}" type="${editable?type:'text'}" value="${esc(editable?displayValue:displayValue.replace('T',' '))}"${precision} ${editable?'form="ptn-settings-schedule" required':'disabled'}></span></label>`;
 };
 const lobbyKnown=typeof room.lobbyListed==='boolean';
 const lobbyEditable=waiting&&lobbyKnown&&window.BXH_LOBBY_LISTING_V1===true;
 const lobby=`<div class="field"><label>大廳顯示</label><div class="settings-choice-row">${[true,false].map(listed=>{
  const selected=lobbyKnown&&room.lobbyListed===listed;
  return `<form data-commerce-form="ticket-lobby-listing"><input type="hidden" name="lobbyListed" value="${listed}"><button class="btn btn-sm ${selected?'btn-primary':'btn-ghost'}" aria-pressed="${selected}" ${!lobbyEditable||pending?'disabled':''}>${listed?'ON':'OFF'}</button></form>`;
 }).join('')}</div></div>`;
 const start=localTime('startAt');
 const basic=`${lobby}${lockedChoices('賽事類型',['一般賽事','積分賽事'],room.ladderMode==='general'?'一般賽事':'積分賽事')}
  <div class="settings-basic-stack">${locked('賽事名稱',room.name)}
  ${timeField('startDate','活動日期','date',start.slice(0,10))}
  <div class="review-two-col ptn-time-pair">${timeField('startTime','開賽時間','time',start.slice(11))}<label class="field">報到時間<span class="review-native-picker"><input type="text" disabled value="免報到"></span></label></div>
  ${lockedChoices('報到規則',['需要報到','免報到'],'免報到')}
  <div class="venue-settings-grid">${locked('場地／店家名稱',room.location||'未設定')}${locked('活動地址')}${locked('Google Maps 連結（選填）')}</div>
  ${lockedChoices('玩家端導航',['顯示導航按鈕'])}</div>`;
 const validStations=Number.isInteger(room.stations)&&room.stations>=1&&room.stations<=12;
 const control=ticketCourtControl(room),stationsEditable=validStations&&(waiting||control);
 const stationCount=control?.targetCount??room.stations;
 const stationField=stationsEditable?`<form data-commerce-form="ticket-stations">
  ${input('stations','裁判台／戰鬥台數量（請確認）',c.stationDraft??stationCount,'number','min="1" max="12" step="1" required'+(pending?' disabled':''))}
  <button class="btn btn-primary btn-sm" ${pending?'disabled':''}>儲存裁判台數量</button></form>`:locked('裁判台／戰鬥台數量（請確認）',validStations?room.stations:'待確認');
 const fixedSelect=(label,options)=>`<label class="field">${label}<select disabled>${options.map(option=>`<option>${option}</option>`).join('')}</select></label>`;
 const battle=`<div class="settings-match-grid settings-match-grid-single"><div>
  ${fixedSelect('對戰形式',['個人戰','團體戰'])}${fixedSelect('賽事制度',['單淘汰賽','雙敗制','單循環賽'])}${fixedSelect('戰鬥規則',['標準規則','附魔之戰'])}
  <div class="field settings-station-highlight review-station-compact">${stationField}
  <p class="hint">目前裁判台：${validStations?room.stations:'待確認'} 台${control&&stationCount!==room.stations?'（目標 '+Number(stationCount)+' 台，等待退場）':''}</p>
  ${control?'<p class="hint">已指派賽事的台須完成或退場後才會移除。</p>':''}</div>
  ${locked('四強敗者加賽季軍賽')}</div></div>`;
 const registration=`<div class="settings-integrated-registration">
  <div class="review-two-col">${lockedChoices('參賽名稱顯示',['本名','遊戲 ID'])}${lockedChoices('活動組別',['公開組','兒童組'])}</div>
  <div class="review-two-col">${timeField('registrationOpenAt','報名開放時間','datetime-local',localTime('registrationOpenAt'))}
  ${timeField('registrationCloseAt','報名截止時間','datetime-local',localTime('registrationCloseAt'))}</div>
  <div class="review-two-col">${locked('正取人數上限',room.capacity)}${locked('備取人數上限（選填）')}</div>
  <div class="review-two-col">${locked('報名費（元，選填）')}${locked('賽事公版')}</div>
  ${locked('活動說明（選填）')}${lockedChoices('發布設定',['公開顯示','不公開顯示','將賽事標記為取消'])}
  <p class="hint">報名狀態：${esc(status)}</p></div>`;
 return `<section class="settings-compact-page ptn-room-settings" data-settings-layout-room="${esc(roomKey)}">
  <div class="settings-toolbar"><div class="settings-toolbar-heading"><div class="settings-page-title">賽事設定</div></div><div class="btn-row settings-toolbar-actions">
  <button type="button" class="btn btn-ghost btn-sm ai-create-assist-btn" disabled>AI協助</button></div></div>
  ${settingsCategoryNav()}
  <p class="hint">合作房使用啟動券規格。灰色欄位不可變更，時間與裁判台數量分別儲存。</p>
  ${section(0,basic)}${section(1,battle)}${section(2,registration)}${delegate}
  ${settingsShareTools(room.code,'cloud-admin-copy-code')}
  ${scheduleEditable?'<form id="ptn-settings-schedule" data-commerce-form="ticket-schedule"></form>':''}
  <div class="settings-save-bar"><div><strong>${waiting?'報名與開賽時間':'報名與開賽時間已鎖定'}</strong><span>${scheduleEditable?'時間以台灣時間儲存':waiting?'房間時間資料待確認':'開賽後不能調整報名時間。'}</span></div>
  <button class="btn btn-primary" form="ptn-settings-schedule" ${scheduleEditable&&!pending?'':'disabled'}>儲存賽事時間</button>
  <button type="button" class="btn btn-ghost" disabled>更新並重新發布</button></div></section>`;
}
function ticketHostManagementPanel(c,room,pending,tab){
 if(tab==='bracket')return notices(c)+ticketBracketPanel(room,pending);
 const now=Date.now(),status=room.phase!=='waiting'?'報名已關閉':room.registrationEnabled===false?'已關閉':room.registrationOpenAt>now?'尚未開放':room.registrationCloseAt<=now?'報名已截止':'報名中';
 const roster=ticketRosterRows(room);
 const count=ticketOccupiedCount(room),capacity=Number(room.capacity||0);
 const waiting=room.phase==='waiting';
 const rosterAction=player=>{
  if(!waiting)return '';
  if(player.memberPending)return memberSeatActions(c,room,player,pending);
  const action=player.onsite?'commerce-ticket-guest-remove':'commerce-ticket-remove';
  const id=player.onsite?(ticketGuestRoster(room)?.canEdit&&player.id):player.registrationId;
  return id?`<button type="button" class="btn btn-ghost btn-sm" data-action="${action}" data-id="${esc(id)}" ${pending?'disabled':''}>移除</button>`:'';
 };
 const source=player=>player.onsite?'現場新增':'線上報名';
 const mobile=tab==='registrations'?roster.map(player=>window.BXHRegistrationMobileCard(player.name,player.gameId&&player.gameId!==player.name?player.gameId:'',
  [['來源',source(player)]],rosterAction(player))).join(''):'';
 const table=roster.map((player,i)=>`<tr><td>${String(i+1).padStart(2,'0')}</td><td>${esc(player.name)}</td><td>${source(player)}</td>${waiting?`<td>${rosterAction(player)||'—'}</td>`:''}</tr>`).join('');
 const rosterPanel=tab==='registrations'?registrationListPanel('正取名單',count,
  roster.length?`<div class="registration-desktop-table"><div class="table-scroll admin-registration-scroll"><table class="data-table admin-registration-table"><thead><tr><th>#</th><th>選手</th><th>來源</th>${waiting?'<th>操作</th>':''}</tr></thead><tbody>${table}</tbody></table></div></div>`:'<div class="registration-desktop-table empty-state">目前沒有已報名的選手。</div>',
  `<div class="registration-mobile-list">${mobile||'<div class="registration-mobile-empty">目前沒有已報名的選手。</div>'}</div>`):'';
 const registrationPanel=`<div class="panel"><div class="panel-title">報名資訊</div><div class="grid grid-3"><div class="stat-box"><div class="label">報名狀態</div><div class="value small">${esc(status)}</div></div><div class="stat-box"><div class="label">正取</div><div class="value small">${count} / ${capacity}</div></div><div class="stat-box"><div class="label">抽籤</div><div class="value small">${room.drawId?room.drawReady===false?'需重抽':'已完成':'尚未抽籤'}</div></div></div><p class="hint">報名開放：${date(room.registrationOpenAt)}<br>報名截止：${date(room.registrationCloseAt)}（台灣時間）</p>${status==='報名已截止'&&room.phase==='waiting'?'<div class="banner warn">報名已截止；請至「賽事設定」調整時間後再請玩家報名。</div>':''}</div>`;
 const drawPanel=`<div class="panel"><div class="panel-title">抽籤與開賽</div><p class="hint">可出賽 ${Number(room.eligibleCount||0)} 人｜${room.drawId?(room.drawReady===false?'名單已變更，請重新抽籤':'已抽籤'):'尚未抽籤'}</p>${room.ticketStatus==='consumed'?'<div class="banner">啟動券已扣用。</div>':room.ticketStatus==='reserved'?'<div class="banner">啟動券已綁定，正式開賽時扣用。</div>':''}${room.phase==='waiting'?`<div class="btn-row"><button class="btn btn-ghost" data-action="commerce-ticket-draw" ${pending||room.eligibleCount<2?'disabled':''}>${room.drawId?'重新抽籤':'抽籤'}</button><button class="btn btn-primary" data-action="commerce-ticket-start" ${pending||!room.drawId||room.drawReady===false||room.eligibleCount<2?'disabled':''}>正式開賽並扣券</button></div>`:'<p class="hint">此賽事已離開候賽階段。</p>'}${ticketForfeitPanel(room,pending)}</div>`;
 const delegate=room.canAssignDelegate?`<div class="panel"><div class="panel-title">房間代理人（最多一名）</div><p>目前代理人：${room.delegateUid?`${esc(room.delegateName||'未設定姓名')}（${esc(room.delegateGameId||'未設定遊戲 ID')}）`:'尚未指定'}</p><form data-commerce-form="ticket-delegate-search">${input('query','搜尋本名或遊戲 ID','','text','minlength="2" maxlength="80" required')}<button class="btn btn-primary" ${pending?'disabled':''}>搜尋帳號</button></form>${c.delegateSearch?.code===room.code?`<p>搜尋「${esc(c.delegateSearch.query)}」：${c.delegateSearch.players.length} 筆結果</p><ul>${c.delegateSearch.players.map((player,i)=>`<li>${esc(player.name)}（${esc(player.gameId||'未設定遊戲 ID')}） <button type="button" class="btn btn-ghost" data-action="commerce-ticket-select-delegate" data-id="${i}" ${pending?'disabled':''}>選為代理人</button></li>`).join('')}</ul>`:''}${room.delegateUid?`<button class="btn btn-ghost" data-action="commerce-ticket-revoke-delegate" ${pending?'disabled':''}>撤銷代理權</button>`:''}</div>`:room.delegateUid?`<div class="panel"><div class="panel-title">房間代理人</div><p>${esc(room.delegateName||'未設定姓名')}（${esc(room.delegateGameId||'未設定遊戲 ID')}）</p></div>`:'';
 const operations=tab==='operations'?window.BXHTournamentOperations.renderTournamentOperationsPage(room,pending):'';
 const content=tab==='settings'?ticketSettingsPage(c,room,pending,delegate,status):tab==='people'?ticketPeoplePanel(c,room,pending,drawPanel,delegate):tab==='registrations'?`${waiting?registrationPanel:'<div class="banner warn"><span>報名管理已鎖定，名單僅供查看。</span></div>'}${rosterPanel}${waiting?drawPanel:ticketForfeitPanel(room,pending)}`:tab==='live'?ticketLivePanel(room):tab==='referee'?ticketRefereePanel(room,pending):operations;
 const retry=c.error&&tab!=='live'?'<button class="btn btn-ghost btn-sm" data-action="commerce-ticket-refresh">重新整理房間</button>':'';
 const quickNav=tab==='referee'?window.BXHSharedTicketBracket?.backToBracket?.()||'':'';
 return quickNav+`<section class="commerce commerce-ptn-management">${notices(tab==='referee'&&ticketFinalStage(room)?{...c,success:''}:c)}${retry}${c.loading?'<p role="status">正在讀取房間資料……</p>':''}${content}</section>`;
}
function syncTicketHostSeatListener(c,room,tab){
 const watch=room.refereeSeatControl?.version===1||room.phase==='live'||ticketFinalStage(room);
 const key=tab==='referee'&&watch&&!c.refereeSession?room.code+':'+room.roomId:null;
 if(c.refereeHostListener?.key!==key){
  c.refereeHostListener?.unsubscribe?.();c.refereeHostListener=null;
  if(!key)return;
  const listener={key};c.refereeHostListener=listener;
  const current=()=>c===context()&&c.refereeHostListener===listener&&c.ticketRoom?.code===room.code&&c.ticketRoom?.roomId===room.roomId;
  function receive(snapshot,version){
   if(!current()||Number(version)<Number(c.ticketRoom.updatedAt||0))return;
   const result=publicTicketResult(room,snapshot);
   if(result){
    if(listener.result&&Number(version)<=listener.version)return;
    listener.version=Number(version);listener.result=result;
    render();
    if(c.ticketRoom.phase==='done'||c.busy||c.loading)return;
   }else if(!c.ticketRoom.refereeSeatControl||c.busy||c.loading||Number(version)<=Number(c.ticketRoom.updatedAt||0))return;
   void load('ticket-room-state',false,true);
  }
  listener.unsubscribe=window.cloudSync?.subscribePublic?.(room.code,receive);
  // A final score can be acknowledged before either room projection catches up.
  // Retry only reads and stop on navigation, settlement or a new room generation.
  listener.follow=attempt=>{
   if(!current()||listener.result||c.ticketRoom.phase==='done'||attempt>=5)return;
   const delay=[1200,2500,5000,10000,15000][attempt];
   setTimeout(async()=>{
    if(!current()||listener.result||c.ticketRoom.phase==='done')return;
    if(!c.busy&&!c.loading){
     try{
      const doc=await window.cloudSync?.getPublicTournamentFull?.(room.code);
      if(doc&&publicTicketResult(room,doc.parsedData))receive(doc.parsedData,doc.updatedAt);
     }catch{/* A later snapshot or the next read can still confirm settlement. */}
     if(current()&&!listener.result&&!c.busy&&!c.loading)await load('ticket-room-state',false,true);
    }
    listener.follow(attempt+1);
   },delay);
  };
 }
 const listener=c.refereeHostListener;
 if(listener&&!listener.following&&room.phase!=='done'&&ticketFinalStage(room)){
  listener.following=true;listener.follow(0);
 }
}
function ticketManagedTab(tab){
 const c=context();
 if(!c.roomManageOpen||!ticketManagementView(c)||!['registrations','settings','people','live','bracket','referee','operations'].includes(tab))return null;
 schedule('ticket-room-state',c.ticketRoom===null);
 const room=c.ticketRoom;
  if(room?.ok!==true||room.code!==c.ownedPtn.code)return `<section class="panel commerce"><button type="button" class="btn btn-ghost" data-action="commerce-ticket-back">← 返回賽事管理／切換房間</button><h2>管理房間</h2>${notices(c)}<p role="status">${c.loading?'正在驗證票券房管理權限並讀取賽事……':'房間尚未通過管理權限驗證，請重新整理或返回賽事管理。'}</p><button type="button" class="btn btn-ghost" data-action="commerce-ticket-refresh" ${c.loading?'disabled':''}>重新整理房間</button></section>`;
 syncTicketHostSeatListener(c,room,tab);
 if(tab==='people'&&expansionAvailable(room)&&(c.peopleSection||'confirmed')==='confirmed')schedule('my-expansion-balance',c.expansionBalance==null);
 const pending=c.loading||c.busy||!!c.pending;
 const result=tab==='referee'&&c.refereeHostListener?.result;
 return ticketHostManagementPanel(c,result?{...room,...result}:room,pending,tab);
}
async function openPtnManagement(code,manual=false,archive=false){
 const c=context();
 if(!canManagePtn()||!inManagement()||!isPtnCode(code)||c.busy||c.loading)return;
 enter('ticket-manage');
 c.ownedPtn={code,...(manual?{manual:true}:{})};c.ptnArchiveEntry=archive;
 c.ticketRoom=null;c.ticketRoomOpen=true;c.roomManageOpen=true;c.roomEntryPending=true;
 c.scheduleDraft=null;c.stationDraft=null;c.delegateSearch=null;c.peopleSection='confirmed';c.error='';c.success='';
 const room=await load('ticket-room-state');
 return room?.ok===true&&room.code===code;
}
function ticketModeField(mode){
 return `<label>賽事類型<select name="ladderMode"><option value="ranked" ${mode!=='general'?'selected':''}>積分賽事</option><option value="general" ${mode==='general'?'selected':''}>一般賽事（不派天梯積分）</option></select></label>`;
}
function ticketRoomPanel(c){
 const back=`<button class="btn btn-ghost" data-action="commerce-ticket-back">${ticketManagementView(c)?'返回賽事管理':ticketCreationView(c)?'返回選券':'返回我的啟動券'}</button>`;
 const pending=c.loading||c.busy||!!c.pending;
 if(c.ticketDraft){
  const {ticket,...v}=c.ticketDraft;
  const time=(key,label)=>input(key,label,v[key],'datetime-local','data-minute-precision="true" required');
  return `<section class="panel commerce">${back}<h2>選券建房</h2>${notices(c)}<p>${ptnCreation(c)?'建立時自動產生 PTN 房號':'房號 '+esc(pilotCode())}｜正取上限 ${Number(ticket.capacity)} 人</p><form data-commerce-form="ticket-room">${ptnCreation(c)&&ticketSaleMode()?ticketModeField(v.ladderMode):''}${input('name','賽事名稱',v.name,'text','maxlength="80" required')}${input('location','場地',v.location,'text','maxlength="160"')}${input('stations','裁判台數',v.stations||1,'number','min="1" max="12" step="1" required')}${time('registrationOpenAt','報名開放（台灣時間）')}${time('registrationCloseAt','報名截止（台灣時間）')}${time('startAt','預定開賽（台灣時間）')}${window.BXH_LOBBY_LISTING_V1===true?`<label>大廳顯示<select name="lobbyListed"><option value="true" ${v.lobbyListed!=='false'?'selected':''}>ON</option><option value="false" ${v.lobbyListed==='false'?'selected':''}>OFF</option></select></label><p class="hint">只影響大廳顯示，不改變報名或房號查詢。</p>`:''}<button class="btn btn-primary" ${pending?'disabled':''}>建立房間並綁券</button></form></section>`;
 }
 const room=c.ticketRoom;
 if(room&&ticketManagementView(c)&&c.roomManageOpen)return ticketHostManagementPanel(c,room,pending,'registrations');
 return `<section class="commerce commerce-ptn-management"><div class="panel-title">${back}<button class="btn btn-ghost btn-sm" data-action="commerce-ticket-refresh" ${c.loading?'disabled':''}>重新整理賽事</button></div>${notices(c)}${c.loading?'<div class="panel" role="status">正在驗證票券房管理權限並讀取賽事……</div>':''}${room?`<div class="panel"><div class="ptn-room-card-heading"><h2>${esc(room.name)}</h2><span class="badge ${room.phase==='live'?'badge-neon':'badge-metal'}">${room.phase==='waiting'?'等待開賽':room.phase==='live'?'比賽中':room.phase==='done'?'已結束':'賽事狀態待確認'}</span></div><div class="grid grid-3"><div class="stat-box"><div class="label">房號</div><div class="value small">${esc(room.code)}</div></div><div class="stat-box"><div class="label">正取</div><div class="value small">${ticketOccupiedCount(room)} / ${Number(room.capacity||0)} 人</div></div><div class="stat-box"><div class="label">場地</div><div class="value small">${esc(room.location||'未設定')}</div></div></div>${room.ticketStatus==='consumed'?'<div class="banner">已扣用 1 張啟動券</div>':room.ticketStatus==='reserved'?'<div class="banner">已綁定啟動券，開賽時扣用。</div>':''}<p class="hint">可出賽 ${Number(room.eligibleCount||0)} 人｜${room.drawId?(room.drawReady===false?'名單已變更，請重新抽籤':'已抽籤'):'尚未抽籤'}</p></div>${!ticketManagementView(c)&&room.phase==='waiting'?`<div class="panel"><div class="panel-title">抽籤與開賽</div><div class="btn-row"><button class="btn btn-ghost" data-action="commerce-ticket-draw" ${pending||room.eligibleCount<2?'disabled':''}>${room.drawId?'重新抽籤':'抽籤'}</button><button class="btn btn-primary" data-action="commerce-ticket-start" ${pending||!room.drawId||room.drawReady===false||room.eligibleCount<2?'disabled':''}>正式開賽並扣券</button></div>${room.participants?.length?`<details><summary>管理參賽名單（${room.participants.length} 人）</summary><ul>${room.participants.map(player=>`<li>${esc(player.name)} <button type="button" class="btn btn-ghost" data-action="commerce-ticket-remove" data-id="${esc(player.registrationId)}" ${pending?'disabled':''}>移除</button></li>`).join('')}</ul></details>`:''}</div>`:''}${!ticketManagementView(c)?ticketForfeitPanel(room,pending):''}`:''}</section>`;
}
function ticketManagementContext(){
 const c=context();
 if(!ticketManagementView(c))return null;
 const room=c.ticketRoom;
 return room?.ok===true&&room.code===ticketRoomCode(c)
  ?{code:room.code,phase:c.refereeHostListener?.key===room.code+':'+room.roomId&&c.refereeHostListener.result?'done':room.phase,verified:true}
  :{code:c.ownedPtn.code,verified:false};
}

async function discoverOwnedPtn(){
 const c=context();
 if(!currentAuthUid()||!canSeeTickets()||!inManagement()||c.ownedPtn?.loading)return;
 const loading={loading:true};
 c.ownedPtn=loading;
 try{
  const result=await call({action:'ticket-ptn-status'});
  if(c===context()&&c.ownedPtn===loading)c.ownedPtn={code:isPtnCode(result.code)?result.code:null};
 }catch(error){
  if(c===context()&&c.ownedPtn===loading){
   const message=String(error?.message||'');
   const failed=!message.includes('permission-denied')||message.includes('app-check-unavailable');
   c.ownedPtn={failed,error:failed?ticketRoomReadError(error):''};
  }
 }finally{
  if(c===context()&&canSeeTickets()&&inManagement())render();
 }
}
function ptnRoomCodes(c){
 return [...new Set([c.ownedPtn?.code,...(c.tickets||[]).map(ticket=>ticket.boundRoomCode)].filter(isPtnCode))];
}
async function loadPtnRoomCards(){
 const c=context();
 if(c.ptnRoomCardLoading||!canSeeTickets()||!inManagement()||c.roomEntryPending)return;
 const codes=ptnRoomCodes(c).slice(0,c.ptnRoomLimit).filter(code=>!c.ptnRoomCards[code]);
 if(!codes.length)return;
 c.ptnRoomCardLoading=true;
 codes.forEach(code=>{c.ptnRoomCards[code]={loading:true};});
 render();
 const results=await Promise.allSettled(codes.map(code=>call({action:'ticket-room-state',code})));
 if(c!==context())return;
 results.forEach((result,i)=>{
  const code=codes[i];
  c.ptnRoomCards[code]=result.status==='fulfilled'&&result.value?.code===code
   ?{room:result.value}:{error:true};
 });
 c.ptnRoomCardLoading=false;
 if(inManagement()&&!c.roomEntryPending)render();
}
function schedulePtnRoomCards(c){
 if(c.tickets===null||c.ptnRoomCardScheduled||c.ptnRoomCardLoading||!canSeeTickets()||!inManagement()||!ptnRoomCodes(c).slice(0,c.ptnRoomLimit).some(code=>!c.ptnRoomCards[code]))return;
 c.ptnRoomCardScheduled=true;
 setTimeout(()=>{
  c.ptnRoomCardScheduled=false;
  if(c===context())void loadPtnRoomCards();
 },0);
}
function ptnRoomCard(code,c){
 const snapshot=c.ptnRoomCards[code],room=snapshot?.room;
 const capacity=Number(room?.capacity||c.tickets?.find(ticket=>ticket.boundRoomCode===code)?.capacity||0);
 const count=room?.memberSeats?.length?ticketOccupiedCount(room):ticketGuestRoster(room)?room.occupiedCount:Number.isSafeInteger(room?.confirmedCount)?room.confirmedCount:Number.isSafeInteger(room?.eligibleCount)?room.eligibleCount:null;
 const phase=room?.phase==='live'?'進行中':room?.phase==='done'?'已結束':room?.phase==='cancelled'?'已取消':room?.phase==='waiting'?'尚未開始':snapshot?.error?'資料待確認':'讀取中';
 const registration=room?.phase==='waiting'?(room.registrationEnabled===false?'報名已關閉':room.registrationOpenAt>Date.now()?'即將開放':room.registrationCloseAt<=Date.now()?'報名已關閉':'報名中'):'報名已關閉';
 return `<div class="panel tournament-management-card ptn-room-card" style="margin:0;">
  <div class="ptn-room-card-heading"><strong>${esc(room?.name||'票券賽事')}</strong><span class="badge ${room?.phase==='live'?'badge-neon':'badge-metal'}">${esc(phase)}</span></div>
  <div class="hint" style="margin-top:6px;overflow-wrap:anywhere;">房號 ${esc(code)}${room?.location?'｜'+esc(room.location):''}</div>
  <div class="hint" style="margin-top:6px;">正取 ${count===null?'—':count}${capacity?' / '+capacity:''} 人｜${room?esc(registration):'資料讀取中'}</div>
  ${snapshot?.error?'<div class="hint" role="status">房間摘要暫時無法讀取，仍可進入房間重試。</div>':''}
  <div class="btn-row" style="margin-top:10px;"><button type="button" class="btn btn-primary btn-sm" data-action="commerce-open-ticket-room" data-id="${esc(code)}">進入管理</button></div>
 </div>`;
}
function partnerCodeEntry(){
 const c=context();
 const manage=canManagePtn()?`<details class="panel"><summary>依房號接管合作房</summary><form data-commerce-form="ticket-open-code">${input('code','合作房房號',c.ptnCodeDraft||'','text','placeholder="PTN-XXXXXX" maxlength="10" required')}<button class="btn btn-ghost">進入管理</button></form></details>`:'';
 return manage+ticketRefereeSupportPanel(true);
}
function leavePtnManagement(){
 const c=context();
 if(c.view==='ticket-manage')enter('management');
}
function ownedTicketRoomCard(){
 if(!canManagePtn()||!inManagement()||!currentAuthUid())return '';
 const c=context();
  if(!c.ownedPtn&&canSeeTickets()){
  setTimeout(()=>{if(c===context()&&!c.ownedPtn)void discoverOwnedPtn();},0);
 }
  if(canSeeTickets())schedule('my-tickets',c.tickets===null);
  if(canSeeTickets())schedulePtnRoomCards(c);
  const rooms=ptnRoomCodes(c);
  return `<section class="panel ptn-room-management"><div class="panel-title"><span>PTN 合作賽事管理</span>${canSeeTickets()?`<button type="button" class="btn btn-ghost btn-sm" data-action="commerce-refresh-ptn-rooms">重新整理</button>`:''}</div><div class="hint">每次顯示最多 5 間房間；選擇小卡即可進入管理。</div>${c.ownedPtn?.failed?`<p role="alert">${esc(c.ownedPtn.error)}</p><button class="btn btn-ghost" data-action="commerce-refresh-owned-ptn">重新查詢</button>`:''}${rooms.length?`<div class="ptn-room-cards">${rooms.slice(0,c.ptnRoomLimit).map(code=>ptnRoomCard(code,c)).join('')}</div>${rooms.length>c.ptnRoomLimit?`<button type="button" class="btn btn-ghost" data-action="commerce-more-ptn-rooms">再載入 5 間</button>`:''}`:c.tickets===null||c.ownedPtn?.loading?'<p role="status">正在讀取房間……</p>':'<p class="hint">目前沒有已綁券的房間。</p>'}<details class="ptn-room-code-entry"><summary>依房號接管其他 PTN 房間</summary><form data-commerce-form="ticket-open-code">${input('code','代理或最高管理員接管 PTN 房號',c.ptnCodeDraft||'','text','placeholder="PTN-XXXXXX" maxlength="10" required')}<button class="btn btn-ghost">依房號接管</button></form><p class="hint">只有開房者、該房代理人及 BXH 最高管理員可通過管理權限驗證。</p></details></section>`;
}
function ptnStandardManagementPage(renderList){
 if(!canSeeTickets()||!inManagement())return null;
 const c=context();
 if(!['management','ticket-manage'].includes(c.view))enter('management');
 if(typeof renderList!=='function')return null;
 return `${notices(c)}${c.createDraft?'<div class="panel btn-row"><strong>新增賽事草稿</strong><button class="btn btn-ghost btn-sm" data-action="commerce-ptn-draft-open">繼續編輯</button></div>':''}${renderList()}<details class="panel"><summary>受邀賽事</summary><form data-commerce-form="ticket-open-code">${input('code','受邀的 PTN 房號',c.ptnCodeDraft||'','text','placeholder="PTN-XXXXXX" maxlength="10" required')}<button class="btn btn-ghost">進入管理</button></form></details>`;
}
function activatePtnRoomTab(tab){
 if(!canSeeTickets()||!['registrations','settings','people','live','bracket','referee','operations'].includes(tab))return;
 const c=context();if(c.view==='ticket-manage'||!isPtnCode(c.selectedPtnCode)||c.pending||c.busy)return;
 const code=c.selectedPtnCode;enter('ticket-manage');c.ownedPtn={code};c.roomManageOpen=true;c.ticketRoomOpen=true;
}
function ticketCreationPage(){
 const c=context();
 if(ticketManagementView(c)){
  if((ticketSaleMode()||isSuperAdmin())&&!c.roomEntryPending&&inManagement())return null;
  return ticketManagedTab('registrations');
 }
 if(!ticketPilot()||!ticketCreationView(c))return null;
 if(ticketSaleMode()&&c.ptnCreateForm&&!c.ptnCreateFormReady){
  const v=c.ptnCreateForm,time=(key,label)=>input(key,label,v[key],'datetime-local','data-minute-precision="true" required');
  const key='ptn-create-'+currentAuthUid(),open=captureSettingsLayoutOpen(key);
  const block=(id,no,title,desc,fields)=>settingsLayoutSectionStart(id,no,title,desc,open)+fields+'</div></details>';
  return `<section class="settings-compact-page ptn-room-settings" data-settings-layout-room="${esc(key)}">
   <div class="settings-toolbar"><div class="settings-toolbar-heading"><h2 class="settings-page-title">新增賽事</h2></div>
    <button class="btn btn-ghost btn-sm" data-action="commerce-close-ticket-create">返回賽事管理</button></div>
   ${notices(c)}${settingsCategoryNav()}
   <form data-commerce-form="ptn-create-details">
    ${block('basic','01','活動資訊','名稱、日期、時間與場地',`<div class="settings-basic-stack">
      ${ticketModeField(v.ladderMode)}
      ${window.BXH_LOBBY_LISTING_V1===true?`<label>大廳顯示<select name="lobbyListed"><option value="true" ${v.lobbyListed!=='false'?'selected':''}>ON</option><option value="false" ${v.lobbyListed==='false'?'selected':''}>OFF</option></select></label>`:''}
      ${input('name','賽事名稱',v.name,'text','maxlength="80" required')}${time('startAt','預定開賽（台灣時間）')}${input('location','場地',v.location,'text','maxlength="160"')}</div>`)}
    ${block('battle','02','對戰架構','對戰形式、賽制與裁判台',`<p class="hint">個人戰｜單淘汰賽｜免報到</p><div class="field settings-station-highlight review-station-compact">${input('stations','裁判台數',v.stations||1,'number','min="1" max="12" step="1" required')}</div>`)}
    ${block('registration','03','線上報名設定','名額依下一步選擇的啟動券決定',`<div class="review-two-col">${time('registrationOpenAt','報名開放（台灣時間）')}${time('registrationCloseAt','報名截止（台灣時間）')}</div>`)}
    <div class="settings-save-bar"><div><strong>合作房</strong><span>草稿僅保留於本次登入的目前分頁，不綁定啟動券。</span></div>
    <button type="button" class="btn btn-ghost" data-action="commerce-ptn-draft-save">暫存草稿</button>
    <button class="btn btn-primary" ${c.busy||c.pending?'disabled':''}>下一步｜確認啟動券</button></div></form></section>`;
 }
 if(c.ticketRoomOpen){
  schedule('ticket-room-state',!c.ticketDraft&&c.ticketRoom===null);
  return ticketRoomPanel(c);
 }
 const ptn=ptnCreation(c);
 if(ptn&&!c.ptnStatus)schedule('ticket-ptn-status',true);
 else schedule('my-tickets',c.tickets===null);
 const bound=ptn?isPtnCode(c.ptnStatus?.code):c.tickets?.some(ticket=>ticket.boundRoomCode===pilotCode());
 const locked=c.loading||c.busy||!!c.pending;
 const options=ticketPreviews.map(({capacity})=>{
  const available=(c.tickets||[]).filter(ticket=>ticket.capacity===capacity&&ticketAvailable(ticket));
  const first=available.sort((a,b)=>a.expiresAt-b.expiresAt)[0];
  const enabled=first&&(!bound||ptn)&&!locked&&(!ptn||c.ptnStatus?.ok===true&&c.ptnStatus.canCreate!==false);
  const status=c.tickets===null?'尚未取得持有狀態':available.length?`可用 ${available.length} 張`:'無可用票券';
  return `<button class="panel commerce-category btn ${enabled?'btn-primary':'btn-ghost'}" data-action="commerce-ticket-bind" data-id="${esc(first?.id||'')}" ${enabled?'':'disabled'}><strong>${capacity} 人</strong><span>${status}</span></button>`;
 }).join('');
 return `<section class="commerce"><div class="panel-title"><h2>新增賽事｜選券建房</h2>${ticketSaleMode()&&c.ptnCreateFormReady?`<p class="hint">建立${c.ptnCreateForm?.ladderMode==='general'?'一般賽':'積分賽'}需要一張符合人數的啟動券，請選擇持有的票券。</p><button class="btn btn-ghost" data-action="commerce-ptn-edit-details">返回賽事資料</button>`:''}<button class="btn btn-ghost" data-action="commerce-close-ticket-create">返回賽事管理</button></div>${notices(c)}${c.loading?'<p role="status">正在讀取啟動券……</p>':''}<div class="commerce-grid">${options}</div>${bound?`<p>${ptn?'最近建立的 PTN 房間｜'+esc(ticketRoomCode(c)):'此試點房已建立'}。</p><button class="btn btn-primary" data-action="commerce-ticket-room" ${locked?'disabled':''}>管理已建立的賽事</button>`:''}<button class="btn btn-ghost" data-action="commerce-refresh-tickets" ${locked?'disabled':''}>重新整理票券</button></section>`;
}

function shop(){
 const c=enter('shop');
 if(!canSeeTickets()){
  c.ticketsOpen=false;c.tickets=null;c.ticketRoomOpen=false;c.ticketRoom=null;c.ticketDraft=null;
 }
 if(c.ticketsOpen){
  if(ticketPilot()&&c.ticketRoomOpen){schedule('ticket-room-state',!c.ticketDraft&&c.ticketRoom===null);return ticketRoomPanel(c);}
  schedule('my-tickets',c.tickets===null);return ticketWallet(c);
 }
 schedule('catalog',c.products===null);
 if(c.category==='room_expansion'&&canSeeTickets()&&c.products!==null&&!c.order)schedule('my-expansion-balance',c.expansionBalance==null);
 if(c.order)return orderDetail(c.order,c,false);
 if(c.category&&c.category!=='all'&&!storefrontKindVisible(c.category))c.category='';
 const p=visibleProducts(c).find(p=>p.id===c.productId);
 let body;
 if(c.cartOpen)body=cartPanel(c);
 else if(p)body=productDetails(p,c);
 else if(!c.category)body=`${window.BXHWinter?.banner()||""}<div class="commerce-grid">${[['all','全部商品'],...(window.BXHWinter?[['winter26','頭像框']]:[]),...Object.entries(kinds).filter(([id])=>storefrontKindVisible(id))].map(([id,name])=>`<button class="panel commerce-category" data-action="commerce-category" data-id="${id}"><strong>${name}</strong><span>查看商品 →</span></button>`).join('')}</div>`;
 else body=`<button class="btn btn-ghost" data-action="commerce-categories">返回商品分類</button>${c.category==='ticket'?'<button class="btn btn-ghost" data-action="commerce-open-tickets">我的啟動券</button>':''}${c.category==='all'?window.BXHWinter?.banner()||"":''}<h3>${esc(kinds[c.category]||'全部商品')}</h3>${['all','skin'].includes(c.category)?window.Wishes?.entry(false)||'':''}<div class="commerce-grid">${visibleProducts(c).filter(p=>c.category==='all'||p.delivery.kind===c.category).map(p=>`<article class="panel commerce-card${p.delivery.kind==='ticket'?' commerce-ticket-card':''}">${image(p.imageUrl)?`<img src="${esc(image(p.imageUrl))}" alt="${esc(p.name)}" loading="lazy">`:''}<span class="hint">${esc(kinds[p.delivery.kind])}</span><h3>${esc(p.name)}</h3>${p.delivery?.kind==='skin'&&window.BXHWorks?`<small style="overflow-wrap:anywhere">${esc(window.BXHWorks.product(p.id))}</small>`:''}<strong class="commerce-price">${money(p.priceTwd)}</strong>${p.previewOnly?'<p class="commerce-ticket-status">尚未開放購買</p>':p.delivery.kind==='ticket'?'<p class="hint">合作主辦限定</p>':''}<button class="btn btn-ghost" data-action="commerce-product" data-id="${esc(p.id)}">${purchasable(p)&&c.cartEnabled?'直接購買':'查看商品'}</button>${purchasable(p)&&c.cartEnabled?`<button class="btn btn-ghost" data-action="commerce-cart-add" data-id="${esc(p.id)}">放入購物車</button>`:''}</article>`).join('')||'<div class="empty-state">此分類目前沒有上架商品。</div>'}</div>${c.productsCursor?'<button class="btn btn-ghost" data-action="commerce-products-more">載入更多商品</button>':''}`;
 return `<section class="commerce"><div class="panel-title"><h2>商城</h2>${cartButton(c)}<button class="btn btn-ghost" data-action="commerce-refresh-products">重新整理</button></div>${notices(c)}${c.storeOpen===false?'<p class="banner" role="status">商城準備中，目前尚未開放購買。</p>':''}${c.loading?'<p role="status">正在讀取商品……</p>':''}${c.category==='room_expansion'&&canSeeTickets()?expansionBalancePanel(c):''}${body}</section>`;
}
function orderList(c,adminMode){return `${adminMode?`<label>付款狀態<select data-commerce-status>${[['reported','待對帳'],['pending','待付款'],['paid','已確認收款'],['refund_pending','退款處理中'],['refunded','已退款'],['cancelled','已取消'],['','全部']].map(([id,l])=>`<option value="${id}" ${c.status===id?'selected':''}>${l}</option>`).join('')}</select></label>`:''}<div class="commerce-orders">${(c.orders||[]).map(o=>`<button class="panel commerce-order" data-action="commerce-order" data-id="${esc(o.id)}"><span><strong>${esc(o.productSnapshot.name)}</strong><small>${esc(o.id)}<br>${date(o.createdAt)}${adminMode?'<br>'+esc(o.buyerName):''}</small></span><span><strong>${money(o.amountTwd)}</strong><small>${esc(paymentLabels[o.paymentStatus])}<br>${esc(deliveryLabels[o.deliveryStatus])}</small></span></button>`).join('')||'<div class="empty-state">目前沒有訂單。</div>'}</div>${c.ordersCursor?'<button class="btn btn-ghost" data-action="commerce-orders-more">載入更多訂單</button>':''}`;}
function orderDetail(o,c,adminMode){
 const purchased=o.expansionPurchase||(o.activationQuantity?{quantity:o.activationQuantity,unitPriceTwd:o.productSnapshot.priceTwd}:null);
 const pending=['pending','reported'].includes(o.paymentStatus),expired=o.paymentStatus==='pending'&&o.expiresAt<=Date.now(),draft=c.formDrafts[o.id]||{};
 return `<section class="panel commerce"><div class="panel-title"><h2>訂單詳情</h2><button class="btn btn-ghost" data-action="commerce-back-orders">返回</button></div>${notices(c)}<h3>${esc(o.productSnapshot.name)}</h3>${o.lines?`<ul>${o.lines.map(line=>`<li>${esc(line.productSnapshot.name)} · ${money(line.productSnapshot.priceTwd)} × ${Number(line.purchaseQuantity)} ＝ ${money(line.amountTwd)}</li>`).join('')}</ul>`:''}<p class="hint">${esc(o.id)}${adminMode?'<br>買家：'+esc(o.buyerName)+'（'+esc(o.ownerUid)+'）':''}</p><dl class="commerce-facts">${purchased?`<dt>購買張數</dt><dd>${Number(purchased.quantity)} 張</dd><dt>成交單價</dt><dd>${money(purchased.unitPriceTwd)}</dd>`:''}<dt>應付金額</dt><dd>${money(o.amountTwd)}</dd><dt>付款狀態</dt><dd>${esc(paymentLabels[o.paymentStatus])}</dd><dt>交付狀態</dt><dd>${esc(deliveryLabels[o.deliveryStatus])}</dd><dt>成立時間</dt><dd>${date(o.createdAt)}</dd><dt>付款期限</dt><dd>${date(o.expiresAt)}（台灣時間）</dd></dl><details><summary>購買時的商品內容與說明</summary><p class="commerce-copy">${esc(o.productSnapshot.description)}\n${esc(o.productSnapshot.terms)}</p></details>${pending&&!expired?`<div class="commerce-bank"><h3>銀行轉帳資訊</h3><p>${esc(o.bankSnapshot.bankName)}（${esc(o.bankSnapshot.bankCode)}） ${esc(o.bankSnapshot.branch)}<br>戶名：${esc(o.bankSnapshot.accountName)}<br>帳號：<strong>${esc(o.bankSnapshot.accountNumber)}</strong><br>金額：${money(o.amountTwd)}</p></div>`:''}${o.reviewNote?`<p class="commerce-error">BXH 提醒：${esc(o.reviewNote)}</p>`:''}${o.report?`<p>已回報：末五碼 ${esc(o.report.lastFive)}｜${date(o.report.transferredAt)}<br>${esc(o.report.note)}</p>`:''}${expired&&!adminMode?'<p class="commerce-error">付款期限已過，請勿再轉帳；若已完成匯款，請聯絡 BXH 並提供訂單編號。</p>':''}${o.paymentStatus==='pending'&&!expired&&!adminMode?`<form data-commerce-form="report"><h3>已轉帳，回報付款</h3><label>匯款帳號末五碼<input name="lastFive" value="${esc(draft.report?.lastFive||'')}" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" required></label><label>轉帳時間（台灣時間）<input name="transferredAt" value="${esc(draft.report?.transferredAt||'')}" type="datetime-local" data-minute-precision="true" required></label><label>備註（選填）<textarea name="note" maxlength="300">${esc(draft.report?.note||'')}</textarea></label><p class="hint">回報後由 BXH 核對銀行入帳。逾期已轉帳，請聯絡 BXH 並提供訂單編號。</p><button class="btn btn-primary" ${c.busy||c.pending?'disabled':''}>送出匯款資料</button><button type="button" class="btn btn-ghost" data-action="commerce-cancel" ${c.busy||c.pending?'disabled':''}>取消未付款訂單</button></form>`:''}${o.paymentStatus==='reported'&&!adminMode?'<p role="status">匯款資料已送出，等待 BXH 核對。</p>':''}${o.paymentStatus==='paid'&&o.deliveryStatus!=='delivered'&&!adminMode?'<p role="status">已確認收款，商品交付處理中，無須再次付款。</p>':''}${o.paidAt?'<p class="hint">確認收款：'+date(o.paidAt)+'</p>':''}${o.deliveredAt?'<p class="hint">成功交付：'+date(o.deliveredAt)+'</p>':''}${adminMode?adminOrderControls(o,c):''}<button class="btn btn-ghost" data-action="commerce-refresh-order">更新訂單狀態</button></section>`;
}
function adminOrderControls(o,c){
 const locked=c.busy||!!c.pending,draft=c.formDrafts[o.id]||{};
 return `${o.deliveryError?'<p class="commerce-error">交付原因：'+esc(errorMessage(o.deliveryError))+'</p>':''}${['pending','reported'].includes(o.paymentStatus)?`<form data-commerce-form="confirm"><h3>核對銀行實際入帳</h3><label>實收金額<input type="number" name="receivedAmountTwd" value="${esc(draft.confirm?.receivedAmountTwd||'')}" min="1" step="1" required></label><label>銀行交易識別碼<input name="paymentReference" value="${esc(draft.confirm?.paymentReference||'')}" maxlength="120" required placeholder="銀行交易序號；同筆入帳固定使用相同識別碼"></label><p class="hint">請在銀行 App／網銀核實入帳。不得只憑付款截圖確認；少付、多付或重複匯款請先釐清。</p><button class="btn btn-primary" ${locked?'disabled':''}>確認收款並交付</button></form><form data-commerce-form="request-info"><label>請玩家補充或更正資料<textarea name="note" maxlength="300" required>${esc(draft['request-info']?.note||'')}</textarea></label><button class="btn btn-ghost" ${locked?'disabled':''}>退回補充資料（延長 24 小時）</button></form>`:''}${o.paymentStatus==='paid'?`<p class="hint">確認人：${esc(o.confirmedBy)}｜銀行識別碼：${esc(o.paymentReference)}</p>${o.deliveryStatus!=='delivered'?`<button class="btn btn-primary" data-action="commerce-deliver" ${locked?'disabled':''}>重試交付</button>`:''}<form data-commerce-form="refund-start"><h3>全額退款處理</h3><p class="hint">先收回未使用權益，再到銀行退款；完成匯款後回來登記。已使用或有後續異動需另行評估。</p><label>退款原因<textarea name="note" maxlength="500" required>${esc(draft['refund-start']?.note||'')}</textarea></label><button class="btn btn-danger" ${locked?'disabled':''}>收回權益並開始退款</button></form>`:''}${o.paymentStatus==='refund_pending'?`<form data-commerce-form="refund-complete"><h3>登記已完成銀行退款</h3><label>實際退款金額<input name="refundedAmountTwd" value="${esc(draft['refund-complete']?.refundedAmountTwd||'')}" type="number" min="1" step="1" required></label><label>退款交易識別碼<input name="refundReference" value="${esc(draft['refund-complete']?.refundReference||'')}" maxlength="120" required></label><button class="btn btn-primary" ${locked?'disabled':''}>確認已全額退款</button></form>`:''}`;
}
function orders(){const c=enter('orders');if(c.order)return orderDetail(c.order,c,false);schedule('my-orders',c.orders===null);return `<section class="commerce"><div class="panel-title"><h2>我的訂單</h2><button class="btn btn-ghost" data-action="commerce-refresh-orders">重新整理</button></div>${notices(c)}${c.loading?'<p role="status">正在讀取訂單……</p>':''}${orderList(c,false)}</section>`;}
const input=(name,label,value,type='text',extra='')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value??'')}" ${extra}></label>`;
function productForm(c){const p=c.draft;if(!p)return '<button class="btn btn-primary" data-action="commerce-new-product">新增商品草稿</button><button class="btn btn-ghost" data-action="commerce-expansion-product">設定擴充券商品</button>';
 return `<form data-commerce-form="product"><h3>${p.version?'編輯商品':'新增商品草稿'}</h3><p class="hint">商品代碼：${esc(p.id)}｜版本 ${p.version||0}</p>${input('name','商品名稱',p.name,'text','maxlength="80" required')}${input('imageUrl','照片網址（HTTPS）',p.imageUrl,'url','required')}<label>商品說明<textarea name="description" maxlength="4000" required>${esc(p.description)}</textarea></label><div class="commerce-grid">${input('priceTwd','價格（新臺幣）',p.priceTwd,'number','min="1" step="1" required')}<label>交付類型<select name="kind">${Object.entries(kinds).map(([id,l])=>`<option value="${id}" ${p.delivery.kind===id?'selected':''}>${l}</option>`).join('')}</select></label>${input('assetId','權益／道具代碼（啟動券填人數）',p.delivery.assetId,'text','pattern="[A-Za-z0-9_-]{1,128}" required')}${input('quantity','數量',p.delivery.quantity,'number','min="1" max="10000" step="1" required')}${input('durationDays','有效天數（永久填 0；VIP 必填正數）',p.delivery.durationDays,'number','min="0" max="3650" step="1" required')}${input('sort','排序',p.sort,'number','min="0" max="10000" step="1" required')}</div><label>購買資格<select name="audience"><option value="all" ${p.audience==='all'?'selected':''}>一般會員</option><option value="signed_organizer" ${p.audience==='signed_organizer'?'selected':''}>有效簽約活動主辦</option><option value="partner_organizer" ${p.audience==='partner_organizer'?'selected':''}>有效合作主辦</option></select></label><label>購買說明與退款處理方式<textarea name="terms" maxlength="2000" required>${esc(p.terms)}</textarea></label><label>狀態<select name="status">${[['draft','草稿'],['published','上架'],['disabled','下架']].map(([id,l])=>`<option value="${id}" ${p.status===id?'selected':''}>${l}</option>`).join('')}</select></label><p class="hint">交付類型必須通過後端功能串接驗證才能上架。場次商品僅限有效簽約主辦。啟動券請設定合作主辦限定、數量 1、有效天數 0。</p><button class="btn btn-primary" ${c.busy||c.pending?'disabled':''}>儲存商品</button><button type="button" class="btn btn-ghost" data-action="commerce-new-product">新增另一項</button></form>`;}
function configForm(c){const v=c.configDraft;if(!v)return '<p role="status">正在讀取收款設定……</p>';
 return `<form data-commerce-form="config"><h3>收款設定</h3><p class="hint">變更帳戶只影響新訂單，既有訂單保留原匯款資訊。</p><label><input name="enabled" type="checkbox" ${v.enabled?'checked':''}> 開放建立訂單</label><div class="commerce-grid">${input('bankCode','銀行代碼',v.bankCode,'text','pattern="[0-9]{3}" required')}${input('bankName','銀行名稱',v.bankName,'text','required')}${input('branch','分行',v.branch,'text','required')}${input('accountName','戶名',v.accountName,'text','required')}${input('accountNumber','銀行帳號',v.accountNumber,'text','required')}${input('paymentHours','付款期限（小時）',v.paymentHours,'number','min="1" max="168" step="1" required')}</div><button class="btn btn-primary" ${c.busy||c.pending?'disabled':''}>儲存設定</button></form>`;
}
function salesPanel(c){
 const r=c.sales,fmt=n=>n.toLocaleString('zh-TW');
 const bar=`<header><div><small>2026 聖誕系列</small><h3>作品銷售統計</h3></div>
 <button type="button" class="btn btn-primary" data-action="commerce-sales-read" ${c.salesBusy?'disabled':''}>${c.salesBusy?'查詢中…':r?'更新統計':'查詢銷量'}</button></header>`;
 const note=c.salesError?'<p role="alert" class="commerce-error">查詢未完成，請稍後重試。</p>':'';
 if(!r)return `<section class="panel work-sales">${bar}${note}<p role="status">${c.salesBusy?'正在核對收藏與扣點紀錄…':'按「查詢銷量」核對活躍點數兌換紀錄。'}</p></section>`;
 const sum=key=>r.rows.reduce((s,x)=>s+x[key],0);
 const stats=[['兌換件數',sum('sold')],['回收活躍點數',sum('points')],['消費人數',r.buyers],['集滿四款人數',r.completeSets]];
 const when=new Date(r.asOf).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false});
 return `<section class="panel work-sales">${bar}
 <small>統計至 ${esc(when)}（台灣時間）</small>
 <div class="ws-stats">${stats.map(([label,n])=>`<div><small>${label}</small><strong>${fmt(n)}</strong></div>`).join('')}</div>
 ${r.malformed||sum('unverified')?`<p role="alert">待核對 ${sum('unverified')} 件，異常紀錄 ${r.malformed} 筆。銷量僅列已核實的扣點。</p>`:''}
 <table><thead><tr><th>作品／單價</th><th>銷量</th><th>回收點數</th></tr></thead><tbody>
 ${r.rows.map(x=>`<tr><th scope="row">${esc(x.name)}<small>${esc(x.code)} · ${x.price} 點</small></th><td>${fmt(x.sold)} 件</td><td>${fmt(x.points)}</td></tr>`).join('')}
 </tbody></table>
 <div class="ws-grant"><div>${esc(r.reward.name)}<small>${esc(r.reward.code)} · 集滿獎勵</small></div><b>已發放 ${fmt(r.reward.granted)} 人</b></div>
 <small>每款每人限計一次。免費體驗與稱號獎勵不計入銷量。查詢結果可暫存 60 秒。</small></section>`;
}
async function readSales(c){
 if(c.salesBusy||c.adminZone!=='sales'||c.view!=='admin'||!currentAuthUid())return;
 const token=c.salesToken={};
 const same=()=>c===context()&&token===c.salesToken&&c.adminZone==='sales';
 c.salesBusy=true;c.sales=null;c.salesError=false;render();
 try{
  const r=await window.BXHReadWorkSales();
  if(!same()||!isSuperAdmin()||activeTab!=='commerce-admin')return;
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  if(!Array.isArray(r?.rows)||r.rows.length!==5||!Number.isFinite(Date.parse(r.asOf))||
   ![r.buyers,r.completeSets,r.malformed,r.reward?.granted].every(count)||
   !r.rows.every(x=>x?.code&&x.name&&[x.price,x.sold,x.points,x.unverified].every(count)&&x.sold*x.price===x.points))
    throw Error('invalid-sales');
  c.sales=r;
 }catch{if(same())c.salesError=true}
 finally{if(same()){c.salesBusy=false;if(isSuperAdmin()&&activeTab==='commerce-admin')render()}}
}
function adminPage(){
 if(!isSuperAdmin())return '<section class="panel">目前身分沒有商城管理權限。</section>';
 const c=enter('admin');if(c.order)return orderDetail(c.order,c,true);
 if(c.adminZone!=='sales'&&c.adminZone!=='cases')schedule(c.adminZone==='products'?'admin-products':c.adminZone==='config'?'admin-config':'admin-orders',c.adminZone==='products'?c.products===null:c.adminZone==='config'?c.configDraft===null:c.orders===null);
 return `<section class="commerce"><h2>商城管理</h2><nav class="btn-row">${[['orders','訂單與對帳'],['products','商品管理'],['sales','作品銷售統計'],['config','收款設定'],['cases','扣券案件管理']].map(([id,l])=>`<button class="btn ${c.adminZone===id?'btn-primary':'btn-ghost'}" data-action="commerce-admin-zone" data-id="${id}">${l}</button>`).join('')}</nav>${c.adminZone==='sales'?salesPanel(c):c.adminZone==='cases'?window.BXHPtnCases.panel(true):`${notices(c)}<button class="btn btn-ghost" data-action="commerce-admin-refresh">重新整理</button>${c.loading?'<p role="status">讀取中……</p>':''}${c.adminZone==='config'?configForm(c):c.adminZone==='products'?`${productForm(c)}<div class="commerce-orders">${(c.products||[]).map(p=>`<button class="panel commerce-order" data-action="commerce-edit-product" data-id="${esc(p.id)}"><strong>${esc(p.name)}</strong><span>${money(p.priceTwd)}｜${esc(({draft:'草稿',published:'上架',disabled:'下架'})[p.status])}</span></button>`).join('')}</div>${c.productsCursor?'<button class="btn btn-ghost" data-action="commerce-products-more">載入更多商品</button>':''}`:orderList(c,true)}`}</section>`;
}
async function readOrder(id){const c=context();if(c.loading||c.busy)return;const generation=++c.generation;c.loading=true;c.error='';render();try{const r=await call({action:'order-detail',orderId:id});if(c===context()&&generation===c.generation)c.order=r.order;}catch(e){if(c===context()&&generation===c.generation)c.error=errorMessage(e);}finally{if(c===context()&&generation===c.generation){c.loading=false;render();}}}
function ptnStartPreview(room){
 const p=room?.startConfirmationV1;
 const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 if(!isPtnCode(room?.code)||typeof room.roomId!=='string'||!room.roomId||p?.version!==1||room.ticketStatus!=='reserved'||room.drawReady!==true||
    !int(room.rosterRevision,0,Number.MAX_SAFE_INTEGER)||typeof room.drawId!=='string'||!room.drawId||
    !int(room.startAt,1,Number.MAX_SAFE_INTEGER)||!int(room.stations,1,12)||
    ![32,64,96,128,160].includes(p.baseCapacity)||!int(p.reserved,0,192-p.baseCapacity)||
    room.capacity!==p.baseCapacity+p.reserved||!int(room.eligibleCount,2,room.capacity)||
    p.eligibleCount!==room.eligibleCount||p.activationCharge!==1||
    p.expansionCharge!==Math.max(0,room.eligibleCount-p.baseCapacity)||p.expansionRelease!==p.reserved-p.expansionCharge||
    p.battleMode!=='individual'||p.formatType!=='single'||p.playMode!=='standard')return null;
 return {baseCapacity:p.baseCapacity,reserved:p.reserved,eligibleCount:p.eligibleCount,activationCharge:1,
  expansionCharge:p.expansionCharge,expansionRelease:p.expansionRelease,stations:room.stations,startAt:room.startAt,
  code:room.code,roomId:room.roomId,rosterRevision:room.rosterRevision,drawId:room.drawId};
}
function openPtnStartConfirmation(c,room){
 const preview=ptnStartPreview(room);
 if(!preview||typeof openModal!=='function'){c.error='無法確認本次票券扣用資料，請重新整理賽事。';render();return;}
 const early=preview.startAt>Date.now(),generation=c.generation,view=c.view,tab=typeof activeTab==='undefined'?null:activeTab;
 const stat=(label,value)=>`<div class="stat-box"><div class="label">${esc(label)}</div><div class="value small">${esc(value)}</div></div>`;
 const body=`<div class="commerce-ptn-start-confirm"><p class="hint">${esc(room.name||'PTN 合作賽事')}｜${esc(preview.code)}</p>
 <p class="badge badge-metal">抽籤已完成</p>
 ${early?`<div class="banner warn" role="status"><div><b>尚未到預定開賽時間</b><p>預定開賽：${esc(date(preview.startAt))}（台灣時間）<br>確認後將提前開始賽事。</p></div></div>`:''}
 <div class="grid grid-2">${stat('參賽人數',preview.eligibleCount+' 人')}${stat('戰鬥台',preview.stations+' 台')}${stat('對戰形式','個人戰')}${stat('賽事制度','單淘汰賽')}</div>
 <p>戰鬥規則：標準規則</p>
 <div class="panel"><div class="panel-title">票券使用確認</div><dl class="commerce-facts">
 <dt>啟動券基本容量</dt><dd>${preview.baseCapacity} 人</dd><dt>賽事啟動券</dt><dd>1 張</dd>
 <dt>預留擴充券</dt><dd>${preview.reserved} 張</dd><dt>本次正式扣除擴充券</dt><dd><strong>${preview.expansionCharge} 張</strong></dd>
 <dt>解除預留並返還</dt><dd>${preview.expansionRelease} 張</dd></dl></div>
 <div class="banner warn"><div>確認後將正式扣用上述票券，開始賽事。參賽名單、報名及取消報名功能將鎖定。</div></div></div>`;
 openModal({type:'generic',title:'正式開賽確認',messageIsHtml:true,message:body,focusCancel:true,cancelLabel:'返回檢查',confirmLabel:early?'確認提前開賽':'確認正式開賽',danger:false,
  onConfirm:()=>{
   const live=c.ticketRoom,latest=ptnStartPreview(live);
   // A stale modal cannot submit against a switched room/account/draw or changed summary.
   if(c!==context()||c.generation!==generation||c.view!==view||(typeof activeTab==='undefined'?null:activeTab)!==tab||
      c.busy||c.loading||c.pending||!canOperateTicketRoom(c)||!c.ticketRoomOpen||live?.phase!=='waiting'||
      live?.code!==ticketRoomCode(c)||!latest||JSON.stringify(latest)!==JSON.stringify(preview)){
    if(c===context()){c.error='賽事資料已有異動，請重新確認開賽。';render();}return;
   }
   return mutate({action:'ticket-room-start',code:preview.code,roomId:preview.roomId,rosterRevision:preview.rosterRevision,drawId:preview.drawId,
    confirmEarlyStart:early,expectedExpansionCharge:preview.expansionCharge});
  }});
}
async function handle(action,target){
 const c=context(),adminMode=typeof activeTab!=='undefined'&&activeTab==='commerce-admin'&&isSuperAdmin();
 const id=target?.dataset?.id;
 // The report can be opened while the default orders read is slow.
 if(adminMode&&!c.busy&&c.loading&&action==='commerce-admin-zone'&&id==='sales'&&c.view==='admin'&&c.adminZone==='orders'&&!c.order){
  c.generation++;c.loading=false;
 }
 if(c.busy||c.loading)return;
 if(action==='commerce-ticket-arrange'&&verifiedTicketRoom()&&activeTab==='bracket'){
  c.peopleSection='bracket';activeTab='people';render();return;
 }
 if(action==='commerce-ticket-select-court'){
  const room=c.refereeSession?.room||verifiedTicketRoom(),station=Number(target.dataset.court);
  if(!room||station!==0&&!ticketCourtStations(room,ticketCourtControl(room)).includes(station))return;
  c.ticketCourtFocus={key:ticketCourtKey(room),station};render();return;
 }
 if(action==='commerce-ticket-people-section'&&ticketManagementView(c)&&c.roomManageOpen){
  if(['confirmed','pending','checked','waitlist','tools','staff','bracket'].includes(id)){
   c.peopleSection=id;render();
  }
  return;
 }
 if(action==='commerce-refresh-owned-ptn')return discoverOwnedPtn();
 if(action==='commerce-refresh-ptn-rooms'&&canSeeTickets()&&inManagement()){c.ptnRoomCards={};c.tickets=null;return load('my-tickets');}
 if(action==='commerce-more-ptn-rooms'&&canSeeTickets()&&inManagement()){c.ptnRoomLimit+=5;render();return;}
 if(action==='commerce-open-owned-ptn'){
  if(!canManagePtn()||!inManagement()||!isPtnCode(c.ownedPtn?.code))return;
  return openPtnManagement(c.ownedPtn.code);
 }
 if(['commerce-referee-room','commerce-open-ticket-room'].includes(action)&&isPtnCode(id)&&typeof adminTournamentListOpen!=='undefined'&&adminTournamentListOpen){
  adminTournamentListOpen=false;activeTab='management';
 }
 if(action==='commerce-referee-room'&&inManagement()&&isPtnCode(id)){
  try{await openTicketRefereeSession(id);}catch{if(c===context())showToast('無法進入裁判台，請核對房號及入席資格。',true);}
  return;
 }
 if(action==='commerce-open-ticket-room'){
  return openPtnManagement(id,false,target?.dataset?.archive==='true');
 }
 if(action==='commerce-ptn-draft-save'&&ticketSaleMode()&&ticketCreationView(c)&&c.ptnCreateForm&&!c.pending){
  c.createDraft=Object.fromEntries(new FormData(target.form));enter('management');render();return;
 }
 if(action==='commerce-ptn-draft-open'&&ticketPilot()&&ticketSaleMode()&&inManagement()&&c.createDraft&&!c.pending){
  enter('ticket-create');c.ptnCreateForm={...c.createDraft};c.ptnCreateFormReady=false;c.resumedDraft=true;render();return;
 }
 if(action==='commerce-open-ticket-create'){
  if(ticketPilot()&&typeof activeTab!=='undefined'&&activeTab==='management'){enter('ticket-create');if(ticketSaleMode()){c.ptnCreateForm={};c.ptnCreateFormReady=false;c.resumedDraft=false;}render();}
  return;
 }
 if(action==='commerce-ptn-edit-details'&&ticketSaleMode()&&ticketCreationView(c)&&c.ptnCreateForm&&!c.pending){c.ptnCreateFormReady=false;c.ticketRoomOpen=false;c.ticketDraft=null;c.error='';render();return;}
 if(action==='commerce-close-ticket-create'){
  if(ticketCreationView(c)){enter('management');render();}
  return;
 }
 if(action==='commerce-retry'){if(c.pending)return mutate(c.pending.payload);return;}
 if(action.startsWith('commerce-cart-')){
  if(c.view!=='shop'||c.pending)return;
  c.error='';c.success='';
  if(action==='commerce-cart-open'){c.cartOpen=true;c.order=null;}
  if(action==='commerce-cart-close')c.cartOpen=false;
  if(action==='commerce-cart-remove')saveCart(c,c.cart.filter(row=>row.id!==id));
  if(action==='commerce-cart-add'){
   const p=visibleProducts(c).find(product=>product.id===id);
   if(!c.cartEnabled||!c.storeOpen||!purchasable(p))return;
   const sku=p.orderProductId||p.id,limit=cartLimit(p),old=c.cart.find(row=>row.id===sku);
   const increment=c.productId===id&&purchaseLimit(p)?Number(document.querySelector('[data-expansion-quantity]')?.value):1;
   const quantity=(old?.quantity||0)+increment;
   if(!Number.isSafeInteger(increment)||increment<1||quantity>limit)c.error='此商品最多可選 '+limit+' 件，請核對數量。';
   else if(!old&&c.cart.length>=20)c.error='購物車最多可放 20 種商品。';
   else{
    const row={id:sku,name:p.name,description:p.description||'',terms:p.terms||'',price:p.priceTwd,version:p.version,quantity,limit};
    if(saveCart(c,old?c.cart.map(it=>it.id===sku?row:it):[...c.cart,row]))c.success='已放入購物車';
   }
  }
  if(action==='commerce-cart-checkout'){
   if(!c.cartEnabled||!c.storeOpen||!c.cart.length)return;
   if(!document.querySelector('[data-cart-consent]')?.checked)c.error='請先核對購物車內容並勾選確認。';
   else return mutate({action:'create-order',lines:c.cart.map(row=>({productId:row.id,expectedVersion:row.version,quantity:row.quantity}))});
  }
  render();return;
 }
 if(action==='commerce-order')return readOrder(id);
 if(action==='commerce-refresh-order')return readOrder(c.order.id);
 if(action==='commerce-back-orders'){c.order=null;c.error='';c.success='';render();return;}
 if((action==='commerce-category'&&id==='winter26')||action==='commerce-winter26'){window.BXHWinter?.open();return;}
 if(action==='commerce-category'){if(id!=='all'&&!storefrontKindVisible(id))return;c.category=id;c.order=null;c.productId='';render();return;}
 if(action==='commerce-categories'){c.category='';render();return;}
 if(action==='commerce-product'){if(!visibleProducts(c).some(p=>p.id===id))return;c.productId=id;c.purchaseQty=1;render();return;}
 if(action==='commerce-back-products'){c.productId='';render();return;}
 if(action==='commerce-open-tickets'||action==='commerce-close-tickets'){
  if(c.view!=='shop'||!canSeeTickets())return;
  c.ticketsOpen=action==='commerce-open-tickets';c.tickets=null;c.ticketRoomOpen=false;c.ticketDraft=null;c.error='';render();return;
 }
 if(action==='commerce-ticket-bind'&&ticketPilot()&&ticketViewOpen(c)&&!c.pending){
  if(ptnCreation(c)?(!c.ptnStatus?.ok||c.ptnStatus.canCreate===false):
     ticketCreationView(c)&&c.tickets?.some(ticket=>ticket.boundRoomCode===pilotCode()))return;
  const ticket=c.tickets?.find(ticket=>ticket.id===id&&ticketAvailable(ticket));
  if(ticket){c.ticketDraft={...(ticketSaleMode()?c.ptnCreateForm||{}:{}),ticket};c.ticketRoomOpen=true;c.error='';c.success='';render();}
  return;
 }
 if(action==='commerce-ticket-room'&&ticketPilot()&&ticketViewOpen(c)){
  if(!ticketRoomCode(c))return;
  c.ticketRoomOpen=true;c.ticketRoom=null;c.error='';c.success='';return load('ticket-room-state');
 }
 if(action==='commerce-ticket-back'&&ticketManagementView(c)){
  const manual=c.ownedPtn?.manual;
  enter('management');if(manual)c.ownedPtn=null;
  if(!inManagement()&&typeof activeTab!=='undefined')activeTab='management';
  render();return;
 }
 if(action==='commerce-ticket-back'){c.ticketRoomOpen=false;c.ticketDraft=null;c.error='';c.success='';render();return;}
 if(action==='commerce-ticket-refresh'&&canOperateTicketRoom(c)&&c.ticketRoomOpen)return load('ticket-room-state');
 if(action==='commerce-ticket-member-link'||action==='commerce-ticket-member-drop'){
  const room=c.ticketRoom,seat=room?.memberSeats?.find(p=>p.id===id);
  if(c.pending||!canAddMember(c,room)||!seat)return;
  const drop=action==='commerce-ticket-member-drop';
  if(drop&&!confirm(`確定從正取移除 ${seat.name}？`))return;
  return mutate({action:drop?'ticket-room-member-drop':'ticket-room-member-link',code:room.code,roomId:room.roomId,rosterRevision:room.rosterRevision,seatId:id});
 }
 if(action==='commerce-ticket-member-confirm'||action==='commerce-ticket-member-hold'){
  const room=c.ticketRoom,result=c.memberSearch;
  if(c.pending||!canAddMember(c,room)||c.peopleSection!=='tools'||result?.room!==room||!/^\d+$/.test(id))return;
  const player=result.players[Number(id)];if(!player)return;
  return mutate({action:action==='commerce-ticket-member-hold'?'ticket-room-member-hold':'ticket-room-member-add',code:room.code,roomId:room.roomId,rosterRevision:room.rosterRevision,targetUid:player.uid,identityKey:player.identityKey});
 }
 if(action==='commerce-ticket-select-delegate'&&ticketManagementView(c)&&c.ticketRoom?.canAssignDelegate&&c.delegateSearch?.code===c.ticketRoom.code&&!c.pending){
  const player=c.delegateSearch.players[Number(id)];
  if(!player||!Number.isInteger(Number(id)))return;
  if(!player.gameId){c.error='此帳號尚未設定遊戲 ID，請對方先完成設定再指定代理人。';render();return;}
  if(confirm(`確定指定 ${player.name}（遊戲 ID：${player.gameId}）管理 ${c.ticketRoom.code}？`))return mutate({action:'ticket-room-delegate',code:c.ticketRoom.code,delegateUid:player.uid});
  return;
 }
 if(action==='commerce-ticket-revoke-delegate'&&ticketManagementView(c)&&c.ticketRoom?.canAssignDelegate&&c.ticketRoom.delegateUid&&!c.pending){
  if(confirm('確定撤銷這名代理人的 PTN 房間管理權限？'))return mutate({action:'ticket-room-delegate',code:c.ticketRoom.code,delegateUid:null});
  return;
 }
 if(action==='commerce-ticket-guest-remove'&&!c.pending&&!c.busy){
  const room=c.ticketRoom;
  if(!guestEditable(c,room))return;
  const guest=ticketGuestRoster(room).guests.find(p=>p.id===id);
  if(!guest||!confirm('確定移除「'+guest.name+'」？'))return;
  return mutate({action:'ticket-room-guest-remove',code:room.code,roomId:room.roomId,rosterRevision:room.rosterRevision,guestId:id});
 }
 if(action==='commerce-ticket-remove'&&canOperateTicketRoom(c)&&c.ticketRoomOpen&&!c.pending){
  const room=c.ticketRoom;
  const player=room?.participants?.find(player=>player.registrationId===id);
  if(!player||room.code!==ticketRoomCode(c)||room.phase!=='waiting'||!confirm('確定移除「'+player.name+'」？'))return;
  return mutate({action:'ticket-room-remove',code:room.code,registrationId:id});
 }
 if(action==='commerce-ticket-forfeit'&&canOperateTicketRoom(c)&&c.ticketRoomOpen&&!c.pending){
  const room=c.ticketRoom,side=target?.dataset?.side;
  const match=room?.matches?.find(item=>item.id===id);
  if(!match||room.code!==ticketRoomCode(c)||room.phase!=='live'||!['a','b'].includes(side))return;
  const player=match[side],opponent=match[side==='a'?'b':'a'];
  if(!confirm('確定登記「'+player.name+'」本場棄權，由「'+opponent.name+'」晉級？'))return;
  return mutate({action:'ticket-room-forfeit',code:room.code,roomId:room.roomId,matchId:match.id,
   playerId:player.id,opponentId:opponent.id,matchUpdatedAt:match.updatedAt});
 }
 if(action==='commerce-ticket-court'&&ticketManagementView(c)&&c.ticketRoomOpen&&!c.pending){
  const room=c.ticketRoom,control=ticketCourtControl(room||{}),station=Number(id),command=target?.dataset?.command;
  const court=control?.courts.find(x=>x.station===station);
  if(!court||room.code!==ticketRoomCode(c))return;
  if(command==='exit'){if(court.closed||!court.currentMatchId||!confirm(`確定讓 ${station} 號台退場？目前比分及對戰紀錄會保留。`))return;}
  else if(command==='reopen'){if(!court.closed||court.draining)return;}else return;
  return mutate({action:'ticket-room-stations',code:room.code,roomId:room.roomId,expectedUpdatedAt:room.updatedAt,command,station,...(command==='exit'?{matchId:court.currentMatchId}:{})});
 }
 if(action==='commerce-ticket-swap-view'){
  const room=currentTicketSeatRoom(),match=room?.bracket?.find(m=>m.id===id);if(!match||match.standardControls!==true||room.phase!=='live')return;
  const key=room.code+':'+room.roomId+':'+match.id,set=c.ticketSwappedViews||(c.ticketSwappedViews=new Set());
  if(set.has(key))set.delete(key);else set.add(key);render();return;
 }
 if(action==='commerce-ticket-referee-back'){if(c.refereeSession&&!c.refereeSession.busy){c.refereeSession.unsubscribe?.();c.refereeSession=null;c.refereeOpenAttempt=null;render();}return;}
 if(action==='commerce-ticket-referee-refresh'&&c.refereeSession&&!c.refereeSession.busy){const session=c.refereeSession;session.busy=true;render();await refreshTicketRefereeSession(session);if(c.refereeSession===session){session.busy=false;render();drainTicketRefereeRefresh(session);}return;}
 if(action==='commerce-ticket-referee-retry'&&c.refereeSession?.pending)return scopedTicketMutation(c.refereeSession.pending);
 if(action==='commerce-ticket-score'&&c.refereeSession){
  const session=c.refereeSession,room=session.room,match=room?.bracket?.find(m=>m.id===id),command=target?.dataset?.command,side=target?.dataset?.side,finish=target?.dataset?.finish,court=room?.refereeSeatControl?.courts?.[match?.station];
  if(session.busy||session.pending||room?.phase!=='live'||!match?.canScore||court?.main?.uid!==currentAuthUid()||!validTicketScoreCommand(match,command,side,finish))return;
  if(command==='score'&&(!['A','B'].includes(side)||!['spin','knockout','burst','extreme'].includes(finish)))return;
  if(command==='skip'&&!confirm('確定跳過本場？比分與紀錄保留，依本輪派場安排回補。'))return;
  if(command==='rematch'&&!confirm('確定本局重賽？本局比分與失誤紀錄將重置。'))return;
  if(command==='confirm')return openTicketResult(c,session,room.code,room.roomId,match);
  return scopedTicketMutation({action:'ticket-room-score',code:room.code,roomId:room.roomId,matchId:match.id,matchUpdatedAt:match.updatedAt,station:match.station,expectedCourtRevision:court.revision,command,...(command==='score'?{side,finish}:command==='fault'?{side}:{})});
 }
 if(action==='commerce-ticket-score'&&ticketManagementView(c)&&c.ticketRoomOpen&&!c.pending){
  const room=c.ticketRoom,match=room?.bracket?.find(item=>item.id===id),command=target?.dataset?.command,side=target?.dataset?.side,finish=target?.dataset?.finish;
  if(!match?.canScore||room.code!==ticketRoomCode(c)||room.phase!=='live'||!validTicketScoreCommand(match,command,side,finish))return;
  const control=ticketCourtControl(room);if(control&&!control.courts.some(court=>!court.closed&&court.station===Number(match.station)&&court.currentMatchId===match.id))return;
  if(command==='score'&&(!['A','B'].includes(side)||!['spin','knockout','burst','extreme'].includes(finish)))return;
  if(command==='skip'&&!confirm('確定跳過本場？比分與紀錄保留，依本輪派場安排回補。'))return;
  if(command==='rematch'&&!confirm('確定本局重賽？本局比分與失誤紀錄將重置。'))return;
  if(command==='confirm')return openTicketResult(c,null,room.code,room.roomId,match);
  return mutate({action:'ticket-room-score',code:room.code,roomId:room.roomId,matchId:match.id,
   matchUpdatedAt:match.updatedAt,command,...(command==='score'?{side,finish}:command==='fault'?{side}:{})});
 }
 if(['commerce-ticket-draw','commerce-ticket-start'].includes(action)&&canOperateTicketRoom(c)&&c.ticketRoomOpen&&!c.pending){
  const room=c.ticketRoom,start=action==='commerce-ticket-start';
  if(!room||room.code!==ticketRoomCode(c)||room.phase!=='waiting'||room.eligibleCount<2||start&&(!room.drawId||room.drawReady===false))return;
  if(start&&isPtnCode(room.code)&&Object.hasOwn(room,'startConfirmationV1'))return openPtnStartConfirmation(c,room);
  const confirmEarlyStart=start&&Number(room.startAt)>Date.now();
  if(start&&!confirm(confirmEarlyStart?'尚未到預定時間。確定提前開賽並扣用啟動券？':'確定正式開賽並扣用啟動券？'))return;
  if(!start&&room.drawId&&!confirm('確定重新抽籤？'))return;
  const data={code:room.code,roomId:room.roomId,rosterRevision:room.rosterRevision};
  return mutate(start?{...data,action:'ticket-room-start',drawId:room.drawId,confirmEarlyStart}
   :{...data,action:'ticket-room-draw',baseDrawId:room.drawId});
 }
 if(action==='commerce-refresh-tickets'&&ticketViewOpen(c)){
  if(ptnCreation(c)&&!c.ptnStatus)return load('ticket-ptn-status');
  return load('my-tickets');
 }
 if(action==='commerce-expansion-refresh'&&canSeeTickets())return load('my-expansion-balance');
 if(action==='commerce-refresh-products')return load('catalog');
 if(action==='commerce-products-more')return load(adminMode?'admin-products':'catalog',true);
 if(action==='commerce-refresh-orders')return load('my-orders');
 if(action==='commerce-orders-more')return load(adminMode?'admin-orders':'my-orders',true);
 if(action==='commerce-buy'){
  if(c.view!=='shop'||c.ticketsOpen||c.pending)return;
  const p=visibleProducts(c).find(p=>p.id===id);
  if(!purchasable(p)||p.delivery.kind==='room_expansion'&&c.storeOpen!==true)return;
  if(!document.querySelector('[data-commerce-consent]')?.checked){c.error='請先閱讀並勾選購買說明。';render();return;}
  const limit=purchaseLimit(p);
  const quantity=limit?Number(document.querySelector('[data-expansion-quantity]')?.value):null;
  if(limit&&(!Number.isSafeInteger(quantity)||quantity<1||quantity>limit)){c.error='請輸入有效購買張數。';render();return;}
  return mutate({action:'create-order',productId:p.orderProductId||p.id,expectedVersion:p.version,...(quantity===null?{}:{quantity})});
 }
 if(action==='commerce-cancel'&&confirm('確定取消這筆未付款訂單？'))return mutate({action:'cancel-order',orderId:c.order.id});
 if(!adminMode)return;
 if(action==='commerce-sales-read')return readSales(c);
 if(action==='commerce-admin-zone'){c.salesToken=null;c.sales=null;c.salesBusy=false;c.salesError=false;c.adminZone=id;c.generation++;c.order=null;c.products=null;c.orders=null;c.configDraft=null;c.error='';c.success='';render();return;}
 if(action==='commerce-admin-refresh')return load(c.adminZone==='products'?'admin-products':c.adminZone==='config'?'admin-config':'admin-orders');
 if(action==='commerce-expansion-product'){const existing=c.products?.find(p=>p.id==='tournament_expansion_1');c.draft=existing?{...existing,delivery:{...existing.delivery}}:{id:'tournament_expansion_1',version:0,name:'賽事擴充券',description:'每張增加自有 PTN 賽事正取名額 1 人，預購入庫，使用時扣券。',imageUrl:'https://arena.bxh.com.tw/assets/commerce/tickets/tournament-expansion-1.png',priceTwd:20,sort:60,status:'draft',audience:'partner_organizer',terms:'無使用期限；僅限自有 PTN 房間開賽前使用。已使用票券須人工評估退款。',delivery:{kind:'room_expansion',assetId:'tournament_expansion_1',quantity:1,durationDays:0}};render();return;}
 if(action==='commerce-new-product'){c.draft={id:'product_'+crypto.randomUUID(),version:0,name:'',description:'',imageUrl:'',priceTwd:1,sort:0,status:'draft',audience:'all',terms:'',delivery:{kind:'skin',assetId:'',quantity:1,durationDays:0}};render();return;}
 if(action==='commerce-edit-product'){const p=c.products?.find(p=>p.id===id);if(p)c.draft={...p,delivery:{...p.delivery}};render();return;}
 if(action==='commerce-deliver'){c.busy=true;render();try{const r=await call({action:'admin-retry-delivery',orderId:c.order.id});if(c===context())c.order=r.order;}catch(e){if(c===context())c.error=errorMessage(e);}finally{if(c===context()){c.busy=false;render();}}}
}
document.addEventListener('submit',async e=>{
 const form=e.target.closest?.('[data-commerce-form]');if(!form)return;e.preventDefault();
 const c=context();if(c.busy||c.loading||c.pending)return;
 const values=Object.fromEntries(new FormData(form)),type=form.dataset.commerceForm;
 let payload;
 if(type==='ticket-referee-open'){
  const code=String(values.code||'').trim().toUpperCase();c.refereeSupportError='';
  try{await openTicketRefereeSession(code);}catch(e){if(c===context()){c.refereeSupportError='無法進入裁判台，請核對房號及入席資格。';render();}}return;
 }
 if(type==='ticket-member-search'){
  const room=c.ticketRoom,query=String(values.query||'').trim();
  if(!canAddMember(c,room)||c.peopleSection!=='tools')return;
  c.memberSearch=null;c.error='';c.success='';
  if(query.length<2||query.length>60){c.error='請輸入完整玩家 ID、遊戲 ID 或本名。';render();return;}
  c.busy=true;render();
  try{
   const r=await call({action:'ticket-room-member-search',code:room.code,roomId:room.roomId,rosterRevision:room.rosterRevision,query});
   if(c!==context()||c.ticketRoom!==room||!canAddMember(c,room))return;
   if(r.code!==room.code||r.roomId!==room.roomId||r.rosterRevision!==room.rosterRevision||!Array.isArray(r.players)||
      r.players.some(p=>!p?.name||!p.uid||!p.identityKey))throw Error('registration-roster-stale');
   c.memberSearch={room,query,players:r.players};
  }catch(e){if(c===context()&&c.ticketRoom===room)c.error=ticketRoomMutationError(e);}
  finally{if(c===context()){c.busy=false;render();}}
  return;
 }
 if(type==='ticket-guest-add'){
  const room=c.ticketRoom;
  if(!guestEditable(c,room))return;
  const names=String(values.names||'').split(/\r?\n/).map(n=>n.trim()).filter(Boolean),g=ticketGuestRoster(room);
  c.guestDraft={code:room.code,roomId:room.roomId,names:values.names};
  if(!names.length||names.some(n=>n.length>100||/[\x00\r\n]/.test(n))||names.length>g.maxAdd){c.error='請確認每行一位選手，且不超過剩餘名額。';render();return;}
  const key=n=>String(n||'').normalize('NFKC').replace(/\s+/g,'').toLocaleLowerCase();
  const keys=names.map(key),existing=new Set(ticketRosterRows(room).map(p=>key(p.name)));
  const confirmDistinct=new Set(keys).size!==keys.length||keys.some(k=>existing.has(k));
  const preview=names.map((name,index)=>`${index+1}. ${name}（現場）`).join('\n');
  const warning=confirmDistinct?'\n含同名選手，請逐列確認為不同人。':'';
  if(!confirm(`房號 ${room.code}｜預覽 ${names.length} 人\n${preview}${warning}\n確認依此順序加入正取？`))return;
  payload={action:'ticket-room-guest-add',code:room.code,roomId:room.roomId,rosterRevision:room.rosterRevision,names,confirmDistinct};
 }else if(type==='ticket-expand'){
  const room=c.ticketRoom,quantity=Number(values.quantity);
  if(!ticketManagementView(c)||room?.code!==ticketRoomCode(c)||!expansionAvailable(room)||!Number.isSafeInteger(quantity)||quantity<1||quantity>expansionUseLimit(c,room))return;
  if(!confirm(`確定使用 ${quantity} 張擴充券？${room.code} 正取上限將由 ${room.capacity} 增為 ${room.capacity+quantity} 人。`))return;
  payload={action:'ticket-room-expand',code:room.code,roomId:room.roomId,quantity};
 }else if(type==='ticket-open-code'){
  const code=String(values.code||'').trim().toUpperCase();
  if(!canManagePtn()||!inManagement()||!isPtnCode(code)){c.error='請輸入 PTN-XXXXXX 房號。';render();return;}
  await openPtnManagement(code,true);return;
 }else if(type==='ticket-delegate-search'){
  const room=c.ticketRoom,query=String(values.query||'').trim();
  if(!ticketManagementView(c)||room?.canAssignDelegate!==true||room.code!==ticketRoomCode(c)||query.length<2||query.length>80)return;
  c.busy=true;c.error='';c.delegateSearch=null;render();
  try{const result=await call({action:'ticket-room-delegate-search',code:room.code,query});
   if(c===context()&&c.ticketRoom===room&&Array.isArray(result.players))c.delegateSearch={code:room.code,query,players:result.players};
  }catch(error){if(c===context())c.error=errorMessage(error);}
  finally{if(c===context()){c.busy=false;render();}}return;
 }else if(type==='ticket-stations'){
  const room=c.ticketRoom,stations=Number(values.stations);
  const control=ticketCourtControl(room||{});
  if(!ticketManagementView(c)||!room||(room.phase!=='waiting'&&!control)||room.code!==ticketRoomCode(c)||!Number.isInteger(stations)||stations<1||stations>12||stations===(control?.targetCount??room.stations))return;
  payload={action:'ticket-room-stations',code:room.code,roomId:room.roomId,expectedUpdatedAt:room.updatedAt,stations};
 }else if(type==='ticket-court-claim'||type==='ticket-court-pass-claim'){
  const room=c.ticketRoom,control=ticketCourtControl(room||{}),station=Number(values.station),matchId=form.dataset.matchId;
  if(!ticketManagementView(c)||!control||room.code!==ticketRoomCode(c)||!(type==='ticket-court-pass-claim'?control.deferred||[]:control.detached).includes(matchId)||!control.courts.some(x=>x.station===station&&!x.closed&&!x.draining))return;
  payload={action:'ticket-room-stations',code:room.code,roomId:room.roomId,expectedUpdatedAt:room.updatedAt,command:type==='ticket-court-pass-claim'?'claim-skipped':'claim',station,matchId};
 }else if(type==='ticket-court-swap'||type==='ticket-court-correct'){
  const room=c.ticketRoom,control=ticketCourtControl(room||{}),station=Number(form.dataset.station),matchId=form.dataset.matchId,court=control?.courts.find(x=>x.station===station&&!x.closed&&!x.draining);
  if(!ticketManagementView(c)||!court||room.code!==ticketRoomCode(c))return;
  const swapping=type==='ticket-court-swap';
  if(swapping?(court.currentMatchId!==matchId||!court.swapTargets?.includes(values.targetMatchId)):(court.previousMatchId!==matchId||!['edit','reset'].includes(values.mode)))return;
  if(!confirm(swapping?'確定交換兩場的裁判台安排？':'確定重新開啟上一場對戰？'))return;
  payload={action:'ticket-room-stations',code:room.code,roomId:room.roomId,expectedUpdatedAt:room.updatedAt,command:swapping?'swap':'correct',station,matchId,...(swapping?{targetMatchId:values.targetMatchId}:{mode:values.mode})};
 }else if(type==='ticket-lobby-listing'){
  const room=c.ticketRoom;
  if(window.BXH_LOBBY_LISTING_V1!==true||!ticketManagementView(c)||room?.phase!=='waiting'||room.code!==ticketRoomCode(c)||typeof room.lobbyListed!=='boolean'||!['true','false'].includes(values.lobbyListed))return;
  const lobbyListed=values.lobbyListed==='true';
  if(lobbyListed===room.lobbyListed)return;
  payload={action:'ticket-room-lobby-listing',code:room.code,roomId:room.roomId,lobbyListed};
 }else if(type==='ticket-schedule'){
  const room=c.ticketRoom;
  if(!ticketManagementView(c)||room?.phase!=='waiting'||room.code!==ticketRoomCode(c))return;
  const at=value=>Date.parse(value+':00+08:00');
  const startAt=at(values.startDate+'T'+values.startTime),registrationOpenAt=at(values.registrationOpenAt),registrationCloseAt=at(values.registrationCloseAt);
  if(![startAt,registrationOpenAt,registrationCloseAt].every(Number.isSafeInteger)||registrationOpenAt>=registrationCloseAt||registrationCloseAt>startAt||registrationCloseAt<=Date.now()){
   c.error='請確認報名時間：報名截止須在未來，晚於開放時間，且不能晚於開賽。';render();return;
  }
  payload={action:'ticket-room-schedule',code:room.code,expectedUpdatedAt:room.updatedAt,
   registrationOpenAt,registrationCloseAt,startAt};
 }else if(type==='ptn-create-details'){
  if(!ticketSaleMode()||!ticketCreationView(c)||!c.ptnCreateForm)return;
  c.ptnCreateForm={...values};const at=key=>Date.parse(values[key]+':00+08:00'),times=['registrationOpenAt','registrationCloseAt','startAt'].map(at);
  if(!times.every(v=>Number.isSafeInteger(v)&&v>0)||!(times[0]<times[1]&&times[1]<=times[2])){c.error='請確認報名時間：報名開放須早於截止，報名截止不得晚於預定開賽。';render();return;}
  c.ptnCreateFormReady=true;c.error='';render();return;
 }else if(type==='ticket-room'){
  if(!ticketPilot()||!ticketViewOpen(c)||!c.ticketDraft)return;
  const time=key=>Date.parse(values[key]+':00+08:00');
  const times=['registrationOpenAt','registrationCloseAt','startAt'].map(time);
  if(!times.every(at=>Number.isSafeInteger(at)&&at>0)||!(times[0]<times[1]&&times[1]<=times[2])){Object.assign(c.ticketDraft,values);c.error='請確認報名時間：報名開放須早於截止，報名截止不得晚於預定開賽。';c.success='';render();return;}
  payload={action:'create-ticket-room',...(ptnCreation(c)?{}:{code:pilotCode()}),ticketId:c.ticketDraft.ticket.id,name:values.name,
   ...(ptnCreation(c)&&ticketSaleMode()&&values.ladderMode==='general'?{ladderMode:'general'}:{}),
   location:values.location,stations:Number(values.stations),...(window.BXH_LOBBY_LISTING_V1===true&&values.lobbyListed==='false'?{lobbyListed:false}:{}),registrationOpenAt:time('registrationOpenAt'),
   registrationCloseAt:time('registrationCloseAt'),startAt:time('startAt')};
 }else if(type==='report')payload={action:'report-payment',orderId:c.order?.id,report:{lastFive:values.lastFive,transferredAt:Date.parse(values.transferredAt+':00+08:00'),note:values.note}};
 else{
  if(!isSuperAdmin())return;
  if(type==='confirm'){if(!confirm('已在銀行確認收到這筆款項？確認後系統將嘗試交付商品。'))return;payload={action:'admin-confirm-payment',orderId:c.order.id,receivedAmountTwd:Number(values.receivedAmountTwd),paymentReference:values.paymentReference,confirmed:true};}
  if(type==='request-info')payload={action:'admin-request-info',orderId:c.order.id,note:values.note};
  if(type==='refund-start'){if(!confirm('確定收回可退權益並開始全額退款？這一步不會自動匯款。'))return;payload={action:'admin-refund-start',orderId:c.order.id,note:values.note};}
  if(type==='refund-complete'){if(!confirm('已完成銀行退款，金額與交易識別碼正確？'))return;payload={action:'admin-refund-complete',orderId:c.order.id,refundedAmountTwd:Number(values.refundedAmountTwd),refundReference:values.refundReference};}
  if(type==='config')payload={action:'admin-config-save',expectedVersion:c.config?.version||0,enabled:values.enabled==='on',paymentHours:Number(values.paymentHours),bank:{bankCode:values.bankCode,bankName:values.bankName,branch:values.branch,accountName:values.accountName,accountNumber:values.accountNumber}};
  if(type==='product')payload={action:'admin-product-save',productId:c.draft.id,expectedVersion:c.draft.version||0,product:{name:values.name,description:values.description,imageUrl:values.imageUrl,priceTwd:Number(values.priceTwd),sort:Number(values.sort),status:values.status,audience:values.audience,terms:values.terms,delivery:{kind:values.kind,assetId:values.assetId,quantity:Number(values.quantity),durationDays:Number(values.durationDays)}}};
 }
 if(payload)await mutate(payload);
});
function changeCartQuantity(e){
 const id=e.target.dataset?.cartQuantity;if(!id)return;
 const c=context(),row=c.cart.find(item=>item.id===id);
 if(!row||c.pending||c.busy||!c.cartOpen)return;
 const quantity=Number(e.target.value);
 c.error='';c.success='';
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>row.limit)c.error='請輸入 1 到 '+row.limit+' 的整數。';
 else saveCart(c,c.cart.map(item=>item.id===id?{...item,quantity}:item));
 render();
}
document.addEventListener('input',e=>{
 if(e.target.closest?.('[data-commerce-form="ticket-expand"]')&&e.target.name==='quantity'){const c=context(),room=c.ticketRoom,q=Number(e.target.value),total=document.querySelector('[data-room-expansion-total]');if(total&&expansionAvailable(room))total.textContent=Number.isSafeInteger(q)&&q>=1&&q<=expansionUseLimit(c,room)?'擴充後正取上限：'+(room.capacity+q)+' 人':'請輸入有效使用張數。';return;}
 if(e.target.matches?.('[data-expansion-quantity]')){const c=context(),p=visibleProducts(c).find(p=>p.id===c.productId),q=Number(e.target.value),total=document.querySelector('[data-expansion-total]');const limit=purchaseLimit(p);if(limit&&total){const valid=Number.isSafeInteger(q)&&q>=1&&q<=limit;if(valid)c.purchaseQty=q;total.textContent=valid?'合計 '+money(p.priceTwd*q):'請輸入有效購買張數。';}return;}
 const form=e.target.form?.dataset.commerceForm?e.target.form:e.target.closest?.('[data-commerce-form]');if(!form)return;const c=context(),v=Object.fromEntries(new FormData(form));
 if(form.dataset.commerceForm==='ticket-member-search'){
  c.memberSearch=null;form.parentElement?.querySelector('[data-member-results]')?.replaceChildren();return;
 }
 if(form.dataset.commerceForm==='ticket-guest-add'&&guestEditable(c,c.ticketRoom))c.guestDraft={code:c.ticketRoom.code,roomId:c.ticketRoom.roomId,names:v.names};
 if(form.dataset.commerceForm==='ticket-schedule'&&ticketManagementView(c))c.scheduleDraft=v;
 if(form.dataset.commerceForm==='ticket-stations'&&ticketManagementView(c))c.stationDraft=v.stations;
 if(form.dataset.commerceForm==='ptn-create-details'&&ticketCreationView(c)&&c.ptnCreateForm)Object.assign(c.ptnCreateForm,v);
 if(form.dataset.commerceForm==='ticket-room'&&c.ticketDraft)Object.assign(c.ticketDraft,v);
 if(form.dataset.commerceForm==='product'&&c.draft){Object.assign(c.draft,{name:v.name,description:v.description,imageUrl:v.imageUrl,priceTwd:v.priceTwd,sort:v.sort,status:v.status,audience:v.audience,terms:v.terms,delivery:{kind:v.kind,assetId:v.assetId,quantity:v.quantity,durationDays:v.durationDays}});}
 if(c.order){(c.formDrafts[c.order.id]||={})[form.dataset.commerceForm]=v;}
 if(form.dataset.commerceForm==='config')c.configDraft={...v,enabled:v.enabled==='on'};
});
document.addEventListener('change',e=>{if(e.target.dataset?.cartQuantity)return changeCartQuantity(e);if(!e.target.matches?.('[data-commerce-status]'))return;const c=context();if(c.loading||c.busy)return;c.status=e.target.value;c.orders=null;void load('admin-orders');});
document.addEventListener('click',event=>{const target=event.target.closest?.('[data-ptn-seat-action]');if(!target)return;event.preventDefault();event.stopImmediatePropagation();void ticketSeatClick(target);},true);
window.BXHCommerce={partnerCodeEntry,leavePtnManagement,openPtnManagement,ticketInviteHostRoom,ticketInviteCommand,openTicketRefereeSession,ticketRefereeSessionView,ticketRefereeSupportPanel,renderTicketSeatGrid,shop,orders,adminPage,handle,context,load,loadPtnRoomCards,ticketPilot,ticketCreationPage,ptnStandardManagementPage,activatePtnRoomTab,ownedTicketRoomCard,ticketManagementContext,ticketManagedTab,verifiedBracketRoom(){const c=context();return ticketManagementView(c)&&c.ticketRoom?.ok&&c.ticketRoom.code===ticketRoomCode(c)?c.ticketRoom:null;}};
})();
