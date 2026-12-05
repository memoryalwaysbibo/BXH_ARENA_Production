'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,fs.existsSync(path.join(__dirname,'commerce-ui.js'))?'commerce-ui.js':'../commerce-ui.js'),'utf8');
function setup(){
 const calls=[],listeners={},storage=new Map(),modals=[],confirms=[];let uid='host',epoch=1,partner=true,confirmValue=true,failed=false,malformed=false,reply=null;
 const code='PTN-GUEST1',roomId='fixture-room';
 const sandbox={window:{engagementService:{ticketRoomOperation:async p=>{
  calls.push(JSON.parse(JSON.stringify(p)));
  if(reply)return reply(p);
  if(failed)throw Error('network-request-failed');
  if(p.action==='ticket-room-start')return {ok:true,code:p.code,roomId:p.roomId,...(p.expectedExpansionCharge===undefined?{}:{expansion:{charged:p.expectedExpansionCharge,released:room.startConfirmationV1.expansionRelease,capacity:room.startConfirmationV1.baseCapacity+p.expectedExpansionCharge}})};
  return malformed?{ok:true}:{ok:true,code:p.code,roomId:p.roomId,rosterRevision:p.rosterRevision+1,changed:p.action==='ticket-room-guest-remove'?[p.guestId]:p.names.map((_,i)=>'g'+i)};
 }}},currentAuthUid:()=>uid,get engagementSessionEpoch(){return epoch;},isSuperAdmin:()=>false,isPartnerOrganizerMode:()=>partner,activeTab:'people',
 render(){},setTimeout(){},URL,Date,crypto:{randomUUID:()=> 'operation-test-123'},confirm:message=>{confirms.push(message);return confirmValue;},openModal:config=>modals.push(config),
 esc:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
 document:{addEventListener:(k,f)=>listeners[k]=f,querySelector:()=>({checked:true})},
 FormData:class{constructor(form){return Object.entries(form.values);}}};
 vm.createContext(sandbox);vm.runInContext(source,sandbox);
 const ui=sandbox.window.BXHCommerce,c=ui.context();
 c.view='ticket-manage';c.ownedPtn={code};c.ticketRoomOpen=true;c.roomManageOpen=true;
 const room={ok:true,code,roomId,name:'測試',phase:'waiting',rosterRevision:2,capacity:32,confirmedCount:2,eligibleCount:3,
  participants:[{name:'甲',registrationId:'r1'},{name:'乙',registrationId:'r2'}],onsiteGuestControl:{version:1,canEdit:true},
  onsiteGuests:[{id:'guest-1',name:'<訪客>',checkedIn:true}],onsiteCount:1,occupiedCount:3};
 c.ticketRoom=room;
 const submit=names=>listeners.submit({target:{closest:()=>({dataset:{commerceForm:'ticket-guest-add'},values:{names}})},preventDefault(){}});
 return {ui,c,room,calls,submit,storage,modals,confirms,sandbox,setReply:v=>reply=v,setFailed:v=>failed=v,setMalformed:v=>malformed=v,setConfirm:v=>confirmValue=v,setPartner:v=>partner=v,setUid:v=>{uid=v;epoch++}};
}
test('mixed roster displays both online and onsite with escaped local names and total occupancy',()=>{
 const t=setup(),html=t.ui.ticketManagedTab('people');
 assert.match(html,/正取選手（3 \/ 32）/);assert.match(html,/現場新增/);assert.match(html,/&lt;訪客&gt;/);
 assert.match(html,/data-action="commerce-ticket-guest-remove" data-id="guest-1"/);
 assert.match(html,/data-action="commerce-ticket-remove" data-id="r1"/);
 assert.match(t.ui.ticketManagedTab('registrations'),/正取名單（3 \/ 32）/);
});
test('new guest form lives in official people tools; old backend leaves it hidden',async()=>{
 const t=setup();await t.ui.handle('commerce-ticket-people-section',{dataset:{id:'tools'}});
 assert.match(t.ui.ticketManagedTab('people'),/data-commerce-form="ticket-guest-add"/);
 assert.match(t.ui.ticketManagedTab('people'),/剩餘名額：29 人/);
 delete t.room.onsiteGuestControl;assert.doesNotMatch(t.ui.ticketManagedTab('people'),/data-commerce-form="ticket-guest-add"/);
 assert.match(t.ui.ticketManagedTab('people'),/同步最新正取名單/);
 await t.submit('新選手');assert.equal(t.calls.length,0);
});
test('batch form submits one scoped operation and preserves server revision',async()=>{
 const t=setup();await t.submit(' 新一\n\n新二 ');
 assert.deepEqual(t.calls,[{action:'ticket-room-guest-add',code:'PTN-GUEST1',roomId:'fixture-room',rosterRevision:2,names:['新一','新二'],confirmDistinct:false,operationId:'operation-test-123'}]);
 assert.equal(t.c.pending,null);assert.match(t.c.success,/已新增現場選手/);
});
test('guest remove uses guest ID, never online registration cancellation',async()=>{
 const t=setup();await t.ui.handle('commerce-ticket-guest-remove',{dataset:{id:'guest-1'}});
 assert.equal(t.calls[0].action,'ticket-room-guest-remove');assert.equal(t.calls[0].guestId,'guest-1');assert.equal(t.calls[0].registrationId,undefined);
});
test('locked, unsupported, exhausted, inconsistent or wrong-room data prevents edit',async()=>{
 for(const change of [t=>t.room.drawId='draw',t=>t.room.onsiteGuestControl.canEdit=false,t=>t.room.onsiteGuestControl.version=2,t=>t.room.occupiedCount=2,t=>t.c.ownedPtn.code='PTN-OTHER1',t=>t.setPartner(false)]){
  const t=setup();change(t);await t.submit('新選手');await t.ui.handle('commerce-ticket-guest-remove',{dataset:{id:'guest-1'}});assert.equal(t.calls.length,0);
 }
 const t=setup();t.room.participants=Array.from({length:31},(_,i)=>({name:'p'+i,registrationId:'r'+i}));t.room.confirmedCount=31;t.room.occupiedCount=32;
 await t.submit('新選手');assert.equal(t.calls.length,0);
});
test('same name must be confirmed, and same-name intent is explicit',async()=>{
 const t=setup();t.setConfirm(false);await t.submit('甲');assert.equal(t.calls.length,0);
 t.setConfirm(true);await t.submit('甲');assert.equal(t.calls[0].confirmDistinct,true);
});
test('unconfirmed write keeps original operation for retry and does not duplicate payload',async()=>{
 const t=setup();t.setMalformed(true);await t.submit('新一');assert.ok(t.c.pending);
 t.setMalformed(false);await t.ui.handle('commerce-retry',{});assert.equal(t.calls.length,2);assert.deepEqual(t.calls[0],t.calls[1]);assert.equal(t.c.pending,null);
});
test('account switch discards local guest draft and pending state of previous account',async()=>{
 const t=setup();t.setFailed(true);await t.submit('新一');assert.ok(t.c.pending);t.setUid('new-user');
 assert.equal(t.ui.context().pending,null);assert.equal(t.ui.context().guestDraft,undefined);
});

function startFixture({eligible=34,reserved=2,early=false}={}){
 const t=setup(),base=32;
 Object.assign(t.room,{name:'<賽事>',capacity:base+reserved,eligibleCount:eligible,stations:4,ticketStatus:'reserved',drawId:'draw-1',drawReady:true,startAt:Date.now()+(early?3600000:-3600000),
  startConfirmationV1:{version:1,baseCapacity:base,reserved,eligibleCount:eligible,activationCharge:1,expansionCharge:Math.max(0,eligible-base),expansionRelease:reserved-Math.max(0,eligible-base),battleMode:'individual',formatType:'single',playMode:'standard'}});
 return t;
}
test('PTN normal open modal shows full official information and combined ticket settlement; submit only on confirmation',async()=>{
 const t=startFixture();await t.ui.handle('commerce-ticket-start',{});assert.equal(t.modals.length,1);assert.equal(t.confirms.length,0);assert.equal(t.calls.length,0);
 const m=t.modals[0];assert.equal(m.title,'正式開賽確認');assert.equal(m.confirmLabel,'確認正式開賽');assert.equal(m.cancelLabel,'返回檢查');
 for(const label of ['34 人','4 台','個人戰','單淘汰賽','標準規則','啟動券基本容量','本次正式扣除擴充券','解除預留並返還','參賽名單'])assert.ok(m.message.includes(label),label);
 assert.match(m.message,/&lt;賽事&gt;/);assert.doesNotMatch(m.message,/尚未到預定開賽時間/);
 await m.onConfirm();assert.equal(t.calls.length,1);assert.equal(t.calls[0].expectedExpansionCharge,2);assert.equal(t.calls[0].drawId,'draw-1');assert.equal(t.calls[0].confirmEarlyStart,false);
});
test('early start uses one modal with warning and release count; no extra browser confirmation',async()=>{
 const t=startFixture({eligible:33,reserved:5,early:true});await t.ui.handle('commerce-ticket-start',{});const m=t.modals[0];
 assert.equal(t.modals.length,1);assert.equal(t.confirms.length,0);assert.equal(m.confirmLabel,'確認提前開賽');
 assert.match(m.message,/尚未到預定開賽時間/);assert.match(m.message,/解除預留並返還<\/dt><dd>4 張/);
 await m.onConfirm();assert.equal(t.calls[0].confirmEarlyStart,true);assert.equal(t.calls[0].expectedExpansionCharge,1);
});
test('no actual expansion still shows zero charge and all held tickets returned',async()=>{
 const t=startFixture({eligible:30,reserved:2});await t.ui.handle('commerce-ticket-start',{});assert.match(t.modals[0].message,/本次正式扣除擴充券<\/dt><dd><strong>0 張/);assert.match(t.modals[0].message,/解除預留並返還<\/dt><dd>2 張/);
 await t.modals[0].onConfirm();assert.equal(t.calls[0].expectedExpansionCharge,0);
});
test('invalid preview or unconfirmed draw blocks modern start; old PTN keeps original confirm',async()=>{
 const t=startFixture();t.room.startConfirmationV1.expansionCharge=1;await t.ui.handle('commerce-ticket-start',{});assert.equal(t.modals.length,0);assert.equal(t.calls.length,0);assert.match(t.c.error,/無法確認/);
 const u=startFixture();u.room.drawReady=false;await u.ui.handle('commerce-ticket-start',{});assert.equal(u.modals.length,0);assert.equal(u.calls.length,0);
 const old=startFixture();delete old.room.startConfirmationV1;await old.ui.handle('commerce-ticket-start',{});assert.equal(old.modals.length,0);assert.equal(old.confirms.length,1);assert.equal(old.calls.length,1);assert.equal(old.calls[0].expectedExpansionCharge,undefined);
});
test('stale confirmation cannot start after roster, draw, room, tab or account changes',async()=>{
 for(const change of [t=>t.room.rosterRevision++,t=>t.room.drawId='draw-2',t=>t.room.roomId='new-room',t=>t.sandbox.activeTab='settings',t=>t.setUid('other'),t=>t.setPartner(false),t=>t.room.startConfirmationV1.expansionRelease=1]){
  const t=startFixture();await t.ui.handle('commerce-ticket-start',{});change(t);await t.modals[0].onConfirm();assert.equal(t.calls.length,0);
 }
});

function fullFixture({available=2,maxCapacity=192,canAutoReserve=true}={}){
 const t=setup();t.room.participants=Array.from({length:31},(_,i)=>({name:'p'+i,registrationId:'r'+i}));t.room.confirmedCount=31;t.room.occupiedCount=32;
 t.room.expansionReservationControl={version:1,canAutoReserve,available:canAutoReserve?available:null,reserved:0,baseCapacity:32,maxCapacity};
 return t;
}
test('full room with inventory sends ordinary guest add automatically; no purchase or confirmation',async()=>{
 const t=fullFixture();await t.ui.handle('commerce-ticket-people-section',{dataset:{id:'tools'}});
 assert.match(t.ui.ticketManagedTab('people'),/可用 2 張/);assert.doesNotMatch(t.ui.ticketManagedTab('people'),/前往商城購買擴充券/);
 t.setReply(p=>({ok:true,code:p.code,roomId:p.roomId,rosterRevision:p.rosterRevision+1,changed:['g2','g3'],expansion:{newlyReserved:2,reserved:2,capacity:34}}));
 await t.submit('第33人\n第34人');assert.equal(t.calls.length,1);assert.equal(t.calls[0].action,'ticket-room-guest-add');assert.equal(t.modals.length,0);assert.equal(t.confirms.length,0);assert.match(t.c.success,/自動預留 2 張/);
});
test('zero or insufficient stock prompts purchase, no mutation, preserves input and routes category only on confirmation',async()=>{
 for(const available of [0,1]){const t=fullFixture({available});await t.ui.handle('commerce-ticket-people-section',{dataset:{id:'tools'}});
  await t.submit('第33人\n第34人');assert.equal(t.calls.length,0);assert.equal(t.modals.length,1);assert.match(t.modals[0].message,available===0?/擴充券 0 張/:/目前可用 1 張/);assert.equal(t.c.guestDraft.names,'第33人\n第34人');
  assert.match(t.ui.ticketManagedTab('people'),/前往商城購買擴充券/);assert.notEqual(t.c.category,'room_expansion');
  await t.modals[0].onConfirm();assert.equal(t.c.category,'room_expansion');assert.equal(t.calls.length,0);
 }
});
test('capacity ceiling or delegate cannot trigger auto reserve or purchase',async()=>{
 const t=fullFixture({maxCapacity:32,canAutoReserve:false});await t.submit('第33人');assert.equal(t.calls.length,0);assert.equal(t.modals.length,0);assert.match(t.c.error,/上限/);
 const u=fullFixture({canAutoReserve:false});await u.submit('第33人');assert.equal(u.calls.length,0);assert.equal(u.modals.length,0);
});
test('authoritative stock race refreshes once and opens precise shortage modal',async()=>{
 const t=fullFixture();t.setReply(p=>{if(p.action==='ticket-room-guest-add')throw Error('insufficient-expansion-tickets');if(p.action==='ticket-room-state')return {...t.room,expansionReservationControl:{...t.room.expansionReservationControl,available:0}};throw Error('unexpected')});
 await t.submit('第33人');assert.deepEqual(t.calls.map(p=>p.action),['ticket-room-guest-add','ticket-room-state']);assert.equal(t.c.pending,null);assert.equal(t.modals.length,1);assert.match(t.modals[0].message,/擴充券 0 張/);
});
