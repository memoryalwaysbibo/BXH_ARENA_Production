'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../commerce-ui.js'),'utf8');
function setup({partner=false}={}){
 const storage=new Map(),calls=[],listeners={};let uid='buyer',epoch=1,admin=false,fail=false;
 const sandbox={window:{engagementService:{commerce:async p=>{calls.push(JSON.parse(JSON.stringify(p)));if(fail)throw Error('network-timeout');return {ok:true,order:{id:'ORDER_TEST'}};}}},currentAuthUid:()=>uid,get engagementSessionEpoch(){return epoch;},isSuperAdmin:()=>admin,isPartnerOrganizerMode:()=>partner,render(){},setTimeout(){},URL,Date,crypto:{randomUUID:()=> 'same-operation'},confirm:()=>true,esc:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},document:{addEventListener:(k,f)=>listeners[k]=f,querySelector:s=>s==='.settings-compact-page'?null:{checked:true}}};
 vm.createContext(sandbox);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../modules/main-app/tournament-operations.js'),'utf8'),sandbox);
 vm.runInContext(source,sandbox);
 const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../modules/main-app/match-utils.js'),'utf8'),sandbox);
 const extract=(start,end)=>core.slice(core.indexOf(start),core.indexOf(end,core.indexOf(start)));
 vm.runInContext(extract('function peopleCategoryNav(', 'function bindSettingsLayoutNavigation('),sandbox);
 Object.assign(sandbox,{matchStatusClass:()=>'',activeMatchCourtAtmosphereStyle:()=>'',quickModeTagHtml:()=>'',matchScoreCellHtml:(m,side)=>String(m['score'+side]),matchStatusBarHtml:()=>'',wrapBracketWatermark:s=>s,trophySvg:()=>'',state:new Proxy({},{get(){throw Error('PTN must not read official state')}})});
 sandbox.window.BXHFormatUtils={matchSequenceLabel:n=>String(n)};
 Object.assign(sandbox,{bracketViewMode:'board',boardTheme:'gold',boardZoom:1,boardPanX:0,boardPanY:0,boardStageSelection:{key:'',size:0},BOARD_STAGE_SIZES:[128,64,32,16],BOARD_THEMES:{gold:{label:'帝王金'}},FORMAT_LABELS:{single:'單淘汰賽'},LOGO_SRC:'',SHARE_ICON_SVG:'',BOARD_ICON_EXPORT:'',BOARD_ICON_MINUS:'',BOARD_ICON_PLUS:'',BOARD_ICON_FULLSCREEN:'',matchLegendHtml:()=>''});
 vm.runInContext(extract('function renderBracketModeControls(', 'let singleBracketPathSelection')+extract('function activeTicketBoardView(', '// View-only identity')+extract('function availableBoardStage(', 'function singleRoundTitle(')+extract('function seMatchBoxHtml(', 'const BOARD_MEDAL_SVG')+extract('function renderSingleElimBracket(', '/* ==== single-elim tree'),sandbox);
 vm.runInContext(extract('function checkWinnerSide(', 'function tournamentScoringUnlocked(')+
  extract('const liveScoreSnapshot=', 'function liveNextEtaState(')+extract('let liveSelectedCourt=0;', 'function renderLive(')+
  extract('function liveNextCompactPlayers(', 'function currentRefereeIdentity(')+extract('function refereeStationStatus(', 'function previousCompletedMatchForStation(')+
  extract('function courtAtmosphereStyle(', 'function renderCourtCard('),sandbox);
 vm.runInContext(extract('function registrationMobileCard(', 'function renderAdminRegistrationsTab(')+
  extract('let singleBracketPathSelection=', 'function singleBracketPlayerHistory(')+core.match(/function refereeBracketRoundtripNav\([\s\S]*?\n}/)[0],sandbox);
 Object.assign(sandbox,{POINT_LABELS:{spin:'旋轉勝利＋1分',knockout:'擊飛勝利＋2分',burst:'爆裂勝利＋2分',extreme:'極限勝利＋3分'},refereeSwapControl:()=>'<button disabled>⇄</button>'});
 vm.runInContext(extract('function refereeWorkstationHeader(','function renderQuickDecisionPanel(')+extract('function renderRefereeScorePanel(','function renderSkippedMatches(')+extract('function renderWaitingRefereeCourt(','function canUseRefereeSyncRecovery(')+extract('function refereeGridClass(','function renderReferee(){'),sandbox);
 sandbox.appPhase='app';
 sandbox.activeMode=partner?'partner_organizer':'admin';
 sandbox.hasAdminAccess=()=>partner||admin;
 vm.runInContext(extract('window.BXHTicketManagementNavigate=','function renderApp('),sandbox);
 return {ui:sandbox.window.BXHCommerce,calls,storage,listeners,sandbox,setUid:v=>{uid=v;epoch++;},setAdmin:v=>admin=v,setPartner:v=>partner=v,setFail:v=>fail=v};
}
test('pending order retries reuse original operation/payload even after a connection failure',async()=>{
 const t=setup();t.ui.shop();const c=t.ui.context();c.products=[{id:'skin',version:1,purchasable:true,delivery:{kind:'skin'}}];
 t.setFail(true);await t.ui.handle('commerce-buy',{dataset:{id:'skin'}});assert.ok(c.pending);assert.equal(t.calls.length,1);
 t.setFail(false);await t.ui.handle('commerce-retry',{});assert.deepEqual(t.calls[0],t.calls[1]);assert.equal(c.pending,null);
});
test('account/session changes isolate products, orders, drafts and pending operations',async()=>{
 const t=setup();t.ui.shop();const c=t.ui.context();c.products=[{id:'skin',version:1,purchasable:true,delivery:{kind:'skin'}}];c.order={id:'PRIVATE_ORDER'};
 t.setFail(true);await t.ui.handle('commerce-buy',{dataset:{id:'skin'}});t.setUid('other');
 const next=t.ui.context();assert.notEqual(c,next);assert.equal(next.order,null);assert.equal(next.products,null);assert.equal(next.pending,null);
});
test('admin product cache is discarded on entry to player shop and all content is escaped',()=>{
 const t=setup();t.setAdmin(true);t.ui.adminPage();const c=t.ui.context();c.products=[{id:'draft_private',name:'draft'}];t.ui.shop();assert.equal(c.products,null);
 c.products=[{id:'safe',name:'<script>unsafe</script>',priceTwd:100,imageUrl:'javascript:alert(1)',delivery:{kind:'skin'},description:'test',audience:'all'}];c.category='all';
 const html=t.ui.shop();assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>unsafe'));assert.ok(!html.includes('src="javascript:'));
});
test('management UI and backend wrapper are wired without granting staff commerce access',()=>{
 const root=path.join(__dirname,'..'),core=fs.readFileSync(path.join(root,'modules/main-app/core.js'),'utf8');
 assert.match(core,/if\(isSuperAdmin\(\)\)tabs\.splice\([^\n]+commerce-admin/);
 assert.match(core,/targetTab==='commerce-admin'&&!isSuperAdmin/);
 assert.match(core,/tab\(4,"我的訂單","orders"\)/);
 const s={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'modules/management-v2/navigation.js'),'utf8'),s);
 assert.ok(s.window.BXH_MANAGEMENT_UI_V2.renderRails('commerce-admin',['commerce-admin']).includes('商城管理'));
 assert.ok(!s.window.BXH_MANAGEMENT_UI_V2.renderRails('live',['live','duty']).includes('commerce-admin'));
 assert.match(fs.readFileSync(path.join(root,'modules/cloud/cloud-runtime.js'),'utf8'),/commerce\(payload\).*commerceService/);
});
test('partner organizer can open the storefront and orders in both management interfaces',()=>{
 const root=path.join(__dirname,'..'),core=fs.readFileSync(path.join(root,'modules/main-app/core.js'),'utf8');
 assert.match(core,/if\(isPartnerOrganizerMode\(\)\)tabs\.splice\([^\n]+commerce-shop[^\n]+commerce-orders/);
 assert.match(core,/activeTab==="commerce-shop"\) content = window\.BXHCommerce\.shop\(\)/);
 assert.match(core,/activeTab==="commerce-orders"\) content = window\.BXHCommerce\.orders\(\)/);
 assert.match(core,/targetTab==='commerce-shop'\|\|targetTab==='commerce-orders'\)\&\&!isPartnerOrganizerMode\(\)/);
 assert.match(core,/tile\(4,"商城","switch-tab",.data-tab="commerce-shop"/);
 assert.match(core,/const doSwitch = \(\)=>\{\s*accountMenuOpen=false;/);
 const s={window:{}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'modules/management-v2/navigation.js'),'utf8'),s);
 const nav=s.window.BXH_MANAGEMENT_UI_V2;
 assert.match(nav.renderRails('commerce-shop',['management','commerce-shop','commerce-orders']),/data-management-v2-tab="commerce-shop"/);
 assert.match(nav.renderRails('commerce-orders',['management','commerce-shop','commerce-orders']),/data-management-v2-tab="commerce-orders"/);
 assert.ok(!nav.renderRails('management',['management','live']).includes('data-management-v2-group="commerce"'));
});
test('partner ticket room entry is available without an old pilot URL flag',()=>{
 const index=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.match(index,/window\.BXH_PTN_TICKET_SALE = true;/);
 assert.doesNotMatch(index,/get\("ptnSale"\)/);
 const t=setup({partner:true});
 t.sandbox.window.BXH_PTN_TICKET_SALE=true;
 assert.equal(t.ui.ticketPilot(),true);
 t.setPartner(false);
 assert.equal(t.ui.ticketPilot(),false);
});
test('launched PTN sale can create an unassigned room without opening legacy routes',()=>{
 const root=path.join(__dirname,'..');
 const cloud=fs.readFileSync(path.join(root,'modules/cloud/cloud-runtime.js'),'utf8');
 const start=cloud.indexOf('async ticketRoomOperation({action,code,...payload}){');
 const end=cloud.indexOf("if(action==='ticket-room-remove')",start);
 assert.ok(start>=0&&end>start);
 const gate=cloud.slice(start+'async ticketRoomOperation({action,code,...payload}){'.length,end);
 const allowed=new Function('action','code','window','ticketRegistrationPilot',gate+'return true;');
 const sale={BXH_PTN_TICKET_SALE:true,BXH_TICKET_ROOM_PTN_PILOT:false};
 const legacy={BXH_PTN_TICKET_SALE:false,BXH_TICKET_ROOM_PTN_PILOT:true};
 const known=code=>/^PTN-[A-Z0-9]{6}$/.test(code||'');
 assert.equal(allowed('create-ticket-room',undefined,sale,known),true);
 assert.equal(allowed('ticket-ptn-status',undefined,sale,known),true);
 assert.throws(()=>allowed('ticket-room-state',undefined,sale,known),/ticket-lifecycle-disabled/);
 assert.throws(()=>allowed('create-ticket-room',undefined,{BXH_PTN_TICKET_SALE:false,BXH_TICKET_ROOM_PTN_PILOT:false},known),/ticket-lifecycle-disabled/);
 assert.equal(allowed('create-ticket-room',undefined,legacy,known),true);
 assert.throws(()=>allowed('create-ticket-room','BXH-UNLISTED',sale,known),/ticket-lifecycle-disabled/);
 assert.equal(allowed('ticket-room-state','PTN-ABCDEF',sale,known),true);
});
test('an old admin catalog response cannot populate the player shop after navigation',async()=>{
 const t=setup();t.setAdmin(true);t.ui.adminPage();
 let resolve;t.sandbox.window.engagementService.commerce=()=>new Promise(r=>resolve=r);
 const pending=t.ui.load('admin-products');t.ui.shop();
 resolve({ok:true,products:[{id:'private_draft'}],nextCursor:null});await pending;
 assert.equal(t.ui.context().products,null);assert.equal(t.ui.context().loading,false);
});
test('a closed store is clearly labeled and does not create placeholder products',async()=>{
 const t=setup();t.ui.shop();t.sandbox.window.engagementService.commerce=async()=>({ok:true,products:[],nextCursor:null,storeOpen:false});
 await t.ui.load('catalog');assert.match(t.ui.shop(),/商城準備中，目前尚未開放購買/);assert.equal(t.ui.context().products.length,0);
});

test('five ticket previews remain visible with a closed store and cannot create orders',async()=>{
 const t=setup({partner:true});t.ui.shop();const c=t.ui.context();c.products=[];c.storeOpen=false;
 const categories=t.ui.shop();assert.match(categories,/data-id="ticket"/);
 await t.ui.handle('commerce-category',{dataset:{id:'ticket'}});
 const listing=t.ui.shop();
 for(const [capacity,color] of [[32,'green'],[64,'blue'],[96,'purple'],[128,'orange'],[160,'red']]){
  assert.match(listing,new RegExp(`賽事啟動券｜${capacity} 人`));
  assert.match(listing,new RegExp(`tournament-activation-${capacity}-${color}\\.png`));
  assert.ok(fs.existsSync(path.join(__dirname,`../assets/commerce/tickets/tournament-activation-${capacity}-${color}.png`)));
 }
 assert.equal((listing.match(/尚未開放購買/g)||[]).length,6);
 await t.ui.handle('commerce-product',{dataset:{id:'tournament_activation_64'}});
 const detail=t.ui.shop();assert.match(detail,/基本正取上限 64 人/);
 assert.match(detail,/<button class="btn btn-primary" disabled aria-disabled="true">尚未開放購買<\/button>/);
 await t.ui.handle('commerce-buy',{dataset:{id:'tournament_activation_64'}});
 c.products=[{id:'tournament_activation_64',version:1,purchasable:true,delivery:{kind:'ticket'}}];
 await t.ui.handle('commerce-buy',{dataset:{id:'tournament_activation_64'}});
 assert.equal(t.calls.length,0);
});

 test('bank remittance fields opt out of the real application half-hour rounding',()=>{
 const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
 assert.match(source,/name="transferredAt"[^>]*data-minute-precision="true"/);
 assert.ok(core.includes('if(el.dataset.minutePrecision==="true") return;'));
 });

test('storefront hides room quota and VIP categories, all-products results and cached detail/actions',async()=>{
 const t=setup();t.ui.shop();const c=t.ui.context();
 c.products=['room_quota','vip','skin','item'].map(kind=>({id:kind,name:'product_'+kind,priceTwd:100,version:1,purchasable:true,audience:'all',delivery:{kind,quantity:1,durationDays:0}}));
 const categories=t.ui.shop();assert.ok(!categories.includes('data-id="room_quota"'));assert.ok(!categories.includes('data-id="vip"'));assert.ok(categories.includes('data-id="skin"'));assert.ok(categories.includes('data-id="item"'));
 c.category='all';let html=t.ui.shop();assert.ok(!html.includes('product_room_quota'));assert.ok(!html.includes('product_vip'));assert.ok(html.includes('product_skin'));assert.ok(html.includes('product_item'));
 c.productId='vip';html=t.ui.shop();assert.ok(!html.includes('commerce-detail'));
 for(const kind of ['room_quota','vip']){await t.ui.handle('commerce-category',{dataset:{id:kind}});assert.equal(c.category,'all');await t.ui.handle('commerce-product',{dataset:{id:kind}});await t.ui.handle('commerce-buy',{dataset:{id:kind}});}
 assert.equal(t.calls.length,0);
 c.category='vip';t.ui.shop();assert.equal(c.category,'');
});


function ticketOffer(changes={}){
 return {id:'activation-32-sku',name:'賽事啟動券｜32 人',status:'published',purchasable:true,
  audience:'partner_organizer',version:4,priceTwd:300,
  delivery:{kind:'ticket',assetId:'32',quantity:1,durationDays:0},...changes};
}
test('an eligible ticket offer replaces its preview and uses its real checkout SKU',async()=>{
 const t=setup({partner:true});t.ui.shop();
 const c=t.ui.context();c.storeOpen=true;c.products=[ticketOffer()];
 await t.ui.handle('commerce-category',{dataset:{id:'ticket'}});
 assert.equal((t.ui.shop().match(/尚未開放購買/g)||[]).length,4);
 await t.ui.handle('commerce-product',{dataset:{id:'tournament_activation_32'}});
 const details=t.ui.shop();
 assert.match(details,/有效合作主辦/);assert.match(details,/無使用期限/);
 assert.match(details,/data-action="commerce-buy"[^>]*>直接購買｜NT\$ 300/);
 await t.ui.handle('commerce-buy',{dataset:{id:'tournament_activation_32'}});
 assert.deepEqual(t.calls,[{action:'create-order',productId:'activation-32-sku',expectedVersion:4,operationId:'same-operation'}]);
});
test('published PTN vouchers show their own capacity artwork even when catalog images repeat 32',()=>{
 const t=setup({partner:true});t.ui.shop();
 const c=t.ui.context();c.storeOpen=true;
 c.products=[32,64,96,128,160].map((capacity,index)=>ticketOffer({
  id:'sku-'+capacity,name:'賽事啟動券｜'+capacity+' 人',
  priceTwd:[300,600,1000,1500,2000][index],
  imageUrl:'https://example.invalid/32.png',
  delivery:{kind:'ticket',assetId:String(capacity),quantity:1,durationDays:0}
 }));
 c.category='ticket';const listing=t.ui.shop();
 for(const [capacity,color] of [[32,'green'],[64,'blue'],[96,'purple'],[128,'orange'],[160,'red']]){
  const filename='tournament-activation-'+capacity+'-'+color+'.png';
  assert.equal(listing.split(filename).length-1,1);
 }
 assert.ok(!listing.includes('https://example.invalid/32.png'));
 c.productId='tournament_activation_96';
 assert.ok(t.ui.shop().includes('class="commerce-hero" src="assets/commerce/tickets/tournament-activation-96-purple.png"'));
});
test('new PTN sale mode shows a permanent voucher and opens room creation without a BXH pilot URL',async()=>{
 const t=setup({partner:true});
 t.sandbox.window.BXH_PTN_TICKET_SALE=true;
 t.ui.shop();const c=t.ui.context();c.storeOpen=true;c.products=[ticketOffer()];
 await t.ui.handle('commerce-category',{dataset:{id:'ticket'}});
 await t.ui.handle('commerce-product',{dataset:{id:'tournament_activation_32'}});
 assert.match(t.ui.shop(),/無使用期限/);
 t.sandbox.activeTab='management';
 await t.ui.handle('commerce-open-ticket-create',{});
 assert.equal(t.ui.ticketPilot(),true);
 assert.match(t.ui.ticketCreationPage(),/下一步｜確認啟動券/);
 t.sandbox.FormData=function(form){return Object.entries(form.values);};
 const form={dataset:{commerceForm:'ptn-create-details'},values:{name:'正式選券測試',location:'台南',stations:'1',registrationOpenAt:'2027-01-01T09:00',registrationCloseAt:'2027-01-01T10:00',startAt:'2027-01-01T11:00'}};
 await t.listeners.submit({target:{closest:()=>form},preventDefault(){}});
 c.ptnStatus={ok:true,code:null,canCreate:true};
 c.tickets=[{id:'permanent-ticket',capacity:32,status:'available',expiresAt:null}];
 assert.match(t.ui.ticketCreationPage(),/data-id="permanent-ticket"[^>]*><strong>32 人/);
 await t.ui.handle('commerce-ticket-bind',{dataset:{id:'permanent-ticket'}});
 assert.equal(c.ticketDraft.ticket.id,'permanent-ticket');
});
test('player mode hides ticket categories, catalog results, details and wallet',async()=>{
 const t=setup();t.ui.shop();const c=t.ui.context();const id='tournament_activation_32';
 c.storeOpen=true;c.products=[ticketOffer(),{id:'skin',name:'一般外觀',delivery:{kind:'skin'}}];
 assert.doesNotMatch(t.ui.shop(),/data-id="ticket"/);
 await t.ui.handle('commerce-category',{dataset:{id:'all'}});
 await t.ui.handle('commerce-category',{dataset:{id:'ticket'}});
 assert.equal(c.category,'all');
 let html=t.ui.shop();
 assert.match(html,/一般外觀/);
 assert.doesNotMatch(html,/賽事啟動券|我的啟動券/);
 await t.ui.handle('commerce-product',{dataset:{id}});
 await t.ui.handle('commerce-buy',{dataset:{id}});
 await t.ui.handle('commerce-open-tickets',{});
 await t.ui.load('my-tickets');
 assert.ok(!c.productId);
 assert.equal(t.calls.length,0);
 t.setPartner(true);
 await t.ui.handle('commerce-category',{dataset:{id:'ticket'}});
 await t.ui.handle('commerce-open-tickets',{});
 assert.match(t.ui.shop(),/我的啟動券/);
 t.setPartner(false);
 html=t.ui.shop();
 assert.doesNotMatch(html,/賽事啟動券|我的啟動券/);
 assert.equal(c.ticketsOpen,false);
});

test('ineligible offers and closed checkout cannot create a partner ticket order',async()=>{
 const t=setup({partner:true});t.ui.shop();const c=t.ui.context();const id='tournament_activation_32';
 c.storeOpen=true;c.products=[ticketOffer({purchasable:false,unavailableReason:'partner-organizer-required'})];
 await t.ui.handle('commerce-product',{dataset:{id}});
 assert.match(t.ui.shop(),/此商品限授權有效的合作主辦購買/);
 await t.ui.handle('commerce-buy',{dataset:{id}});
 c.storeOpen=false;c.products=[ticketOffer()];
 await t.ui.handle('commerce-buy',{dataset:{id}});
 c.storeOpen=true;c.products=[ticketOffer({audience:'all'}),ticketOffer({status:'draft'})];
 await t.ui.handle('commerce-buy',{dataset:{id}});
 assert.equal(t.calls.length,0);
 assert.match(t.ui.shop(),/尚未開放購買/);
});

test('my tickets shows an owned bound ticket, and resets on account switch',async()=>{
 const t=setup({partner:true});t.ui.shop();await t.ui.handle('commerce-category',{dataset:{id:'ticket'}});
 assert.match(t.ui.shop(),/我的啟動券/);
 await t.ui.handle('commerce-open-tickets',{});
 t.sandbox.window.engagementService.commerce=async p=>{
  t.calls.push(p);return {ok:true,tickets:[{id:'ticket-a',status:'reserved',capacity:32,boundRoomCode:'BXH-FIXTURE',expiresAt:Date.parse('2026-12-19T12:00:00Z')}]};
 };
 await t.ui.load('my-tickets');
 const html=t.ui.shop();assert.match(html,/已綁定房間 BXH-FIXTURE/);assert.match(html,/2026\/12\/19/);
 assert.equal(t.calls[0].action,'my-tickets');
 t.setUid('other');assert.doesNotMatch(t.ui.shop(),/BXH-FIXTURE/);
 assert.equal(t.ui.context().tickets,null);
});

for(const ptn of [false,true])test(`${ptn?'PTN':'BXH'} event management offers five capacities and binds the first valid held ticket`,async()=>{
 const t=setup({partner:true}),code=ptn?'PTN-TST001':'BXH-TICKETTEST',now=Date.now(),operations=[];
 t.sandbox.activeTab='management';
 assert.equal(t.ui.ticketPilot(),false);
 await t.ui.handle('commerce-open-ticket-create',{});
 assert.equal(t.ui.ticketCreationPage(),null);
 t.sandbox.window.BXH_TICKET_ROOM_PILOT_CODE='BXH-TICKETTEST';
 t.sandbox.window.BXH_TICKET_ROOM_PTN_PILOT=ptn;
 t.setPartner(false);
 await t.ui.handle('commerce-open-ticket-create',{});
 assert.equal(t.ui.ticketCreationPage(),null);
 t.setPartner(true);
 await t.ui.handle('commerce-open-ticket-create',{});
 t.sandbox.window.engagementService.ticketRoomOperation=async p=>{
  operations.push(p);
  if(p.action==='ticket-ptn-status')return {ok:true,code:null};
  if(p.action==='ticket-room-state')return {ok:true,code,name:'試點賽事',phase:'live',ticketStatus:'consumed'};
  return {ok:true,code};
 };
 if(ptn)await t.ui.load('ticket-ptn-status');
 const c=t.ui.context();
 c.tickets=[
  {id:'later',capacity:64,status:'available',expiresAt:now+20000},
  {id:'first',capacity:64,status:'available',expiresAt:now+10000},
  {id:'expired',capacity:96,status:'available',expiresAt:now-1},
  {id:'used',capacity:128,status:'used',expiresAt:now+10000}
 ];
 const picker=t.ui.ticketCreationPage();
 assert.match(picker,/新增賽事｜選券建房/);
 assert.equal((picker.match(/data-action="commerce-ticket-bind"/g)||[]).length,5);
 assert.equal((picker.match(/data-id="" disabled/g)||[]).length,4);
 assert.match(picker,/data-id="first" [^>]*><strong>64 人/);
 await t.ui.handle('commerce-ticket-bind',{dataset:{id:'expired'}});
 assert.equal(c.ticketDraft,null);
 await t.ui.handle('commerce-ticket-bind',{dataset:{id:'first'}});
 assert.match(t.ui.ticketCreationPage(),/正取上限 64 人/);
 t.sandbox.FormData=function(form){return Object.entries(form.values);};
 const form={dataset:{commerceForm:'ticket-room'},values:{name:'測試賽事',location:'台南',stations:'2',
  registrationOpenAt:'2026-11-21T09:00',registrationCloseAt:'2026-11-21T10:00',startAt:'2026-11-21T11:00'}};
 await t.listeners.submit({target:{closest:()=>form},preventDefault(){}});
 const sent=operations.find(operation=>operation.action==='create-ticket-room');
 assert.equal(sent.code,ptn?undefined:code);
 assert.equal(sent.ticketId,'first');
 assert.match(t.ui.ticketCreationPage(),/已建房並綁定啟動券/);
 if(ptn){
  await t.ui.load('ticket-room-state');
  assert.equal(operations.at(-1).code,code);
  assert.match(t.ui.ticketCreationPage(),/房號<\/div><div class="value small">PTN-TST001/);
  assert.match(t.ui.ticketCreationPage(),/比賽中/);
  assert.match(t.ui.ticketCreationPage(),/已扣用 1 張啟動券/);
 }
 await t.ui.handle('commerce-ticket-back',{});
 await t.ui.handle('commerce-close-ticket-create',{});
 assert.equal(t.ui.ticketCreationPage(),null);
});
test('an existing PTN room does not block selecting a second available ticket',async()=>{
 const t=setup({partner:true});t.sandbox.activeTab='management';
 t.sandbox.window.BXH_TICKET_ROOM_PILOT_CODE='BXH-TICKETTEST';
 t.sandbox.window.BXH_TICKET_ROOM_PTN_PILOT=true;
 await t.ui.handle('commerce-open-ticket-create',{});
 const c=t.ui.context();c.ptnStatus={ok:true,code:'PTN-E50A3E'};
 c.tickets=[{id:'another-ticket',capacity:32,status:'available',expiresAt:Date.now()+86400000}];
 const picker=t.ui.ticketCreationPage();
 assert.match(picker,/最近建立的 PTN 房間｜PTN-E50A3E/);
 assert.match(picker,/data-id="another-ticket"[^>]*><strong>32 人/);
 await t.ui.handle('commerce-ticket-bind',{dataset:{id:'another-ticket'}});
 assert.equal(c.ticketDraft.ticket.id,'another-ticket');
});

test('scoped ticket room form uses Taiwan time and replays the exact V2 start request',async()=>{
 const t=setup({partner:true});const c=t.ui.context(),code='BXH-TICKETTEST',roomId='ticket-fixture-generation';
 const room={ok:true,code,roomId,name:'測試賽事',phase:'waiting',eligibleCount:2,rosterRevision:5,drawId:null,startAt:Date.now()+60000};
 const operations=[];let failStart=true;
 t.sandbox.FormData=function(form){return Object.entries(form.values);};
 t.sandbox.window.engagementService.ticketRoomOperation=async payload=>{
  operations.push(JSON.parse(JSON.stringify(payload)));
  if(payload.action==='ticket-room-state')return {...room};
  if(payload.action==='create-ticket-room')return {ok:true,code,roomId};
  if(payload.action==='ticket-room-draw'){room.drawId='draw-fixture';return {ok:true,drawId:room.drawId};}
  if(failStart){failStart=false;throw Error('network-timeout');}
  room.phase='live';return {ok:true,startedAt:Date.now()};
 };
 t.ui.shop();await t.ui.handle('commerce-category',{dataset:{id:'ticket'}});
 await t.ui.handle('commerce-open-tickets',{});
 c.tickets=[{id:'fixture-ticket',status:'available',capacity:32,expiresAt:Date.now()+86400000}];
 assert.doesNotMatch(t.ui.shop(),/選這張券建房/);
 t.sandbox.window.BXH_TICKET_ROOM_PILOT_CODE=code;
 await t.ui.handle('commerce-ticket-bind',{dataset:{id:'fixture-ticket'}});
 assert.match(t.ui.shop(),/正取上限 32 人/);
 const form={dataset:{commerceForm:'ticket-room'},values:{name:'測試賽事',location:'台南',stations:'2',
  registrationOpenAt:'2026-11-21T09:00',registrationCloseAt:'2026-11-21T10:00',startAt:'2026-11-21T11:00'}};
 await t.listeners.submit({target:{closest:()=>form},preventDefault(){}});
 assert.equal(operations[0].startAt,Date.parse('2026-11-21T11:00:00+08:00'));
 assert.equal(operations[0].ticketId,'fixture-ticket');
 assert.equal('capacity' in operations[0],false);
 await t.ui.load('ticket-room-state');
 await t.ui.handle('commerce-ticket-draw',{});
 assert.equal(operations[2].rosterRevision,5);
 await t.ui.load('ticket-room-state');
 await t.ui.handle('commerce-ticket-start',{});
 assert.equal(c.pending.payload.drawId,'draw-fixture');
 assert.equal(c.pending.payload.roomId,roomId);
 assert.equal(c.pending.payload.confirmEarlyStart,true);
 await t.ui.handle('commerce-retry',{});
 assert.deepEqual(operations.at(-2),operations.at(-1));
 await t.ui.load('ticket-room-state');
 assert.match(t.ui.shop(),/房號<\/div><div class="value small">BXH-TICKETTEST/);
 assert.match(t.ui.shop(),/比賽中/);
});

test('ticket organizer can remove an entrant before start and must redraw',async()=>{
 const t=setup({partner:true}),code='BXH-TICKETTEST',calls=[];
 const room={ok:true,code,roomId:'test-ticket-room',phase:'waiting',name:'Fixture',eligibleCount:3,
  rosterRevision:4,drawId:'old-draw',drawReady:true,participants:[{registrationId:'entry-1',name:'參賽者甲'}]};
 t.sandbox.window.BXH_TICKET_ROOM_PILOT_CODE=code;
 t.sandbox.window.engagementService.ticketRoomOperation=async payload=>{
  calls.push(payload);
  if(payload.action==='ticket-room-state')return {...room};
  if(payload.action==='ticket-room-remove'){
   room.participants=[];room.eligibleCount=2;room.rosterRevision++;room.drawReady=false;
   return {ok:true};
  }
  throw Error('unexpected-action');
 };
 t.ui.shop();await t.ui.handle('commerce-open-tickets',{});
 await t.ui.handle('commerce-ticket-room',{});
 assert.match(t.ui.shop(),/參賽者甲/);
 await t.ui.handle('commerce-ticket-remove',{dataset:{id:'entry-1'}});
 assert.equal(calls.at(-1).registrationId,'entry-1');
 await t.ui.load('ticket-room-state');
 assert.match(t.ui.shop(),/名單已變更，請重新抽籤/);
 await t.ui.handle('commerce-ticket-start',{});
 assert.equal(calls.filter(p=>p.action==='ticket-room-start').length,0);
 room.phase='live';await t.ui.load('ticket-room-state');
 assert.doesNotMatch(t.ui.shop(),/commerce-ticket-remove/);
});

test('ticket organizer can record a single match forfeit only after start',async()=>{
 const t=setup({partner:true}),code='BXH-TICKETTEST',calls=[];
 const match={id:'match-1',seq:0,round:0,a:{id:'a',name:'選手甲'},b:{id:'b',name:'選手乙'},updatedAt:123};
 const room={ok:true,code,roomId:'test-ticket-room',phase:'waiting',name:'Fixture',eligibleCount:2,
  rosterRevision:4,drawId:'draw',drawReady:true,matches:[match]};
 t.sandbox.window.BXH_TICKET_ROOM_PILOT_CODE=code;
 t.sandbox.window.engagementService.ticketRoomOperation=async payload=>{
  calls.push(JSON.parse(JSON.stringify(payload)));
  return payload.action==='ticket-room-state'?{...room}:{ok:true};
 };
 t.ui.shop();await t.ui.handle('commerce-open-tickets',{});
 t.ui.context().tickets=[];
 assert.match(t.ui.shop(),/管理試點賽事/);
 await t.ui.handle('commerce-ticket-room',{});
 const target={dataset:{id:match.id,side:'b'}};
 await t.ui.handle('commerce-ticket-forfeit',target);
 assert.equal(calls.length,1);
 room.phase='live';await t.ui.load('ticket-room-state');
 assert.match(t.ui.shop(),/選手乙 棄權/);
 await t.ui.handle('commerce-ticket-forfeit',target);
 assert.deepEqual(calls.at(-1),{action:'ticket-room-forfeit',code,roomId:room.roomId,matchId:match.id,
  playerId:'b',opponentId:'a',matchUpdatedAt:123,operationId:'same-operation'});
 assert.match(t.ui.shop(),/已登記棄權，對手晉級/);
});

test('partner can recover their PTN room from management without a pilot URL',async()=>{
 const t=setup({partner:true}),code='PTN-TST001',calls=[];
 t.sandbox.activeTab='management';
 t.sandbox.window.engagementService.ticketRoomOperation=async request=>{
  calls.push({...request});
  if(request.action==='ticket-ptn-status')return {ok:true,code};
  return {ok:true,code,name:'合作主辦測試賽事',phase:'waiting',eligibleCount:2,ticketStatus:'reserved'};
 };
 assert.equal(t.ui.ticketPilot(),false);
 await t.ui.handle('commerce-refresh-owned-ptn');
 assert.match(t.ui.ownedTicketRoomCard(),/PTN-TST001/);
 await t.ui.handle('commerce-open-owned-ptn',{dataset:{id:'PTN-OTHER1'}});
 assert.deepEqual(calls,[{action:'ticket-ptn-status'},{action:'ticket-room-state',code}]);
 assert.match(t.ui.ticketManagedTab('registrations'),/啟動券已綁定/);
 assert.deepEqual(JSON.parse(JSON.stringify(t.ui.ticketManagementContext())),{code,phase:'waiting',verified:true});
 assert.equal(t.sandbox.activeTab,'registrations');
 assert.doesNotMatch(t.ui.ticketManagedTab('registrations'),/commerce-ticket-open-manage/);
 assert.match(t.ui.ticketManagedTab('registrations'),/正式開賽並扣券/);
 assert.doesNotMatch(t.ui.ticketManagedTab('registrations'),/票券房管理/);
 t.sandbox.activeTab='management';
 await t.ui.handle('commerce-ticket-back');
 assert.equal(t.ui.ticketCreationPage(),null);
 assert.equal(t.ui.ticketManagementContext(),null);
 assert.match(t.ui.ownedTicketRoomCard(),/PTN-TST001/);
 t.setPartner(false);
 assert.equal(t.ui.ownedTicketRoomCard(),'');
 t.setPartner(true);
 t.setUid('different-user');
 assert.doesNotMatch(t.ui.ownedTicketRoomCard(),/房號 PTN-TST001/);
});

test('partner can leave a PTN management tab and select an earlier bound room',async()=>{
 const t=setup({partner:true}),latest='PTN-64ROOM',earlier='PTN-32ROOM',calls=[];
 t.sandbox.activeTab='management';
 t.sandbox.window.engagementService.ticketRoomOperation=async request=>{
  calls.push({...request});
  return request.action==='ticket-ptn-status'?{ok:true,code:latest}
   :{ok:true,code:request.code,name:request.code,phase:'waiting',capacity:request.code===latest?64:32,
     eligibleCount:0,registrationOpenAt:Date.now()-60000,registrationCloseAt:Date.now()+3600000,
     startAt:Date.now()+7200000,ticketStatus:'reserved'};
 };
 t.sandbox.window.engagementService.commerce=async()=>({ok:true,tickets:[
  {id:'first',capacity:32,status:'reserved',boundRoomCode:earlier},
  {id:'second',capacity:64,status:'reserved',boundRoomCode:latest}]});
 await t.ui.handle('commerce-refresh-owned-ptn');
 await t.ui.load('my-tickets');
 await t.ui.handle('commerce-open-owned-ptn');
 assert.equal(t.sandbox.activeTab,'registrations');
 t.sandbox.activeTab='people';
 assert.doesNotMatch(t.ui.ticketManagedTab('people'),/data-action="commerce-ticket-back"/);
 await t.ui.handle('commerce-ticket-back');
 assert.equal(t.sandbox.activeTab,'management');
 assert.equal(t.ui.ticketManagementContext(),null);
 await t.ui.load('my-tickets');
 await t.ui.loadPtnRoomCards();
 const cards=t.ui.ownedTicketRoomCard();
 assert.match(cards,/PTN-32ROOM/);
 assert.match(cards,/正取 0 \/ 32 人/);
 assert.match(cards,/正取 0 \/ 64 人/);
 assert.match(cards,/data-id="PTN-32ROOM">進入管理/);
 await t.ui.handle('commerce-open-ticket-room',{dataset:{id:earlier}});
 assert.equal(t.ui.ticketManagementContext().code,earlier);
 assert.equal(t.sandbox.activeTab,'registrations');
 assert.match(t.ui.ticketManagedTab('registrations'),/報名資訊/);
 assert.deepEqual(calls.filter(request=>request.action==='ticket-room-state').map(request=>request.code),[latest,latest,earlier,earlier]);
});

test('PTN small cards show verified room facts, escape names and retain entry on a failed read',async()=>{
 const t=setup({partner:true});t.sandbox.activeTab='management';
 const code='PTN-CARD01',failed='PTN-FAIL01';
 t.sandbox.window.engagementService.commerce=async()=>({ok:true,tickets:[
  {id:'one',capacity:64,boundRoomCode:code},{id:'two',capacity:32,boundRoomCode:failed}]});
 t.sandbox.window.engagementService.ticketRoomOperation=async ({code:roomCode})=>{
  if(roomCode===failed)throw Error('unavailable');
  return {ok:true,code:roomCode,name:'64測試<script>',location:'實驗室',phase:'waiting',capacity:64,confirmedCount:12,
   registrationEnabled:true,registrationOpenAt:Date.now()-1000,registrationCloseAt:Date.now()+60000};
 };
 await t.ui.load('my-tickets');await t.ui.loadPtnRoomCards();
 const html=t.ui.ownedTicketRoomCard();
 assert.match(html,/64測試&lt;script&gt;/);
 assert.doesNotMatch(html,/<script>/);
 assert.match(html,/房號 PTN-CARD01｜實驗室/);
 assert.match(html,/正取 12 \/ 64 人｜報名中/);
 assert.match(html,/房號 PTN-FAIL01/);
 assert.match(html,/正取 — \/ 32 人｜資料讀取中/);
 assert.match(html,/data-id="PTN-FAIL01">進入管理/);
 t.setUid('another-user');assert.equal(Object.keys(t.ui.context().ptnRoomCards).length,0);
});

test('PTN discovery reports its read error and keeps manual room takeover available',async()=>{
 const t=setup({partner:true});
 t.sandbox.activeTab='management';
 t.sandbox.window.engagementService.ticketRoomOperation=async()=>{
  throw Object.assign(Error('INTERNAL'),{code:'functions/internal'});
 };
 await t.ui.handle('commerce-refresh-owned-ptn');
 assert.match(t.ui.ownedTicketRoomCard(),/賽事服務處理失敗（internal）/);
 assert.match(t.ui.ownedTicketRoomCard(),/data-commerce-form="ticket-open-code"/);
});

test('PTN management read shows the actual failure class instead of a checkout retry message',async()=>{
 const t=setup({partner:true}),code='PTN-TST001';
 t.sandbox.activeTab='management';
 let failure='permission-denied';
 t.sandbox.window.engagementService.ticketRoomOperation=async request=>{
  if(request.action==='ticket-ptn-status')return {ok:true,code};
  throw Error(failure);
 };
 await t.ui.handle('commerce-refresh-owned-ptn');
 await t.ui.handle('commerce-open-owned-ptn');
 assert.match(t.ui.ticketCreationPage(),/管理權限驗證失敗/);
 assert.doesNotMatch(t.ui.ticketCreationPage(),/重複下單/);
 failure='app-check-unavailable';
 await t.ui.load('ticket-room-state');
 assert.match(t.ui.ticketCreationPage(),/網站驗證未完成/);
 failure='deadline-exceeded';
 await t.ui.load('ticket-room-state');
 assert.match(t.ui.ticketCreationPage(),/賽事資料讀取逾時/);
});

test('PTN draw permission refusal reports authorization and clears the pending receipt',async()=>{
 const t=setup({partner:true}),c=t.ui.context(),code='PTN-DRAW01';
 t.sandbox.activeTab='management';
 c.view='ticket-manage';c.ownedPtn={code};c.ticketRoomOpen=true;
 c.ticketRoom={ok:true,code,roomId:'room-generation',phase:'waiting',eligibleCount:2,rosterRevision:1,drawId:null};
 t.sandbox.window.engagementService.ticketRoomOperation=async()=>{throw Error('permission-denied functions/permission-denied');};
 await t.ui.handle('commerce-ticket-draw',{});
 assert.match(c.error,/賽事管理權限驗證失敗/);
 assert.doesNotMatch(c.error,/重複下單/);
 assert.equal(c.pending,null);
 assert.equal(t.storage.size,0);
});
test('PTN takeover replaces stale legacy header only after server owner verification',async()=>{
 const t=setup({partner:true}),code='PTN-TST001';
 t.sandbox.activeTab='management';
 t.sandbox.window.BXHTournamentEntryUtils={buildTournamentEntryUrl:code=>`https://arena.bxh.com.tw/?code=${code}&entry=register`};
 t.sandbox.window.engagementService.ticketRoomOperation=async request=>request.action==='ticket-ptn-status'
  ?{ok:true,code}:{ok:true,code,name:'測試',phase:'waiting',eligibleCount:0,drawId:null,ticketStatus:'reserved',
   registrationOpenAt:Date.now()-60000,registrationCloseAt:Date.now()-1000,startAt:Date.now()+3600000,updatedAt:123};
 await t.ui.handle('commerce-refresh-owned-ptn');
 assert.equal(t.ui.ticketManagementContext(),null);
 await t.ui.handle('commerce-open-owned-ptn',{});
 assert.equal(t.ui.ticketManagementContext().code,code);
 assert.equal(t.sandbox.activeTab,'registrations');
 assert.doesNotMatch(t.ui.ticketManagedTab('registrations'),/commerce-ticket-open-manage/);
 assert.equal(t.ui.ticketManagementContext().code,code);
 assert.match(t.ui.ticketManagedTab('registrations'),/報名資訊/);
 assert.match(t.ui.ticketManagedTab('registrations'),/報名已截止/);
 assert.match(t.ui.ticketManagedTab('registrations'),/disabled>抽籤/);
 t.sandbox.activeTab='settings';
 assert.match(t.ui.ticketManagedTab('settings'),/賽事設定/);
 assert.match(t.ui.ticketManagedTab('settings'),/報名與開賽時間/);
 assert.match(t.ui.ticketManagedTab('settings'),/儲存賽事時間/);
 assert.doesNotMatch(t.ui.ticketManagedTab('settings'),/查看玩家報名頁|entry=register/);
 t.sandbox.activeTab='referee';
 assert.match(t.ui.ticketManagedTab('referee'),/賽事尚未開賽/);
 t.ui.context().ticketRoom={...t.ui.context().ticketRoom,drawId:'draw-preview',drawReady:true,
  bracket:[{id:'preview-1',seq:0,round:0,a:{name:'甲'},b:{name:'乙'},scoreA:0,scoreB:0,canScore:false}]};
 t.sandbox.activeTab='bracket';
 assert.match(t.ui.ticketManagedTab('bracket'),/id="board-viewport"/);
 assert.doesNotMatch(t.ui.ticketManagedTab('bracket'),/抽籤預覽/);
 assert.match(t.ui.ticketManagedTab('bracket'),/甲/);
 t.sandbox.activeTab='live';
 assert.match(t.ui.ticketManagedTab('live'),/正式開賽後顯示即時戰況/);
 const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
 assert.match(core,/ticketManagementContext\?\.\(\)/);
 assert.match(core,/const roomCode=ticket\?ticket\.code:state\.cloudCode/);
 assert.match(core,/ticketManagedTab\?\.\('registrations'\)/);
 assert.match(core,/ticketManagedTab\?\.\('settings'\)/);
 t.setUid('another-owner');
 assert.equal(t.ui.ticketManagementContext(),null);
});
test('PTN live takeover shows bracket and scores only its verified room',async()=>{
 const t=setup({partner:true}),code='PTN-TST001',calls=[];
 t.sandbox.activeTab='management';
 const match={id:'round-one',seq:0,round:0,station:1,scoreA:3,scoreB:0,updatedAt:123,
  canScore:true,a:{id:'a',name:'甲'},b:{id:'b',name:'乙'}};
 t.sandbox.window.engagementService.ticketRoomOperation=async payload=>{
  calls.push(JSON.parse(JSON.stringify(payload)));
  return payload.action==='ticket-ptn-status'?{ok:true,code}:payload.action==='ticket-room-state'
   ?{ok:true,code,roomId:'ticket-room-generation',name:'測試',phase:'live',bracket:[match],matches:[]}
   :{ok:true,scoreA:4,scoreB:0,completed:false};
 };
 await t.ui.handle('commerce-refresh-owned-ptn');
 await t.ui.handle('commerce-open-owned-ptn',{});
 assert.equal(t.sandbox.activeTab,'registrations');
 t.sandbox.activeTab='bracket';
 assert.match(t.ui.ticketManagedTab('bracket'),/class="nm">甲<\/span>.*class="sc">3<\/span>/);
 t.sandbox.activeTab='referee';
 const panel=t.ui.ticketManagedTab('referee');
 assert.match(panel,/court-grid court-grid-1/);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../modules/main-app/referee-seats.js'),'utf8'),t.sandbox);
 const withSeats=t.ui.ticketManagedTab('referee');
 assert.equal((withSeats.match(/class="ref-seat-button" aria-disabled="true" disabled>/g)||[]).length,3);
 assert.doesNotMatch(withSeats,/data-seat-action=/);
 assert.match(withSeats,/備用裁判 2/);
 t.ui.context().ticketRoom.refereeSeatView={version:1,courts:{1:{main:{name:'主裁甲'},backup1:null,backup2:null}}};
 assert.match(t.ui.ticketManagedTab('referee'),/主裁甲/);
 assert.doesNotMatch(t.ui.ticketManagedTab('referee'),/data-seat-action=/);
 assert.match(panel,/ref-vs-arena standard/);
 assert.match(panel,/旋轉勝利＋1分/);
 assert.match(panel,/擊飛勝利＋2分/);
 assert.match(panel,/爆裂勝利＋2分/);
 assert.match(panel,/極限勝利＋3分/);
 assert.match(panel,/撤回上一筆得分/);
 assert.match(panel,/data-command="confirm" disabled/);
 assert.equal((panel.match(/data-command="score"/g)||[]).length,8);
 await t.ui.handle('commerce-ticket-score',{dataset:{id:match.id,command:'score',side:'A',finish:'spin'}});
 assert.deepEqual(calls.findLast(call=>call.action==='ticket-room-score'),{action:'ticket-room-score',code,roomId:'ticket-room-generation',
  matchId:match.id,matchUpdatedAt:123,command:'score',side:'A',finish:'spin',operationId:'same-operation'});
 assert.equal(t.ui.context().ticketRoom?.code,code);
 const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
 assert.match(core,/renderStableRefereeScreen\(app,html,'ptn:'/);
 t.setUid('another-user');
 assert.equal(t.ui.ticketManagementContext(),null);
});
test('PTN official-style score panel locks scoring at four and recommends the winning side',()=>{
 const t=setup({partner:true}),code='PTN-TST001';
 t.sandbox.activeTab='referee';
 const c=t.ui.context();c.view='ticket-manage';c.ownedPtn={code};c.ticketRoomOpen=true;c.roomManageOpen=true;
 c.ticketRoom={ok:true,code,name:'測試',phase:'live',bracket:[{id:'m1',round:0,seq:0,station:1,
  canScore:true,scoreA:1,scoreB:4,a:{name:'甲'},b:{name:'乙'}}]};
 const panel=t.ui.ticketManagedTab('referee');
 assert.match(panel,/待確認賽果/);
 assert.match(panel,/建議：乙 勝/);
 assert.match(panel,/data-command="confirm" >確認比賽結果/);
 assert.equal((panel.match(/data-command="score"[^>]*disabled/g)||[]).length,8);
 assert.doesNotMatch(panel,/data-action="score"|data-command="fault"|本局重賽/);
});
test('PTN live dashboard and bracket tree show court progress and actual advancement links',()=>{
 const t=setup({partner:true}),code='PTN-TST001';
 const c=t.ui.context();c.view='ticket-manage';c.ownedPtn={code};c.ticketRoomOpen=true;c.roomManageOpen=true;
 const player=name=>({name});
 c.ticketRoom={ok:true,code,name:'四人測試',phase:'live',confirmedCount:4,eligibleCount:4,
  bracket:[
   {id:'s1',round:0,seq:0,bracket:'SE',station:1,completed:true,scoreA:4,scoreB:2,a:player('甲'),b:player('乙')},
   {id:'s2',round:0,seq:1,bracket:'SE',station:2,completed:true,scoreA:0,scoreB:4,a:player('丙'),b:player('丁')},
   {id:'final',round:1,seq:2,bracket:'SE',station:1,scoreA:0,scoreB:0,a:player('甲'),b:player('丁')}]
 };
 t.sandbox.activeTab='live';
 const live=t.ui.ticketManagedTab('live');
 assert.match(live,/live-dashboard-panel/);
 assert.match(live,/已完成 2 \/ 3 場/);
 assert.match(live,/class="live-court-player" title="甲">甲/);
 assert.match(live,/class="live-court-player" title="丁">丁/);
 assert.match(live,/class="live-score-current">0/);
 assert.match(live,/目前 決賽/);
 assert.match(live,/data-action="commerce-ticket-refresh"/);
 assert.doesNotMatch(live,/data-action="live-refresh"/);
 assert.match(live,/data-live-court="2"[^]*本台賽程已完成/);
 assert.doesNotMatch(live,/第 1 輪・第 1 場<\/strong>/);
 t.sandbox.activeTab='bracket';
 const tree=t.ui.ticketManagedTab('bracket');
 assert.match(tree,/se-bracket-svg/);
 assert.match(tree,/data-round="0" data-index="0"/);
 assert.match(tree,/data-round="0" data-index="1"/);
 assert.match(tree,/冠亞/);
 assert.doesNotMatch(tree,/data-action="open-match"/);
});
test('PTN room tabs keep the official navigation and completed rosters read-only without repeating the room summary',()=>{
 const t=setup({partner:true}),code='PTN-TST001';
 const c=t.ui.context();c.view='ticket-manage';c.ownedPtn={code};c.ticketRoomOpen=true;c.roomManageOpen=true;
 c.ticketRoom={ok:true,code,name:'合作賽<script>',location:'台南',capacity:32,confirmedCount:2,
  eligibleCount:2,phase:'done',participants:[{name:'甲'},{name:'乙'}],championName:'甲',
  bracket:[{id:'final',round:0,seq:0,completed:true,scoreA:4,scoreB:2,
   a:{name:'甲'},b:{name:'乙'}}]};
 t.sandbox.activeTab='people';
 const people=t.ui.ticketManagedTab('people');
 assert.match(people,/commerce-ptn-management/);
 assert.doesNotMatch(people,/人員管理｜|ptn-room-card-heading|賽事地點/);
 assert.match(people,/正取選手（2 \/ 32）/);
 assert.match(people,/aria-label="人員管理分類"/);
 assert.match(people,/people-roster-table/);
 assert.match(people,/data-id="pending"/);
 assert.match(people,/data-id="staff"/);
 assert.match(people,/甲/);
 assert.doesNotMatch(people,/data-action="commerce-ticket-remove"|合作賽<script>/);
 t.sandbox.activeTab='bracket';
 const bracket=t.ui.ticketManagedTab('bracket');
 assert.match(bracket,/se-finals-champion-card/);
 assert.match(bracket,/class="board-champion-name">甲<\/div>/);
 assert.match(bracket,/已完成/);
 assert.doesNotMatch(bracket,/對戰表｜|ptn-room-card-heading/);
 t.sandbox.activeTab='operations';
 const operations=t.ui.ticketManagedTab('operations');
 assert.match(operations,/自動結算/);
 assert.doesNotMatch(operations,/data-action="archive-complete"|尚未接入合作賽事/);
});
test('PTN people panel switches official sections without crossing rooms or offering unsupported roster writes',async()=>{
 const t=setup({partner:true}),code='PTN-TST002';
 t.sandbox.activeTab='people';
 const c=t.ui.context();c.view='ticket-manage';c.ownedPtn={code};c.ticketRoomOpen=true;c.roomManageOpen=true;
 c.ticketRoom={ok:true,code,name:'測試',phase:'waiting',capacity:32,confirmedCount:2,eligibleCount:2,
  participants:[{name:'甲',registrationId:'entry-1'},{name:'乙',registrationId:'entry-2'}]};
 let html=t.ui.ticketManagedTab('people');
 assert.match(html,/data-action="commerce-ticket-remove"/);
 assert.match(html,/data-id="entry-1"/);
 await t.ui.handle('commerce-ticket-people-section',{dataset:{id:'tools'}});
 html=t.ui.ticketManagedTab('people');
 assert.match(html,/同步最新正取名單/);
 assert.doesNotMatch(html,/隨機 32 位|現場新增選手/);
 await t.ui.handle('commerce-ticket-people-section',{dataset:{id:'pending'}});
 assert.match(t.ui.ticketManagedTab('people'),/目前設定為免報到/);
 await t.ui.handle('commerce-ticket-people-section',{dataset:{id:'waitlist'}});
 assert.match(t.ui.ticketManagedTab('people'),/尚未啟用備取/);
 await t.ui.handle('commerce-ticket-people-section',{dataset:{id:'bracket'}});
 assert.match(t.ui.ticketManagedTab('people'),/抽籤與開賽/);
 await t.ui.handle('commerce-ticket-people-section',{dataset:{id:'invalid'}});
 assert.equal(c.peopleSection,'bracket');
});
test('PTN owner alone can assign one delegate and a super admin can enter by room code',async()=>{
 const t=setup(),code='PTN-AGENT1';
 t.setAdmin(true);t.sandbox.activeTab='management';
 assert.match(t.ui.ownedTicketRoomCard(),/代理或最高管理員接管 PTN 房號/);
 const c=t.ui.context();c.view='ticket-manage';c.ownedPtn={code};c.ticketRoomOpen=true;c.roomManageOpen=true;
 c.ticketRoom={ok:true,code,name:'房間',phase:'waiting',capacity:32,eligibleCount:0,confirmedCount:0,
  registrationOpenAt:Date.now()-1000,registrationCloseAt:Date.now()+3600000,startAt:Date.now()+7200000,
  delegateUid:'delegated-user',canAssignDelegate:true};
 t.sandbox.activeTab='settings';
 assert.match(t.ui.ticketManagedTab('settings'),/房間代理人（最多一名）/);
 assert.match(t.ui.ticketManagedTab('settings'),/搜尋本名或遊戲 ID/);
 assert.doesNotMatch(t.ui.ticketManagedTab('settings'),/帳號 UID|delegated-user/);
 assert.match(t.ui.ticketManagedTab('settings'),/撤銷代理權/);
 c.ticketRoom.canAssignDelegate=false;
 assert.doesNotMatch(t.ui.ticketManagedTab('settings'),/撤銷代理權/);
 c.ticketRoom.canAssignDelegate=true;
 const calls=[];
 t.sandbox.window.engagementService.ticketRoomOperation=async payload=>{calls.push(payload);return {ok:true};};
 c.delegateSearch={code,query:'同名',players:[{uid:'one',name:'同名',gameId:'alpha'},{uid:'two',name:'同名',gameId:'beta'}]};
 assert.match(t.ui.ticketManagedTab('settings'),/同名（alpha）/);
 assert.match(t.ui.ticketManagedTab('settings'),/同名（beta）/);
 await t.ui.handle('commerce-ticket-select-delegate',{dataset:{id:'1'}});
 assert.equal(calls[0].action,'ticket-room-delegate');
 assert.equal(calls[0].delegateUid,'two');
 assert.equal(c.delegateSearch,null);
 c.ticketRoom={ok:true,code,name:'房間',phase:'waiting',delegateUid:'delegated-user',canAssignDelegate:true};
 await t.ui.handle('commerce-ticket-revoke-delegate');
 assert.equal(calls.length,2);
 assert.equal(calls[1].action,'ticket-room-delegate');
 assert.equal(calls[1].delegateUid,null);
 assert.equal(calls[1].code,code);
});

test('PTN pre-start configured courts share the official waiting scorer without touching official state',()=>{
 const t=setup({partner:true}),c=t.ui.context(),code='PTN-TST001';
 c.view='ticket-manage';c.ownedPtn={code};c.ticketRoomOpen=true;c.roomManageOpen=true;
 c.ticketRoom={ok:true,code,roomId:'fixture-ptn',name:'測試',phase:'waiting',stations:4,eligibleCount:0};
 const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
 const extract=(start,end)=>core.slice(core.indexOf(start),core.indexOf(end,core.indexOf(start)));
 Object.assign(t.sandbox,{POINT_LABELS:{spin:'旋轉勝利＋1分',knockout:'擊飛勝利＋2分',burst:'爆裂勝利＋2分',extreme:'極限勝利＋3分'},refereeSwapControl:()=>'<button disabled>⇄</button>'});
 vm.runInContext(extract('function refereeWorkstationHeader(','function renderQuickDecisionPanel(')+extract('function courtAtmosphereStyle(','function renderCourtCard(')+extract('function renderRefereeScorePanel(','function renderSkippedMatches(')+extract('function renderWaitingRefereeCourt(','function canUseRefereeSyncRecovery('),t.sandbox);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../modules/main-app/referee-seats.js'),'utf8'),t.sandbox);
 t.sandbox.activeTab='referee';
 const html=t.ui.ticketManagedTab('referee');
 assert.equal((html.match(/referee-workstation-waiting/g)||[]).length,4);
 assert.equal((html.match(/class="ref-seat-button" aria-disabled="true" disabled>/g)||[]).length,12);
 assert.doesNotMatch(html,/data-seat-action=/);
 assert.match(html,/備用裁判 2/);
 assert.match(html,/台4/);assert.match(html,/等待開賽/);
 assert.doesNotMatch(html,/data-action="(?:score|fault|confirm-result|undo-score|rematch|commerce-ticket-score)"/);
 assert.equal((html.match(/data-type="spin" disabled/g)||[]).length,8);
 c.ticketRoom.refereeSeatView={version:1,courts:{1:{main:{name:'主裁 <測試>'},backup1:{name:'備裁甲'},backup2:null}}};
 const filled=t.ui.ticketManagedTab('referee');
 assert.match(filled,/主裁 &lt;測試&gt;/);assert.match(filled,/備裁甲/);assert.match(filled,/空席/);
 assert.doesNotMatch(filled,/data-seat-action=|主裁 <測試>/);
 assert.equal((filled.match(/class="ref-seat-button" aria-disabled="true" disabled>/g)||[]).length,12);
 c.ticketRoom.refereeSeatControl={version:1,canInvite:true,canJoin:false,canManage:true,courts:{1:{revision:1,main:{uid:'buyer',name:'已入席主裁'},backup1:null,backup2:null}},requests:[]};
 const enabled=t.ui.ticketManagedTab('referee');assert.match(enabled,/已入席主裁/);assert.doesNotMatch(enabled,/裁判邀請及入席尚未啟用/);
 assert.match(enabled,/等待開賽/);assert.doesNotMatch(enabled,/data-action="commerce-ticket-score"/);
 c.ticketRoom.stations=null;
 assert.doesNotMatch(t.ui.ticketManagedTab('referee'),/referee-workstation-waiting/);
});


test('one click reserves PTN navigation while checking the selected room and never falls back to ordinary tabs',async()=>{
 const t=setup({partner:true}),code='PTN-TST001';t.sandbox.activeTab='management';
 let resolve;const requests=[];
 t.sandbox.window.engagementService.ticketRoomOperation=request=>{requests.push(request);return new Promise(r=>resolve=r);};
 const pending=t.ui.handle('commerce-open-ticket-room',{dataset:{id:code}});
 assert.equal(t.ui.ticketManagementContext().verified,false);
 assert.match(t.ui.ticketCreationPage(),/正在驗證票券房管理權限/);
 t.sandbox.activeTab='people';
 assert.match(t.ui.ticketManagedTab('people'),/正在驗證票券房管理權限/);
 resolve({ok:true,code,phase:'waiting',name:'32人測試',capacity:32,participants:[{name:'選手甲'}]});await pending;
 assert.equal(t.sandbox.activeTab,'people');
 assert.match(t.ui.ticketManagedTab('people'),/選手甲/);
 assert.equal(requests.length,1);
});

test('failed PTN verification can retry once from the same management screen without a second management click',async()=>{
 const t=setup({partner:true}),code='PTN-TST001';t.sandbox.activeTab='management';
 let ok=false;t.sandbox.window.engagementService.ticketRoomOperation=async()=>{if(!ok)throw Error('unavailable');return {ok:true,code,phase:'waiting'};};
 await t.ui.handle('commerce-open-ticket-room',{dataset:{id:code}});
 assert.equal(t.sandbox.activeTab,'management');assert.equal(t.ui.ticketManagementContext().verified,false);
 assert.match(t.ui.ticketCreationPage(),/commerce-ticket-refresh/);
 ok=true;await t.ui.handle('commerce-ticket-refresh');
 assert.equal(t.sandbox.activeTab,'registrations');assert.equal(t.ui.ticketManagementContext().verified,true);
 assert.match(t.ui.ticketManagedTab('registrations'),/報名資訊/);
});

test('manual room code entry uses the same single verified navigation flow',async()=>{
 const t=setup({partner:true}),code='PTN-TST001';t.sandbox.activeTab='management';
 t.sandbox.FormData=function(form){return Object.entries(form.values);};
 t.sandbox.window.engagementService.ticketRoomOperation=async ({code:requested})=>({ok:true,code:requested,phase:'waiting'});
 const form={dataset:{commerceForm:'ticket-open-code'},values:{code:code.toLowerCase()}};
 await t.listeners.submit({target:{closest:()=>form},preventDefault(){}});
 assert.equal(t.sandbox.activeTab,'registrations');assert.equal(t.ui.ticketManagementContext().code,code);
 await t.ui.handle('commerce-ticket-back');assert.equal(t.sandbox.activeTab,'management');assert.equal(t.ui.ticketManagementContext(),null);
});


test('ticket settings keep the official sections and locked actions visible throughout the room lifecycle',async()=>{
 const t=setup({partner:true}),code='PTN-TST001';
 t.sandbox.activeTab='management';
 const room={ok:true,code,roomId:'settings-room',name:'測試',stations:1,lobbyListed:false,phase:'waiting',
  registrationOpenAt:Date.UTC(2030,0,1),registrationCloseAt:Date.UTC(2030,0,2),startAt:Date.UTC(2030,0,2,17)};
 t.sandbox.window.BXH_LOBBY_LISTING_V1=true;
 t.sandbox.window.engagementService.ticketRoomOperation=async()=>({...room});
 await t.ui.handle('commerce-open-ticket-room',{dataset:{id:code}});
 t.sandbox.activeTab='settings';
 for(const phase of ['waiting','live','done']){
  room.phase=phase;await t.ui.load('ticket-room-state');
  const html=t.ui.ticketManagedTab('settings');
  assert.deepEqual([...html.matchAll(/data-settings-section="(.*?)"/g)].map(m=>m[1]),['basic','battle','registration']);
  assert.ok(html.includes(`name="startDate" type="${phase==='waiting'?'date':'text'}" value="2030-01-03"`));
  for(const name of ['startTime','registrationOpenAt','registrationCloseAt']){
   const field=html.match(new RegExp('<input name="'+name+'"[^>]*>'))[0];
   assert.equal(field.includes('data-minute-precision="true"'),phase==='waiting');
  }
  assert.match(html,/disabled>AI協助/);
  assert.match(html,/disabled>更新並重新發布/);
  assert.doesNotMatch(html,/data-action="(?:save-meta|open-registration-publish-preview|ai-create-open)"/);
  assert.equal(html.includes('data-commerce-form="ticket-schedule"'),phase==='waiting');
  assert.equal(/name="registrationCloseAt"[^>]+disabled/.test(html),phase!=='waiting');
  assert.equal(/aria-pressed="true" disabled>OFF/.test(html),phase!=='waiting');
 }
});

test('PTN settings adjust station count independently of closed registration, then show all waiting courts',async()=>{
 const t=setup({partner:true}),code='PTN-TST001',calls=[];
 t.sandbox.activeTab='management';
 const room={ok:true,code,roomId:'room-generation',name:'測試',phase:'waiting',stations:1,updatedAt:321,registrationCloseAt:1};
 t.sandbox.window.engagementService.ticketRoomOperation=async request=>{
  calls.push({...request});if(request.action==='ticket-room-stations'){room.stations=request.stations;room.updatedAt++;return {ok:true};}return {...room};
 };
 await t.ui.handle('commerce-open-ticket-room',{dataset:{id:code}});
 t.sandbox.activeTab='settings';
 let html=t.ui.ticketManagedTab('settings');
 assert.match(html,/裁判台／戰鬥台數量/);assert.match(html,/name="stations" type="number" value="1" min="1" max="12"/);
 t.sandbox.FormData=function(form){return Object.entries(form.values);};
 const form={dataset:{commerceForm:'ticket-stations'},values:{stations:'4'}};
 await t.listeners.submit({target:{closest:()=>form},preventDefault(){}});
 assert.deepEqual(calls.at(-1),{action:'ticket-room-stations',code,roomId:'room-generation',expectedUpdatedAt:321,stations:4,operationId:'same-operation'});
 await t.ui.load('ticket-room-state');
 assert.match(t.ui.ticketManagedTab('settings'),/目前裁判台：4 台/);
 const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
 const extract=(start,end)=>core.slice(core.indexOf(start),core.indexOf(end,core.indexOf(start)));
 Object.assign(t.sandbox,{POINT_LABELS:{spin:'旋轉勝利＋1分',knockout:'擊飛勝利＋2分',burst:'爆裂勝利＋2分',extreme:'極限勝利＋3分'},refereeSwapControl:()=>'<button disabled>⇄</button>'});
 vm.runInContext(extract('function refereeWorkstationHeader(','function renderQuickDecisionPanel(')+extract('function courtAtmosphereStyle(','function renderCourtCard(')+extract('function renderRefereeScorePanel(','function renderSkippedMatches(')+extract('function renderWaitingRefereeCourt(','function canUseRefereeSyncRecovery('),t.sandbox);
 t.sandbox.activeTab='referee';
 assert.equal((t.ui.ticketManagedTab('referee').match(/referee-workstation-waiting/g)||[]).length,4);
 room.phase='live';await t.ui.load('ticket-room-state');t.sandbox.activeTab='settings';
 assert.doesNotMatch(t.ui.ticketManagedTab('settings'),/data-commerce-form="ticket-stations"/);
});


test('PTN live court controls require backend capability and use room-scoped resize/exit/claim/reopen actions',async()=>{
 const t=setup({partner:true}),code='PTN-TST001',calls=[];
 t.sandbox.activeTab='management';
 const room={ok:true,code,roomId:'room-generation',name:'測試',phase:'live',stations:3,updatedAt:321,
  bracket:[{id:'m1',station:3,scoreA:2,scoreB:0,a:{name:'甲'},b:{name:'乙'},canScore:true},{id:'detached',station:null,scoreA:1,scoreB:2,a:{name:'丙'},b:{name:'丁'},canScore:false}],
  courtControl:{version:1,targetCount:2,courts:[{station:1,closed:false,draining:false,currentMatchId:null},{station:2,closed:true,draining:false,currentMatchId:null},{station:3,closed:false,draining:true,currentMatchId:'m1'}],detached:['detached']}};
 t.sandbox.window.engagementService.ticketRoomOperation=async request=>{calls.push({...request});return request.action==='ticket-room-stations'?{ok:true}:{...room};};
 await t.ui.handle('commerce-open-ticket-room',{dataset:{id:code}});
 t.sandbox.activeTab='settings';assert.match(t.ui.ticketManagedTab('settings'),/目標 2 台，等待退場/);
 assert.match(t.ui.ticketManagedTab('settings'),/name="stations" type="number" value="2"/);
 t.sandbox.FormData=function(form){return Object.entries(form.values);};
 const submit=async form=>t.listeners.submit({target:{closest:()=>form},preventDefault(){}});
 await submit({dataset:{commerceForm:'ticket-stations'},values:{stations:'4'}});
 assert.deepEqual(calls.at(-1),{action:'ticket-room-stations',code,roomId:room.roomId,expectedUpdatedAt:321,stations:4,operationId:'same-operation'});
 await t.ui.load('ticket-room-state');t.sandbox.activeTab='referee';
 const html=t.ui.ticketManagedTab('referee');assert.match(html,/待接管對戰/);assert.match(html,/丙 1 : 2 丁/);
 assert.match(html,/data-command="exit" data-id="3"/);assert.match(html,/data-command="reopen" data-id="2"/);
 assert.doesNotMatch(html,/<option value="[23]">/);
 await t.ui.handle('commerce-ticket-court',{dataset:{id:'3',command:'exit'}});
 assert.deepEqual(calls.at(-1),{action:'ticket-room-stations',code,roomId:room.roomId,expectedUpdatedAt:321,command:'exit',station:3,matchId:'m1',operationId:'same-operation'});
 await t.ui.load('ticket-room-state');
 await submit({dataset:{commerceForm:'ticket-court-claim',matchId:'detached'},values:{station:'1'}});
 assert.deepEqual(calls.at(-1),{action:'ticket-room-stations',code,roomId:room.roomId,expectedUpdatedAt:321,command:'claim',station:1,matchId:'detached',operationId:'same-operation'});
 await t.ui.load('ticket-room-state');
 room.courtControl.deferred=['deferred'];room.bracket.push({id:'deferred',station:3,scoreA:2,scoreB:1,a:{name:'回補甲'},b:{name:'回補乙'},canScore:false});
 await t.ui.load('ticket-room-state');
 const passHtml=t.ui.ticketManagedTab('referee');assert.match(passHtml,/PASS 待回補對戰/);assert.match(passHtml,/回補甲 2 : 1 回補乙/);
 await submit({dataset:{commerceForm:'ticket-court-pass-claim',matchId:'deferred'},values:{station:'1'}});
 assert.deepEqual(calls.at(-1),{action:'ticket-room-stations',code,roomId:room.roomId,expectedUpdatedAt:321,command:'claim-skipped',station:1,matchId:'deferred',operationId:'same-operation'});
 await t.ui.load('ticket-room-state');
 await t.ui.handle('commerce-ticket-court',{dataset:{id:'2',command:'reopen'}});
 assert.equal(calls.at(-1).command,'reopen');
 await t.ui.load('ticket-room-state');t.sandbox.activeTab='live';assert.doesNotMatch(t.ui.ticketManagedTab('live'),/丙<\/span>/);
});

test('PTN accepted referee opens a scoped session and scoring uses the exact current court revision',async()=>{
 const t=setup(),code='PTN-TST001',calls=[];let onPublic,unsub=0;
 const room={ok:true,code,roomId:'room-generation',name:'Scoped',phase:'live',stations:4,updatedAt:321,
  bracket:[{id:'m2',station:2,round:0,seq:1,updatedAt:12,scoreA:1,scoreB:0,a:{name:'甲'},b:{name:'乙'},canScore:true}],
  refereeSeatControl:{version:1,canInvite:false,canJoin:false,canManage:false,courts:{2:{revision:7,main:{uid:'buyer',name:'我的席位'},backup1:null,backup2:null}},requests:[]}};
 t.sandbox.window.cloudSync={subscribePublic(c,fn){assert.equal(c,code);onPublic=fn;return()=>{unsub++;};}};
 t.sandbox.window.engagementService.ticketRoomOperation=async p=>{calls.push({...p});if(p.action==='ticket-room-score'){room.bracket[0].scoreA+=1;room.bracket[0].updatedAt++;room.updatedAt++;return {ok:true};}return JSON.parse(JSON.stringify(room));};
 await t.ui.openTicketRefereeSession(code,2);
 assert.equal(calls[0].seatAction,'view');assert.match(t.ui.ticketRefereeSessionView(),/data-ptn-station="2"/);assert.doesNotMatch(t.ui.ticketRefereeSessionView(),/管理房間|調整台數|data-ptn-station="1"/);
 assert.equal(t.ui.verifiedBracketRoom(),null);
 await t.ui.handle('commerce-ticket-score',{dataset:{id:'m2',command:'score',side:'A',finish:'spin'}});
 assert.deepEqual(calls.find(x=>x.action==='ticket-room-score'),{action:'ticket-room-score',code,roomId:room.roomId,matchId:'m2',matchUpdatedAt:12,station:2,expectedCourtRevision:7,command:'score',side:'A',finish:'spin',operationId:'same-operation'});
 let count=calls.length;onPublic({},room.updatedAt);assert.equal(calls.length,count);
 room.updatedAt++;room.bracket[0].canScore=false;room.refereeSeatControl.courts[2].main={uid:'another',name:'接任主裁'};room.refereeSeatControl.courts[2].backup1={uid:'buyer',name:'備裁'};
 onPublic({},room.updatedAt);for(let n=0;n<5;n++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal((t.ui.ticketRefereeSessionView().match(/data-command="score"[^>]*disabled/g)||[]).length,8);
 count=calls.length;await t.ui.handle('commerce-ticket-score',{dataset:{id:'m2',command:'score',side:'A',finish:'spin'}});assert.equal(calls.length,count);
 t.setUid('other');assert.equal(t.ui.ticketRefereeSessionView(),'');assert.equal(unsub,1);onPublic({},999);assert.equal(calls.length,count);
});

test('PTN host seat grid reuses the existing invitation dialog and room-specific transport',async()=>{
 const t=setup({partner:true}),code='PTN-TST001',calls=[],opened=[];t.sandbox.activeTab='management';
 const room={ok:true,code,roomId:'room-generation',name:'Host room',phase:'waiting',stations:1,updatedAt:321,
  refereeSeatControl:{version:1,canInvite:true,canJoin:false,canManage:true,courts:{1:{revision:0,main:null,backup1:null,backup2:null}},requests:[]}};
 t.sandbox.window.engagementService.ticketRoomOperation=async p=>{calls.push({...p});return p.action==='ticket-room-referee'?{ok:true,requestId:'request-id'}:room;};
 t.sandbox.window.BXHCommunityRefereeInvite={open:(base,c)=>opened.push({base,c})};
 await t.ui.handle('commerce-open-ticket-room',{dataset:{id:code}});t.sandbox.activeTab='referee';
 assert.equal(t.ui.ticketInviteHostRoom().code,code);
 const click=t.listeners.click;vm.runInContext(fs.readFileSync(path.join(__dirname,'../modules/main-app/referee-seats.js'),'utf8'),t.sandbox);
 assert.match(t.ui.renderTicketSeatGrid(1,room),/data-ptn-seat-action="seat"/);
 assert.match(t.ui.renderTicketSeatGrid(1,room),/邀請裁判/);
 click({target:{closest:()=>({dataset:{ptnSeatAction:'seat',station:'1',slot:'main'}})},preventDefault(){},stopImmediatePropagation(){}});
 assert.equal(opened[0].c,code);assert.equal(opened[0].base.expectedCourtRevision,0);
 await t.ui.ticketInviteCommand({code,action:'invite',operationId:'room-unique-operation',station:1,slot:'main',targetUid:'fixture-player',expectedCourtRevision:0});
 assert.deepEqual(calls.find(x=>x.seatAction==='invite'),{code,action:'ticket-room-referee',seatAction:'invite',operationId:'room-unique-operation',station:1,slot:'main',targetUid:'fixture-player',expectedCourtRevision:0});
 assert.match(t.ui.ticketRefereeSupportPanel(true),/PTN 合作賽事裁判協助/);assert.equal(t.ui.ticketRefereeSupportPanel(false),'');
});


test('PTN live manager renders exactly one workstation per configured court; queued match is not a second scorecard',()=>{
 const t=setup({partner:true}),code='PTN-TST001',c=t.ui.context();t.sandbox.activeTab='referee';
 c.view='ticket-manage';c.ownedPtn={code};c.ticketRoomOpen=true;c.roomManageOpen=true;
 const match=(id,station,name)=>({id,station,round:0,seq:0,canScore:true,scoreA:0,scoreB:0,a:{name},b:{name:'乙'}});
 c.ticketRoom={ok:true,code,roomId:'fixture',phase:'live',stations:3,bracket:[match('current',1,'執行中'),match('queued',1,'下一場'),match('closed',2,'已退場')],courtControl:{version:1,targetCount:3,courts:[{station:1,currentMatchId:'current',closed:false},{station:2,currentMatchId:'closed',closed:true},{station:3,currentMatchId:null,closed:false}],detached:[]}};
 const html=t.ui.ticketManagedTab('referee');
 for(const n of [1,2,3])assert.equal((html.match(new RegExp('data-ptn-station="'+n+'"','g'))||[]).length,1);
 assert.match(html,/執行中/);assert.doesNotMatch(html,/data-id="queued"|data-id="closed"|下一場/);
 assert.equal((html.match(/data-command="score"/g)||[]).length,8);
});

test('PTN referee session drains a newer public revision received during an authoritative read',async()=>{
 const t=setup(),code='PTN-TST001';let notify,release,reads=0;
 const snapshot=version=>({ok:true,code,roomId:'stable',phase:'live',stations:1,updatedAt:version,bracket:[],refereeSeatControl:{version:1,canInvite:false,canJoin:false,courts:{1:{revision:version,main:{uid:'buyer',name:'裁判'+version}}},requests:[]}});
 t.sandbox.window.cloudSync={subscribePublic(_code,callback){notify=callback;return()=>{};}};
 t.sandbox.window.engagementService.ticketRoomOperation=async()=>{reads++;if(reads===1)return snapshot(1);if(reads===2)return new Promise(resolve=>{release=resolve;});return snapshot(3);};
 await t.ui.openTicketRefereeSession(code,1);
 notify({},2);assert.equal(reads,2);
 notify({},3);assert.equal(reads,2);release(snapshot(2));
 for(let n=0;n<8;n++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(reads,3);assert.equal(t.ui.context().refereeSession.room.updatedAt,3);
 notify({},3);assert.equal(reads,3);
});


test('PTN standard controls expose fault, undo, pause/resume and rematch only with the matching backend capability',async()=>{
 const t=setup(),code='PTN-TST001',calls=[];
 const match={id:'m',station:1,round:0,seq:0,status:'in_progress',updatedAt:12,scoreA:0,scoreB:0,a:{name:'甲'},b:{name:'乙'},canScore:true,standardControls:true,faultActions:[{side:'A'}]};
 const room={ok:true,code,roomId:'room-generation',phase:'live',stations:1,updatedAt:321,bracket:[match],refereeSeatControl:{version:1,canInvite:false,canJoin:false,courts:{1:{revision:1,main:{uid:'buyer',name:'主裁'}}},requests:[]}};
 t.sandbox.window.engagementService.ticketRoomOperation=async p=>{calls.push({...p});if(p.action==='ticket-room-score'){if(p.command==='pause')match.status='paused';if(p.command==='resume')match.status='in_progress';match.updatedAt++;return {ok:true};}return JSON.parse(JSON.stringify(room));};
 await t.ui.openTicketRefereeSession(code,1);let html=t.ui.ticketRefereeSessionView();
 assert.match(html,/失誤 1\/2/);assert.match(html,/撤銷上一筆失誤/);assert.match(html,/本局重賽/);assert.match(html,/暫停比賽/);
 match.canSkip=true;await t.ui.handle('commerce-ticket-referee-refresh',{});assert.match(t.ui.ticketRefereeSessionView(),/跳過（PASS）/);await t.ui.handle('commerce-ticket-score',{dataset:{id:'m',command:'skip'}});assert.ok(calls.some(p=>p.command==='skip'));
 match.canSkip=false;await t.ui.handle('commerce-ticket-referee-refresh',{});assert.doesNotMatch(t.ui.ticketRefereeSessionView(),/跳過（PASS）/);
 const beforeSwap=calls.length;await t.ui.handle('commerce-ticket-swap-view',{dataset:{id:'m'}});assert.match(t.ui.ticketRefereeSessionView(),/ref-vs-arena standard swapped/);assert.equal(calls.length,beforeSwap);
 room.refereeSeatControl.courts[1].nextMatch={id:'next',seq:2,a:{name:'下一位甲'},b:{name:'下一位乙'}};await t.ui.handle('commerce-ticket-referee-refresh',{});assert.match(t.ui.ticketRefereeSessionView(),/下一場・第 3 場/);assert.match(t.ui.ticketRefereeSessionView(),/下一位甲 vs 下一位乙/);assert.doesNotMatch(t.ui.ticketRefereeSessionView(),/data-id="next"/);
 await t.ui.handle('commerce-ticket-score',{dataset:{id:'m',command:'fault',side:'A'}});assert.equal(calls.find(p=>p.command==='fault').side,'A');
 await t.ui.handle('commerce-ticket-score',{dataset:{id:'m',command:'pause'}});assert.match(t.ui.ticketRefereeSessionView(),/恢復比賽/);
 await t.ui.handle('commerce-ticket-score',{dataset:{id:'m',command:'resume'}});assert.match(t.ui.ticketRefereeSessionView(),/暫停比賽/);
 await t.ui.handle('commerce-ticket-score',{dataset:{id:'m',command:'rematch'}});assert.ok(calls.some(p=>p.command==='rematch'));
 match.standardControls=false;await t.ui.handle('commerce-ticket-referee-refresh',{});html=t.ui.ticketRefereeSessionView();assert.doesNotMatch(html,/data-command="(?:fault|rematch|pause|resume)"/);
 const count=calls.length;await t.ui.handle('commerce-ticket-score',{dataset:{id:'m',command:'rematch'}});assert.equal(calls.length,count);
});


test('PTN manager routes only server-listed cross-court and previous-result operations',async()=>{
 const t=setup({partner:true}),code='PTN-TST001',calls=[];t.sandbox.activeTab='management';
 const match=(id,station,completed=false)=>({id,station,completed,scoreA:completed?4:0,scoreB:0,a:{name:'甲'+id},b:{name:'乙'+id},canScore:!completed});
 const room={ok:true,code,roomId:'routing-fixture',phase:'live',stations:2,updatedAt:321,bracket:[match('active',1),match('waiting',2),match('previous',1,true)],courtControl:{version:1,targetCount:2,courts:[{station:1,currentMatchId:'active',swapTargets:['waiting'],previousMatchId:'previous',closed:false,draining:false},{station:2,closed:false,draining:false}],detached:[]}};
 t.sandbox.FormData=function(form){return Object.entries(form.values);};
 t.sandbox.window.engagementService.ticketRoomOperation=async data=>{calls.push({...data});return data.action==='ticket-room-stations'?{ok:true}:JSON.parse(JSON.stringify(room));};
 await t.ui.handle('commerce-open-ticket-room',{dataset:{id:code}});t.sandbox.activeTab='referee';
 const html=t.ui.ticketManagedTab('referee');assert.match(html,/跨台換場/);assert.match(html,/修正上一場/);
 const submit=async form=>t.listeners.submit({target:{closest:()=>form},preventDefault(){}});
 await submit({dataset:{commerceForm:'ticket-court-swap',station:'1',matchId:'active'},values:{targetMatchId:'waiting'}});
 assert.deepEqual(calls.at(-1),{action:'ticket-room-stations',code,roomId:room.roomId,expectedUpdatedAt:321,command:'swap',station:1,matchId:'active',targetMatchId:'waiting',operationId:'same-operation'});
 await t.ui.load('ticket-room-state');
 await submit({dataset:{commerceForm:'ticket-court-correct',station:'1',matchId:'previous'},values:{mode:'reset'}});
 assert.deepEqual(calls.at(-1),{action:'ticket-room-stations',code,roomId:room.roomId,expectedUpdatedAt:321,command:'correct',station:1,matchId:'previous',mode:'reset',operationId:'same-operation'});
 await t.ui.load('ticket-room-state');room.courtControl.courts[0].swapTargets=[];room.courtControl.courts[0].previousMatchId=null;await t.ui.load('ticket-room-state');
 assert.doesNotMatch(t.ui.ticketManagedTab('referee'),/data-commerce-form="ticket-court-(?:swap|correct)"/);
});

test('expansion ticket product is partner-only and checkout sends selected prepaid quantity',async()=>{
 const t=setup({partner:true}),c=t.ui.context();
 t.ui.shop();c.storeOpen=true;c.category='all';
 c.products=[{id:'tournament_expansion_1',name:'賽事擴充券',version:2,priceTwd:25,status:'published',audience:'partner_organizer',purchasable:true,delivery:{kind:'room_expansion',assetId:'tournament_expansion_1',quantity:1,durationDays:0}}];
 assert.match(t.ui.shop(),/tournament-expansion-1\.png/);
 t.setPartner(false);assert.doesNotMatch(t.ui.shop(),/tournament-expansion-1\.png/);
 t.setPartner(true);await t.ui.handle('commerce-product',{dataset:{id:'tournament_expansion_1'}});
 assert.match(t.ui.shop(),/data-expansion-quantity/);
 t.sandbox.document.querySelector=s=>s==='[data-expansion-quantity]'?{value:'5'}:{checked:true};
 c.storeOpen=false;await t.ui.handle('commerce-buy',{dataset:{id:'tournament_expansion_1'}});assert.equal(t.calls.length,0);
 c.storeOpen=true;await t.ui.handle('commerce-buy',{dataset:{id:'tournament_expansion_1'}});
 assert.equal(t.calls[0].quantity,5);assert.equal(t.calls[0].expectedVersion,2);
 assert.equal(t.calls[0].productId,'tournament_expansion_1');
 assert.equal(t.calls[0].roomCode,undefined);
});

test('owner sees room expansion balance and sends only chosen room generation and quantity',async()=>{
 const t=setup({partner:true}),c=t.ui.context(),code='PTN-EXP123';
 t.sandbox.activeTab='people';c.view='ticket-manage';c.ownedPtn={code};c.roomManageOpen=true;c.ticketRoomOpen=true;
 c.ticketRoom={ok:true,code,roomId:'room-generation',phase:'waiting',capacity:32,canAssignDelegate:true,expansionEnabled:true,expansionMaxCapacity:160};
 t.sandbox.window.engagementService.commerce=async p=>({ok:true,quantity:50});
 await t.ui.load('my-expansion-balance');
 assert.match(t.ui.ticketManagedTab('people'),/我的擴充券：50 張/);
 assert.match(t.ui.ticketManagedTab('people'),/擴充後正取上限：33 人/);
 const operations=[];
 t.sandbox.window.engagementService.ticketRoomOperation=async p=>{operations.push(JSON.parse(JSON.stringify(p)));return {ok:true,code,quantity:p.quantity,capacityAfter:40};};
 t.sandbox.FormData=function(form){return Object.entries(form.values);};
 const submit=async q=>t.listeners.submit({target:{closest:()=>({dataset:{commerceForm:'ticket-expand'},values:{quantity:String(q)}})},preventDefault(){}});
 await submit(51);assert.equal(operations.length,0);
 c.ticketRoom.canAssignDelegate=false;assert.doesNotMatch(t.ui.ticketManagedTab('people'),/使用擴充券/);await submit(8);assert.equal(operations.length,0);
 c.ticketRoom.canAssignDelegate=true;await submit(8);
 assert.deepEqual(operations,[{action:'ticket-room-expand',code,roomId:'room-generation',quantity:8,operationId:'same-operation'}]);
 assert.equal(c.expansionBalance,null);assert.equal(c.ticketRoom,null);
});
test('expansion admin draft uses the dedicated SKU and price; account switch clears balance',async()=>{
 const t=setup({partner:true});t.setAdmin(true);t.sandbox.activeTab='commerce-admin';t.ui.adminPage();
 await t.ui.handle('commerce-expansion-product',{});
 const c=t.ui.context();assert.equal(c.draft.id,'tournament_expansion_1');assert.equal(c.draft.priceTwd,20);assert.equal(c.draft.status,'draft');
 c.expansionBalance=50;t.setUid('other');assert.equal(t.ui.context().expansionBalance,undefined);
});

test('expansion UI clamps stale capacity to 192 and rejects oversized or unavailable balance',async()=>{
 const t=setup({partner:true}),c=t.ui.context(),code='PTN-EXP123';
 t.sandbox.activeTab='people';c.view='ticket-manage';c.ownedPtn={code};c.roomManageOpen=true;c.ticketRoomOpen=true;
 c.ticketRoom={ok:true,code,roomId:'room-generation',phase:'waiting',capacity:160,canAssignDelegate:true,expansionEnabled:true,expansionMaxCapacity:320};
 c.expansionBalance=200;
 const html=t.ui.ticketManagedTab('people');
 assert.match(html,/可擴充至 192 人/);
 assert.match(html,/name="quantity" min="1" max="32"/);
 const calls=[];
 t.sandbox.window.engagementService.ticketRoomOperation=async p=>{calls.push(JSON.parse(JSON.stringify(p)));return {ok:true,code,quantity:p.quantity,capacityAfter:192};};
 t.sandbox.FormData=function(form){return Object.entries(form.values);};
 const submit=async q=>t.listeners.submit({target:{closest:()=>({dataset:{commerceForm:'ticket-expand'},values:{quantity:String(q)}})},preventDefault(){}});
 await submit(33);assert.equal(calls.length,0);
 c.expansionBalance='200';await submit(1);assert.equal(calls.length,0);
 c.expansionBalance=200;
 c.ticketRoom.capacity=192;assert.doesNotMatch(t.ui.ticketManagedTab('people'),/使用擴充券/);await submit(1);assert.equal(calls.length,0);
 c.ticketRoom.capacity=160;c.ticketRoom.expansionMaxCapacity=176;
 assert.match(t.ui.ticketManagedTab('people'),/name="quantity" min="1" max="16"/);
 await submit(17);assert.equal(calls.length,0);
 c.ticketRoom.expansionMaxCapacity=320;
 await submit(32);
 assert.deepEqual(calls,[{action:'ticket-room-expand',code,roomId:'room-generation',quantity:32,operationId:'same-operation'}]);
});

test('expansion UI walks prepaid purchase, bank report, admin receipt and owner consumption across sessions',async()=>{
 const t=setup({partner:true}),code='PTN-EXP123',sku='tournament_expansion_1';
 const product={id:sku,name:'賽事擴充券',version:2,priceTwd:20,status:'published',audience:'partner_organizer',purchasable:true,delivery:{kind:'room_expansion',assetId:sku,quantity:1,durationDays:0}};
 let balance=0,capacity=160,order=null,sequence=0;
 const calls=[];
 t.sandbox.crypto.randomUUID=()=> 'expansion-flow-'+(++sequence);
 t.sandbox.FormData=function(form){return Object.entries(form.values);};
 const submit=(type,values)=>t.listeners.submit({target:{closest:()=>({dataset:{commerceForm:type},values})},preventDefault(){}});
 const response=()=>({ok:true,order:JSON.parse(JSON.stringify(order))});
 // Stateful service doubles test the real UI event routing only; backend
 // authorization, money and atomic inventory are covered by emulator tests.
 t.sandbox.window.engagementService.commerce=async p=>{
  calls.push(JSON.parse(JSON.stringify(p)));
  switch(p.action){
   case 'catalog':return {ok:true,storeOpen:true,products:[product]};
   case 'my-expansion-balance':return {ok:true,quantity:balance};
   case 'create-order':
    assert.equal(p.productId,sku);assert.equal(p.expectedVersion,2);assert.equal(p.quantity,40);
    assert.equal(p.roomCode,undefined);assert.equal(p.roomId,undefined);
    order={id:'EXP-ORDER',ownerUid:'buyer',buyerName:'Fixture',productSnapshot:{...product},
     expansionPurchase:{quantity:40,unitPriceTwd:20},amountTwd:800,paymentStatus:'pending',
     deliveryStatus:'not_started',createdAt:Date.now(),expiresAt:Date.now()+3600000,
     bankSnapshot:{bankName:'Fixture bank',bankCode:'000',branch:'Fixture',accountName:'Fixture',accountNumber:'000'}};
    return response();
   case 'report-payment':
    assert.equal(p.orderId,order.id);assert.equal(p.report.lastFive,'12345');
    order={...order,paymentStatus:'reported',report:p.report};return response();
   case 'order-detail':assert.equal(p.orderId,order.id);return response();
   case 'admin-confirm-payment':
    assert.equal(p.orderId,order.id);assert.equal(p.receivedAmountTwd,800);assert.equal(p.confirmed,true);
    assert.equal(p.paymentReference,'fixture-receipt');balance+=40;
    order={...order,paymentStatus:'paid',deliveryStatus:'delivered'};return response();
   default:throw Error('unexpected commerce action '+p.action);
  }
 };
 t.sandbox.window.engagementService.ticketRoomOperation=async p=>{
  calls.push(JSON.parse(JSON.stringify(p)));
  if(p.action==='ticket-room-state')return {ok:true,code,roomId:'room-generation',phase:'waiting',capacity,canAssignDelegate:true,expansionEnabled:true,expansionMaxCapacity:192};
  assert.equal(p.action,'ticket-room-expand');assert.equal(p.code,code);assert.equal(p.roomId,'room-generation');assert.equal(p.quantity,32);
  balance-=32;capacity+=32;return {ok:true,code,quantity:32,capacityAfter:capacity};
 };
 t.sandbox.activeTab='commerce-shop';t.ui.shop();await t.ui.load('catalog');
 await t.ui.handle('commerce-product',{dataset:{id:sku}});
 t.sandbox.document.querySelector=s=>s==='[data-expansion-quantity]'?{value:'40'}:{checked:true};
 await t.ui.handle('commerce-buy',{dataset:{id:sku}});
 assert.match(t.ui.shop(),/40 張/);assert.match(t.ui.shop(),/NT\$ 800/);assert.match(t.ui.shop(),/回報付款/);
 await submit('report',{lastFive:'12345',transferredAt:'2026-11-27T09:00',note:'fixture'});
 assert.match(t.ui.shop(),/等待 BXH 核對/);assert.equal(balance,0);
 // Separate super-admin session confirms the existing bank remittance.
 t.setUid('admin');t.setAdmin(true);t.setPartner(false);t.sandbox.activeTab='commerce-admin';t.ui.adminPage();
 await t.ui.handle('commerce-order',{dataset:{id:order.id}});
 assert.match(t.ui.adminPage(),/確認收款並交付/);
 await submit('confirm',{receivedAmountTwd:'800',paymentReference:'fixture-receipt'});
 assert.match(t.ui.adminPage(),/已交付/);assert.equal(balance,40);
 // Return to buyer, read server balance, then manage their own PTN.
 t.setUid('buyer');t.setAdmin(false);t.setPartner(true);t.sandbox.activeTab='people';
 const c=t.ui.context();c.view='ticket-manage';c.ownedPtn={code};c.roomManageOpen=true;c.ticketRoomOpen=true;
 await t.ui.load('my-expansion-balance');await t.ui.load('ticket-room-state');
 assert.match(t.ui.ticketManagedTab('people'),/我的擴充券：40 張/);
 await submit('ticket-expand',{quantity:'33'});
 assert.equal(calls.filter(p=>p.action==='ticket-room-expand').length,0);
 await submit('ticket-expand',{quantity:'32'});
 assert.equal(c.expansionBalance,null);assert.equal(c.ticketRoom,null);
 await t.ui.load('my-expansion-balance');await t.ui.load('ticket-room-state');
 assert.equal(c.expansionBalance,8);assert.equal(c.ticketRoom.capacity,192);
 assert.doesNotMatch(t.ui.ticketManagedTab('people'),/使用擴充券/);
 assert.equal(calls.filter(p=>p.action==='ticket-room-expand').length,1);
 assert.equal(new Set(calls.filter(p=>p.operationId).map(p=>p.operationId)).size,4);
});

function resultFixture(role){
 const t=setup({partner:role!=='referee'}),code='PTN-TST001',calls=[];
 t.setUid(role);
 const ctx=t.ui.context();
 const match={id:'final',round:0,seq:0,station:1,updatedAt:12,canScore:true,scoreA:3,scoreB:1,
  a:{name:'甲'},b:{name:'乙'},status:'in_progress',standardControls:true};
 const room={ok:true,code,roomId:'room-1',phase:'live',stations:1,bracket:[match],
  canAssignDelegate:role==='owner',refereeSeatControl:{version:1,courts:{1:{main:{uid:'referee'},revision:7}}},
  courtControl:{version:1,courts:[{station:1,currentMatchId:match.id}],detached:[]}};
 t.sandbox.activeTab='referee';
 t.sandbox.pendingModal=null;t.sandbox.openModal=mm=>{t.sandbox.pendingModal=mm;};
 let release;
 const ack=new Promise(resolve=>{release=resolve;});
 t.sandbox.window.engagementService.ticketRoomOperation=async p=>{
  calls.push({...p});
  if(p.action==='ticket-room-score'){
   if(p.command==='confirm'){match.completed=true;match.canScore=false;}
   else {await ack;match.scoreA++;match.updatedAt++;}
   return {ok:true,matchId:match.id,scoreA:match.scoreA,scoreB:match.scoreB,completed:!!match.completed};
  }
  return structuredClone(room);
 };
 async function start(){
  if(role==='referee')await t.ui.openTicketRefereeSession(code,1);
  else Object.assign(ctx,{view:'ticket-manage',ownedPtn:{code},ticketRoomOpen:true,roomManageOpen:true,ticketRoom:structuredClone(room)});
  return t.ui.handle('commerce-ticket-score',{dataset:{id:match.id,command:'score',side:'A',finish:'spin'}});
 }
 return {t,ctx,match,room,calls,start,release};
}

for(const role of ['owner','delegate','referee']){
 test('PTN '+role+' waits for acknowledged four points, then confirms exactly the displayed revision',async()=>{
  const f=resultFixture(role),scoring=f.start();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.t.sandbox.pendingModal,null);
  f.release();await scoring;
  const mm=f.t.sandbox.pendingModal;
  assert.equal(mm.type,'ptn-confirm-result');assert.equal(mm.winName,'甲');assert.equal(mm.winScore,4);
  assert.equal(f.calls.filter(p=>p.command==='confirm').length,0);
  await Promise.all([mm.onConfirm(),mm.onConfirm()]);
  const confirms=f.calls.filter(p=>p.command==='confirm');
  assert.equal(confirms.length,1);assert.equal(confirms[0].roomId,'room-1');assert.equal(confirms[0].matchUpdatedAt,13);
  assert.equal(confirms[0].expectedCourtRevision,role==='referee'?7:undefined);
 });
}
test('PTN delayed host score cannot open a result in another room with the same match ID',async()=>{
 const f=resultFixture('owner'),scoring=f.start();
 f.ctx.ownedPtn={code:'PTN-NEW001'};f.ctx.ticketRoom={...structuredClone(f.room),code:'PTN-NEW001',roomId:'room-2'};
 f.release();await scoring;
 assert.equal(f.t.sandbox.pendingModal,null);assert.equal(f.ctx.ticketRoom.bracket[0].scoreA,3);
 assert.equal(f.calls.filter(p=>p.command==='confirm').length,0);
});
test('PTN confirmed dialog rejects a later seat handover, match change or account switch',async()=>{
 for(const change of ['handover','revision','account','room']){
  const f=resultFixture('referee'),scoring=f.start();f.release();await scoring;
  const mm=f.t.sandbox.pendingModal,room=f.ctx.refereeSession.room;
  if(change==='handover')room.refereeSeatControl.courts[1].main.uid='next';
  if(change==='revision')room.bracket[0].updatedAt++;
  if(change==='account')f.t.setUid('next');
  if(change==='room')f.ctx.refereeSession={...f.ctx.refereeSession,room};
  assert.equal(mm.isCurrent(),false);await mm.onConfirm();
  assert.equal(f.calls.filter(p=>p.command==='confirm').length,0);
 }
});
test('PTN failed scoring or failed readback never opens a winner dialog',async()=>{
 for(const failAt of ['write','read']){
  const f=resultFixture('owner'),service=f.t.sandbox.window.engagementService,call=service.ticketRoomOperation;
  service.ticketRoomOperation=async p=>{
   if(p.action===(failAt==='write'?'ticket-room-score':'ticket-room-state'))throw Error('network-timeout');
   return call(p);
  };
  const scoring=f.start();f.release();await scoring;assert.equal(f.t.sandbox.pendingModal,null);
 }
});
test('PTN retry from a different managed room does not send the previous room result',async()=>{
 const f=resultFixture('owner'),scoring=f.start();f.release();await scoring;
 const mm=f.t.sandbox.pendingModal;
 f.t.sandbox.window.engagementService.ticketRoomOperation=async p=>{f.calls.push({...p});throw Error('network-timeout');};
 await mm.onConfirm();
 assert.equal(f.ctx.pending.payload.command,'confirm');
 f.ctx.ownedPtn={code:'PTN-NEW001'};f.ctx.ticketRoom={...f.ctx.ticketRoom,code:'PTN-NEW001',roomId:'room-2'};
 const before=f.calls.length;
 await f.t.ui.handle('commerce-retry',{});
 assert.equal(f.calls.length,before);assert.match(f.ctx.error,/返回原賽事/);
 f.ctx.order={id:'fixture-order'};
 await f.t.ui.handle('commerce-cancel',{});
 assert.equal(f.calls.length,before);assert.equal(f.ctx.pending.payload.command,'confirm');
});

test('partner chooses two activation vouchers, sees NT$600 and submits one checkout',async()=>{
 const t=setup({partner:true});t.ui.shop();
 const c=t.ui.context();c.storeOpen=true;c.products=[ticketOffer({activationQuantityLimit:100})];
 const id='tournament_activation_32';
 await t.ui.handle('commerce-product',{dataset:{id}});
 assert.match(t.ui.shop(),/購買張數<input[^>]*inputmode="numeric"/);
 const count={value:'2',matches:s=>s==='[data-expansion-quantity]'},total={};
 t.sandbox.document.querySelector=s=>s==='[data-expansion-total]'?total:s==='[data-expansion-quantity]'?count:{checked:true};
 t.listeners.input({target:count});
 assert.match(total.textContent,/合計 NT\$ 600/);
 await t.ui.handle('commerce-buy',{dataset:{id}});
 assert.equal(t.calls.length,1);
 assert.equal(t.calls[0].quantity,2);
 assert.equal(t.calls[0].productId,'activation-32-sku');
});

test('new shop products and tickets share a shopping cart with quantities, totals, and single retry-safe checkout',async()=>{
 const t=setup({partner:true});t.ui.shop();
 const c=t.ui.context();c.storeOpen=true;c.cartEnabled=true;
 c.products=[ticketOffer({activationQuantityLimit:100}),
  {id:'new-product',name:'新道具',status:'published',version:2,priceTwd:20,purchasable:true,delivery:{kind:'item',assetId:'new',quantity:1,durationDays:0}}];
 const act='tournament_activation_32';
 t.sandbox.document.querySelector=s=>s==='[data-expansion-quantity]'?{value:'2'}:{checked:true};
 await t.ui.handle('commerce-product',{dataset:{id:act}});
 assert.match(t.ui.shop(),/直接購買/);assert.match(t.ui.shop(),/放入購物車/);
 await t.ui.handle('commerce-cart-add',{dataset:{id:act}});
 await t.ui.handle('commerce-cart-add',{dataset:{id:'new-product'}});
 await t.ui.handle('commerce-cart-open',{});
 t.listeners.change({target:{dataset:{cartQuantity:'new-product'},value:'5'}});
 let html=t.ui.shop();assert.match(html,/購物車，7 件商品/);assert.match(html,/合計 NT\$ 700/);
 assert.equal(t.calls.length,0);
 t.setFail(true);await t.ui.handle('commerce-cart-checkout',{});
 assert.deepEqual(t.calls[0].lines,[{productId:'activation-32-sku',expectedVersion:4,quantity:2},{productId:'new-product',expectedVersion:2,quantity:5}]);
 assert.equal(c.cart.length,2);
 t.sandbox.window.engagementService.commerce=async p=>{assert.equal(p.operationId,t.calls[0].operationId);return {ok:true,order:{id:'CART',lines:[{},{}]}};};
 await t.ui.handle('commerce-retry',{});
 assert.equal(c.cart.length,0);assert.equal(c.order.id,'CART');
});
test('switching accounts isolates carts, removing a product restores the empty state',async()=>{
 const t=setup();t.ui.shop();const c=t.ui.context();c.cartEnabled=true;c.storeOpen=true;
 c.products=[{id:'skin',name:'外觀',priceTwd:99,version:1,purchasable:true,delivery:{kind:'skin'}}];
 await t.ui.handle('commerce-cart-add',{dataset:{id:'skin'}});
 t.setUid('other');assert.equal(t.ui.context().cart.length,0);
 t.setUid('buyer');t.ui.shop();assert.equal(t.ui.context().cart.length,1);
 await t.ui.handle('commerce-cart-open',{});await t.ui.handle('commerce-cart-remove',{dataset:{id:'skin'}});
 assert.match(t.ui.shop(),/購物車是空的/);
});

test('referee waits for settlement and shows the completed room only, including unpaid points and ties',async()=>{
 const {ui,sandbox}=setup({partner:true}),c=ui.context(),code='PTN-ABC123';
 sandbox.activeTab='referee';
 let publish;
 sandbox.window.cloudSync={subscribePublic(_,callback){publish=callback;return ()=>{};}};
 const room={ok:true,code,roomId:'current-room',phase:'live',championName:'<甲>',participants:[],updatedAt:10};
 Object.assign(c,{view:'ticket-manage',roomManageOpen:true,ticketRoomOpen:true,ownedPtn:{code},ticketRoom:room,success:'賽果已確認，選手已晉級。'});
 sandbox.window.engagementService.ticketRoomOperation=async()=>({...room,phase:'done'});
 const panel=()=>ui.ticketManagedTab('referee');
 assert.match(panel(),/結算中/);
 assert.doesNotMatch(panel(),/結算成功|選手已晉級|目前沒有可記分/);
 const players=['<甲>','乙','丙','丁'].map((name,i)=>({id:'p'+i,name}));
 const match=(a,b,round)=>({a:{playerId:a},b:{playerId:b},winnerId:b,scoreA:2,scoreB:4,bracket:'SE',round,completed:true});
 const final={cloudCode:code,id:room.roomId,archiveStatus:'completed',settlementPhase:'completed',players,championId:'p0',
  ladderSettlementStatus:'not-awarded',ladderNoAwardReason:'insufficient-eligible-players',
  matches:[match('p2','p0',0),match('p3','p1',0),match('p1','p0',1)]};
 publish({...final,id:'different-room'},10);
 publish({...final,settlementPhase:'pending'},10);
 assert.doesNotMatch(panel(),/結算成功/);
 publish(final,11);
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(panel(),/結算成功[\s\S]*4 : 2[\s\S]*最終排名[\s\S]*冠軍.*&lt;甲&gt;.*亞軍.*乙.*並列季軍.*丙、丁[\s\S]*未發放天梯積分/);
 assert.doesNotMatch(panel(),/<甲>|<dt>季軍|殿軍|已晉級/);
 assert.equal(ui.ticketManagementContext().phase,'done');
 publish({...final,matches:[...final.matches,{...match('p2','p3',0),bracket:'BZ'}]},12);
 assert.match(panel(),/季軍.*丁.*殿軍.*丙/);
 assert.doesNotMatch(panel(),/並列季軍/);
});

test('referee without seat controls receives final result while management is busy and ignores other rooms',()=>{
 const {ui,sandbox}=setup({partner:true}),c=ui.context(),code='PTN-ABC123';
 sandbox.activeTab='referee';
 let publish;
 sandbox.window.cloudSync={subscribePublic(_,callback){publish=callback;return ()=>{};}};
 const room={ok:true,code,roomId:'current-room',phase:'live',participants:[],updatedAt:10,bracket:[]};
 Object.assign(c,{view:'ticket-manage',roomManageOpen:true,ticketRoomOpen:true,ownedPtn:{code},ticketRoom:room});
 const panel=()=>ui.ticketManagedTab('referee');
 assert.doesNotMatch(panel(),/結算成功/);
 c.busy=true;
 const final={cloudCode:code,id:room.roomId,archiveStatus:'completed',settlementPhase:'completed',
  players:[{id:'a',name:'甲'},{id:'b',name:'乙'}],championId:'a',
  matches:[{a:{playerId:'a'},b:{playerId:'b'},winnerId:'a',scoreA:4,scoreB:1,bracket:'SE',round:0,completed:true}]};
 publish({...final,id:'old'},12);
 assert.doesNotMatch(panel(),/結算成功/);
 publish(final,13);
 assert.match(panel(),/結算成功[\s\S]*冠軍.*甲.*亞軍.*乙/);
 c.ticketRoom={...room,roomId:'new'};
 assert.doesNotMatch(panel(),/結算成功/);
});
