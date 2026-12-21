'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
process.env.PTN_TICKET_HOST=path.resolve(__dirname,'../registration-flow-v2/backend/ticket-host.cjs');
const {fixture}=require(path.resolve(process.env.PTN_MEMBER_FIXTURE));
const {test}=require('node:test');
const {pendingView}=require(path.join(path.dirname(process.env.PTN_MEMBER_FIXTURE),'registered.cjs'));
for(const hold of [false,true])test('owner tools > same-name results > '+(hold?'hold then link':'confirm directly')+' > refreshed roster',async()=>{
 const t=fixture(32),calls=[],listeners={};
 const operation=async d=>{
  calls.push(d.action);
  if(d.action!=='ticket-room-state')return t.call(d);
  const r=t.data[t.tr],s=JSON.parse(r.data);
  return {ok:true,name:'隔離測試',code:t.code,roomId:s.id,registeredOnsiteV1:true,phase:'waiting',rosterRevision:s.registrationRosterRevision,capacity:r.capacity,confirmedCount:r.confirmedCount,eligibleCount:s.players.length,participants:s.players.filter(p=>p.source==="online"),...pendingView(s,true)};
 };
 const sandbox={window:{engagementService:{ticketRoomOperation:operation}},currentAuthUid:()=>'owner',engagementSessionEpoch:1,isPartnerOrganizerMode:()=>true,isSuperAdmin:()=>false,activeTab:'people',
  render(){},setTimeout(){},URL,Date,crypto:require('node:crypto'),esc:v=>String(v??''),sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},
  document:{addEventListener:(k,f)=>listeners[k]=f,querySelector:()=>null},FormData:class{constructor(form){return Object.entries(form.values)}}};
 const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
 vm.runInNewContext(core.slice(core.indexOf('function peopleCategoryNav('),core.indexOf('function captureSettingsLayoutOpen('))+fs.readFileSync(path.join(__dirname,'../commerce-ui.js'),'utf8'),sandbox);
 const ui=sandbox.window.BXHCommerce,c=ui.context();
 Object.assign(c,{view:'ticket-manage',ownedPtn:{code:t.code},ticketRoomOpen:true,roomManageOpen:true,ticketRoom:await operation({action:'ticket-room-state'})});
 const click=(name,id)=>ui.handle('commerce-ticket-'+name,{dataset:{id}});
 await click('people-section','tools');
 const html=()=>ui.ticketManagedTab('people');
 assert.match(html(),/已註冊玩家現場報名/);
 await listeners.submit({target:{closest:()=>({dataset:{commerceForm:'ticket-member-search'},values:{query:'小明'}})},preventDefault(){}});
 assert.equal((html().match(/<b>小明<\/b>/g)||[]).length,2);assert.match(html(),/P-second/);
 assert.equal(t.data[t.tr].confirmedCount,32);
 const choose=hold?'member-hold':'member-confirm';
 await Promise.all([click(choose,'1'),click(choose,'1')]);
 if(hold){
  await click('refresh');
  assert.match(html(),/正取選手（33 \/ 33）/);assert.match(html(),/>小明（現場）<\/td>/);
  assert.match(html(),/確認帳號/);assert.match(html(),/P-second/);
  assert(!t.data[t.tr+'/registrations/second']);assert.equal(t.data[t.ip].quantity,4);
  const id=c.ticketRoom.memberSeats[0].id;
  await Promise.all([click('member-link',id),click('member-link',id)]);
  assert.equal(calls.filter(x=>x==='ticket-room-member-link').length,1);
 }
 assert.equal(c.pending,null);assert.equal(c.peopleSection,'confirmed');
 await click('refresh');
 assert.match(html(),/正取選手（33 \/ 33）/);assert.match(html(),/>小明<\/td>/);assert.doesNotMatch(html(),/小明（現場）/);
 assert.equal(calls.filter(x=>x===(hold?'ticket-room-member-hold':'ticket-room-member-add')).length,1);
 assert.equal(t.data[t.tr].confirmedCount,33);assert.equal(t.data[t.ip].quantity,4);
 assert(t.data[t.tr+'/registrations/second']);assert(!t.data[t.tr+'/registrations/first']);
});
