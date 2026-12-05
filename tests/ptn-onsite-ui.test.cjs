'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,fs.existsSync(path.join(__dirname,'commerce-ui.js'))?'commerce-ui.js':'../commerce-ui.js'),'utf8');
function setup(){
 const calls=[],listeners={},storage=new Map();let uid='host',epoch=1,partner=true,confirmValue=true,failed=false,malformed=false;
 const code='PTN-GUEST1',roomId='fixture-room';
 const sandbox={window:{engagementService:{ticketRoomOperation:async p=>{
  calls.push(JSON.parse(JSON.stringify(p)));
  if(failed)throw Error('network-request-failed');
  return malformed?{ok:true}:{ok:true,code:p.code,roomId:p.roomId,rosterRevision:p.rosterRevision+1,changed:p.action==='ticket-room-guest-remove'?[p.guestId]:p.names.map((_,i)=>'g'+i)};
 }}},currentAuthUid:()=>uid,get engagementSessionEpoch(){return epoch;},isSuperAdmin:()=>false,isPartnerOrganizerMode:()=>partner,activeTab:'people',
 render(){},setTimeout(){},URL,Date,crypto:{randomUUID:()=> 'operation-test-123'},confirm:()=>confirmValue,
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
 return {ui,c,room,calls,submit,storage,listeners,setFailed:v=>failed=v,setMalformed:v=>malformed=v,setConfirm:v=>confirmValue=v,setPartner:v=>partner=v,setUid:v=>{uid=v;epoch++}};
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

test('full onsite roster offers expansion in the same tools panel with zero stock, but never allows add',async()=>{
 const t=setup();t.room.participants=Array.from({length:31},(_,i)=>({name:'p'+i,registrationId:'r'+i}));t.room.confirmedCount=31;t.room.occupiedCount=32;
 Object.assign(t.room,{canAssignDelegate:true,expansionEnabled:true,expansionMaxCapacity:192});
 t.c.expansionBalance=0;await t.ui.handle('commerce-ticket-people-section',{dataset:{id:'tools'}});
 const html=t.ui.ticketManagedTab('people');
 assert.match(html,/正取名額已滿（32 \/ 32 人）/);
 assert.match(html,/<button class="btn btn-primary" disabled>新增現場選手/);
 assert.match(html,/我的擴充券：0 張/);assert.match(html,/前往商城購買擴充券/);
 assert.match(html,/<button class="btn btn-primary" disabled>使用擴充券/);
 await t.submit('第33人');assert.equal(t.calls.length,0);
 t.listeners.click({target:{closest:s=>s==='[data-ptn-expansion-shop]'?{disabled:false}:null}});
 assert.equal(t.c.category,'room_expansion');assert.equal(t.c.productId,'');
 t.c.expansionBalance=2;assert.match(t.ui.ticketManagedTab('people'),/<button class="btn btn-primary" >使用擴充券/);
});
test('full roster does not suggest buying expansion when capability is closed or max capacity reached',async()=>{
 const t=setup();await t.ui.handle('commerce-ticket-people-section',{dataset:{id:'tools'}});
 t.room.participants=Array.from({length:31},(_,i)=>({name:'p'+i}));t.room.confirmedCount=31;t.room.occupiedCount=32;
 let html=t.ui.ticketManagedTab('people');assert.match(html,/目前未開放擴充/);assert.doesNotMatch(html,/前往商城購買擴充券/);
 Object.assign(t.room,{capacity:192,confirmedCount:191,occupiedCount:192,expansionEnabled:true,expansionMaxCapacity:192,canAssignDelegate:true});
 t.room.participants=Array.from({length:191},(_,i)=>({name:'p'+i}));
 html=t.ui.ticketManagedTab('people');assert.match(html,/已達可擴充上限/);assert.doesNotMatch(html,/前往商城購買擴充券/);
});
