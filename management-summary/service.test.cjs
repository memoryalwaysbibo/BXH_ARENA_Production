'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {createSummaryHandler,FIELDS,registrationStatus}=require('./functions/service.cjs');
const NOW=Date.parse('2026-10-30T03:00:00Z');
const profile={role:'super_admin',active:true};
const grant={status:'active',scope:'contract',organizationId:'org',orderCode:'order',startsAtMs:NOW-1000,expiresAtMs:NOW+10000};
const room=(code,extra={})=>({code,name:'賽事 '+code,eventDate:'2026-11-01',updatedAt:1,createdBy:'owner',createdByRole:'admin',eventAuthority:'official',registrationEnabled:true,registrationStatus:'open',publishedAt:1,...extra});
const rooms=n=>Array.from({length:n},(_,i)=>room('BXH-'+String(i).padStart(6,'0'),{eventDate:'2026-11-'+String(i+1).padStart(2,'0')}));
function fixture(user=profile,data=rooms(12),parents={}){
 const reads=[],selections=[],wheres=[],rosterReads=[];
 const db={doc:path=>({path}),collection:path=>{const q={path,filters:[],where(...args){wheres.push(args);this.filters.push(args);return this;},select(...fields){selections.push(fields);this.fields=fields;return this;}};return q;},runTransaction:(fn,options)=>{assert.equal(options?.readOnly,true,'summary reads must use a lock-free read-only snapshot');return fn({get:async ref=>{
  reads.push(ref);
  if(ref.path.startsWith('users/')){const uid=ref.path.slice(6),value=uid==='actor'?user:parents[uid];return{exists:!!value,data:()=>value};}
  assert.ok(ref.fields,'all tournament reads must have an explicit Firestore projection');
  assert.ok(!ref.fields.includes('data')&&!ref.fields.includes('bracketView'));
  const valueAt=(row,key)=>key.split('.').reduce((value,part)=>value?.[part],row);
  const selected=data.filter(row=>ref.filters.every(([key,op,value])=>valueAt(row,key)===value));
  return{docs:selected.map(row=>({id:row.code,createTime:row.createTime,data:()=>{
   const projected={};for(const key of ref.fields){const value=valueAt(row,key);if(value===undefined)continue;
    const parts=key.split('.');let target=projected;for(const part of parts.slice(0,-1))target=target[part]||=( {} );target[parts.at(-1)]=value;
   }return projected;
  }}))};
 },getAll:async(...args)=>{
  assert.deepEqual(args.pop(),{fieldMask:['data']});
  const codes=args.map(ref=>ref.path.replace(/^tournaments\//,''));
  rosterReads.push(codes);
  return codes.slice().reverse().map(code=>({id:code,data:()=>({data:data.find(row=>row.code===code)?.data})}));
 }});}};
 const list=createSummaryHandler(db,{now:()=>NOW});
 return{reads,selections,wheres,rosterReads,call:(data={})=>list({auth:{uid:'actor'},data}),list};
}
test('Firestore projection returns five summaries and pagination never returns full runtime or registrations',async()=>{
 const data=rooms(12);data[11].data='sensitive full runtime';data[11].bracketView='sensitive bracket';data[11].players=[{email:'hidden'}];
 const t=fixture(profile,data),first=await t.call();
 assert.equal(first.items.length,5);assert.equal(first.counts.open,12);assert.equal(first.hasMore,true);
 assert.equal(first.items[0].eventDate,'2026-11-12');
 assert.equal(t.selections.length,1);assert.deepEqual(t.selections[0],FIELDS);
 assert.deepEqual(t.rosterReads,[first.items.map(item=>item.code)]);
 assert.ok(!JSON.stringify(first).includes('sensitive'));assert.ok(!JSON.stringify(first).includes('hidden'));
 const second=await t.call({cursor:first.nextCursor}),third=await t.call({cursor:second.nextCursor});
 assert.equal(second.items.length,5);assert.equal(third.items.length,2);assert.equal(third.hasMore,false);
 assert.equal(new Set([...first.items,...second.items,...third.items].map(row=>row.code)).size,12);
 assert.deepEqual(t.rosterReads.map(page=>page.length),[5,5,2]);
});
test('individual cards use room occupancy and configured capacity with a legacy and team fallback',async()=>{
 const guests=Array.from({length:24},(_,i)=>({id:'guest'+i,source:'onsite',checkedIn:false}));
 const data=[
  room('ONSITE',{capacity:24,confirmedCount:0,data:JSON.stringify({players:guests,waitlistPlayers:[{id:'wait'}]})}),
  room('MIXED',{capacity:3,confirmedCount:2,data:{players:[...guests.slice(0,2),{registrationId:'family_a'},{registrationId:'family_b'}]}}),
  room('EMPTY',{capacity:24,confirmedCount:1,data:{players:[]}}),
  room('LEGACY',{capacity:24,confirmedCount:7,data:'malformed'}),
  room('TEAM',{capacity:8,confirmedCount:2,battleMode:'team',data:{players:guests}})
 ];
 const t=fixture(profile,data),result=await t.call();
 const byCode=Object.fromEntries(result.items.map(item=>[item.code,[item.confirmedCount,item.capacity]]));
 assert.deepEqual(byCode,{ONSITE:[24,24],MIXED:[4,3],EMPTY:[0,24],LEGACY:[7,24],TEAM:[2,8]});
 assert.ok(!t.rosterReads.flat().includes('TEAM'));
 assert.ok(!JSON.stringify(result).includes('family_a'));
});
test('search finds names, room codes and locations beyond the first page without leaking unmatched rows',async()=>{
 const data=rooms(12);data[0].name='很早的雪山貓賽事';data[1].location='台南南區';
 const t=fixture(profile,data);
 for(const [search,name]of [['雪山貓',data[0].name],['bxh-000000',data[0].name],['南區',data[1].name]]){
  const result=await t.call({search});assert.equal(result.items.length,1);assert.equal(result.items[0].name,name);assert.equal(result.counts.all,1);
 }
});
test('state tabs classify full as open, future as upcoming and archived or cancelled as closed',async()=>{
 const data=[room('OPEN'),room('FULL',{registrationStatus:'full',capacity:32,confirmedCount:32}),room('FUTURE',{registrationStatus:'scheduled',registrationOpenAt:NOW+1000}),room('PAST',{registrationCloseAt:NOW-1000}),room('ARCHIVE',{archiveStatus:'completed'}),room('CANCELLED',{eventCancelled:true}),room('DRAFT',{registrationStatus:'draft',registrationEnabled:false})];
 const t=fixture(profile,data);const first=await t.call();assert.deepEqual(first.counts,{all:7,open:2,upcoming:1,closed:3,draft:1,live:0,done:1,registration_closed:2});
 assert.equal((await t.call({status:'upcoming'})).items[0].code,'FUTURE');assert.equal((await t.call({status:'draft'})).items[0].code,'DRAFT');
 assert.equal(registrationStatus({registrationStatus:'scheduled',registrationEnabled:true,registrationOpenAt:NOW-1,publishedAt:1},NOW),'open');
});
test('cursor is bound to actor, authorization scope, search, status and room type',async()=>{
 const t=fixture(),first=await t.call();for(const extra of [{search:'別的'},{status:'closed'},{kind:'community'}])await assert.rejects(t.call({...extra,cursor:first.nextCursor}),/invalid-cursor/);
 await assert.rejects(t.call({cursor:'broken'}),/invalid-cursor/);
});
test('deleted cursor anchor does not skip the next remaining room',async()=>{
 const data=rooms(12),t=fixture(profile,data),first=await t.call();const anchor=first.items.at(-1).code;
 data.splice(data.findIndex(row=>row.code===anchor),1);const second=await t.call({cursor:first.nextCursor});assert.equal(second.items.length,5);assert.ok(!second.items.some(item=>first.items.some(old=>old.code===item.code)));
});
test('BXH staff and administrators can search general rooms separately from official events',async()=>{
 const data=[room('BXH-OFFICIAL'),room('BXH-COMMUNITY',{eventAuthority:'community'})];
 for(const role of ['staff','admin','super_admin']){
  const t=fixture({role,active:true},data);
  const result=await t.call({mode:'admin',kind:'community',search:'bxh-community'});
  assert.deepEqual(result.items.map(row=>row.code),['BXH-COMMUNITY']);
  assert.deepEqual((await t.call()).items.map(row=>row.code),['BXH-OFFICIAL']);
 }
});
test('community summaries are denied outside the active BXH staff and administrator scope',async()=>{
 for(const [user,mode] of [
  [{role:'player',active:true},'admin'],
  [{role:'staff',active:false},'admin'],
  [{role:'staff',active:true,isTestAccount:true},'admin'],
  [{role:'player',active:true,partnerOrganizer:grant},'partner_organizer'],
  [{role:'player',active:true},'event_staff']
 ]){
  const t=fixture(user);
  await assert.rejects(t.call({mode,kind:'community'}),/permission-denied/);
  assert.equal(t.selections.length,0);
 }
});
test('ordinary, disabled, deleted, frozen and inactive accounts cannot read summaries',async()=>{
 for(const user of [{role:'player',active:true},{role:'admin',active:false},{role:'admin',active:true,deleted:true},{role:'admin',active:true,accountStatus:'frozen'}]){
  const t=fixture(user);await assert.rejects(t.call(),/permission-denied/);assert.equal(t.selections.length,0);
 }
 await assert.rejects(fixture().list({data:{}}),/unauthenticated/);
});
test('tester accounts only see their own marked test rooms, including test-flagged admin accounts',async()=>{
 const data=[room('OWN',{eventAuthority:'test',createdBy:'actor',testMode:true}),room('FOREIGN',{eventAuthority:'test',createdBy:'other',testMode:true}),room('UNMARKED',{eventAuthority:'test',createdBy:'actor'}),room('OFFICIAL')];
 for(const user of [{role:'tester',active:true},{role:'admin',active:true,isTestAccount:true}])assert.deepEqual((await fixture(user,data).call()).items.map(row=>row.code),['OWN']);
});
test('partner organizer scope is limited to the live owner, organization and contract',async()=>{
 const user={role:'player',active:true,partnerOrganizer:grant};
 const data=[room('OWN',{createdBy:'actor',createdByRole:'partner_organizer',partnerOrganizationCode:'org',partnerContractOrderCode:'order'}),room('BXH'),room('OTHER',{createdBy:'other',createdByRole:'partner_organizer',partnerOrganizationCode:'org',partnerContractOrderCode:'order'}),room('OLD',{createdBy:'actor',createdByRole:'partner_organizer',partnerOrganizationCode:'org',partnerContractOrderCode:'old'})];
 const t=fixture(user,data);assert.deepEqual((await t.call({mode:'partner_organizer'})).items.map(row=>row.code),['OWN']);
 for(const patch of [{expiresAtMs:NOW},{startsAtMs:NOW+1},{orderCode:null},{status:'revoked'}])await assert.rejects(fixture({...user,partnerOrganizer:{...grant,...patch}},data).call({mode:'partner_organizer'}),/permission-denied/);
});
test('event staff require accepted assignment and a still-effective parent organizer authorization',async()=>{
 const user={role:'player',active:true};const parent={role:'player',active:true,partnerOrganizer:grant};
 const assignment={targetUid:'actor',organizerUid:'owner',organizationId:'org',parentFingerprint:'contract:order',status:'accepted'};
 const data=[room('EVENT',{createdByRole:'partner_organizer',partnerOrganizationCode:'org',partnerContractOrderCode:'order',eventStaffAssignments:{actor:assignment}}),room('UNINVITED')];
 const t=fixture(user,data,{owner:parent});assert.equal((await t.call({mode:'event_staff'})).items.length,1);
 assert.ok(t.selections[0].includes('eventStaffAssignments.actor'));assert.ok(!JSON.stringify(await t.call({mode:'event_staff'})).includes('parentFingerprint'));
 parent.partnerOrganizer={...grant,status:'revoked'};assert.equal((await t.call({mode:'event_staff'})).items.length,0);
});
test('invalid inputs fail before any database query',async()=>{
 const t=fixture();for(const data of [{status:'mine'},{kind:'private'},{mode:'super_admin'},{search:'x'.repeat(121)},{cursor:123}])await assert.rejects(t.call(data),/invalid-/);assert.equal(t.reads.length,0);
});

test('last managed room is ranked before live rooms even beyond the first page; cursors preserve all rows',async()=>{
 const data=rooms(17);data[4].tournamentPhase='live';data[5].tournamentPhase='settling';
 const t=fixture(profile,data),seen=[];let cursor=null;
 do{const result=await t.call({status:'all',pinCode:'BXH-000000',cursor});seen.push(...result.items);cursor=result.nextCursor;}while(cursor);
 assert.equal(seen[0].code,'BXH-000000');assert.equal(seen[1].tournamentPhase,'settling');assert.equal(seen[2].tournamentPhase,'live');
 assert.equal(seen.length,17);assert.equal(new Set(seen.map(x=>x.code)).size,17);
 const first=await t.call({status:'all',pinCode:'BXH-000000'});
 await assert.rejects(t.call({status:'all',pinCode:'BXH-000001',cursor:first.nextCursor}),/invalid-cursor/);
});
test('updatedAt changes never shuffle same-day room cards',async()=>{
 const data=[room('BXH-AAAAAA',{updatedAt:1}),room('BXH-BBBBBB',{updatedAt:999})];const t=fixture(profile,data);
 assert.deepEqual((await t.call({status:'all'})).items.map(x=>x.code),['BXH-AAAAAA','BXH-BBBBBB']);
 data[0].updatedAt=10000;assert.deepEqual((await t.call({status:'all'})).items.map(x=>x.code),['BXH-AAAAAA','BXH-BBBBBB']);
});
test('live, completed and registration-closed filters are distinct and pin cannot bypass scope or search',async()=>{
 const data=[room('BXH-AAAAAA'),room('BXH-BBBBBB',{tournamentPhase:'live'}),room('BXH-CCCCCC',{tournamentPhase:'done'}),room('BXH-DDDDDD',{registrationStatus:'closed'}),room('BXH-EEEEEE',{tournamentPhase:'settling'})];
 const t=fixture(profile,data);
 for(const [status,expected] of [['open',['BXH-AAAAAA']],['live',['BXH-BBBBBB','BXH-EEEEEE']],['done',['BXH-CCCCCC']],['registration_closed',['BXH-DDDDDD']]]){
  const r=await t.call({status,pinCode:'BXH-AAAAAA'});assert.deepEqual(r.items.map(x=>x.code),expected);assert.equal(r.counts[status],expected.length);
 }
 assert.equal((await t.call({status:'all',search:'DDDDDD',pinCode:'BXH-AAAAAA'})).items[0].code,'BXH-DDDDDD');
 const tester={role:'tester',active:true};assert.equal((await fixture(tester,data).call({status:'all',pinCode:'BXH-AAAAAA'})).items.length,0);
});

test('V6 room type filtering, counts and five-row pagination precede room data reads',async()=>{
 const data=rooms(16).map((r,i)=>({...r,ladderMode:i%2?'general':'ranked'}));
 data.push(room('BXH-COM001',{eventAuthority:'community',ladderMode:'general'}));
 const t=fixture(profile,data),q={viewVersion:6,roomType:'ranked',status:'all'},first=await t.call(q);
 assert.equal(first.viewVersion,6);assert.equal(first.roomType,'ranked');assert.equal(first.counts.all,8);
 assert.deepEqual(first.items.map(x=>x.code),['BXH-000000','BXH-000002','BXH-000004','BXH-000006','BXH-000008']);
 assert.deepEqual(t.rosterReads[0],first.items.map(x=>x.code));
 const second=await t.call({...q,cursor:first.nextCursor});assert.equal(second.items.length,3);assert.equal(second.hasMore,false);
 await assert.rejects(t.call({...q,roomType:'general',cursor:first.nextCursor}),/invalid-cursor/);
 await assert.rejects(t.call({viewVersion:6,kind:'community',roomType:'general'}),/invalid-argument/);
 const general=await t.call({...q,roomType:'general'});assert.equal(general.counts.all,8);assert(general.items.every(x=>x.ladderMode==='general'&&x.eventAuthority!=='community'));
 assert.deepEqual((await t.call({viewVersion:6,kind:'community',status:'all'})).items.map(x=>x.code),['BXH-COM001']);
});
test('V6 scheduling order uses start time, event date, immutable creation time and registration opening time',async()=>{
 const r=(code,extra)=>room(code,{ladderMode:'ranked',...extra});
 const data=[r('LIVE-B',{tournamentPhase:'live',eventDate:'2026-10-30',startAt:'15:00'}),r('LIVE-A',{tournamentPhase:'live',eventDate:'2026-10-30',startAt:'13:00'}),
 r('NEXT-B',{eventDate:'2026-11-03'}),r('NEXT-A',{eventDate:'2026-11-01'}),
 r('DONE-A',{archiveStatus:'completed',eventDate:'2026-10-20'}),r('DONE-B',{archiveStatus:'completed',eventDate:'2026-10-21'}),
 r('DRAFT-A',{registrationStatus:'draft',eventDate:'',createTime:{seconds:100}}),r('DRAFT-B',{registrationStatus:'draft',eventDate:'',createTime:{seconds:200}}),
 r('OPEN-LATE',{registrationStatus:'scheduled',registrationOpenAt:NOW+3000,eventDate:'2026-11-02'}),r('OPEN-EARLY',{registrationStatus:'scheduled',registrationOpenAt:NOW+1000,eventDate:'2026-11-04'}),
 r('CLOSED-A',{registrationStatus:'closed',eventDate:'2026-11-05'}),r('CLOSED-B',{registrationStatus:'closed',eventDate:'2026-11-06'})];
 const t=fixture(profile,data),q={viewVersion:6,roomType:'ranked'};
 for(const [status,expected] of [['live',['LIVE-A','LIVE-B']],['open',['NEXT-A','NEXT-B']],['done',['DONE-B','DONE-A']],['draft',['DRAFT-B','DRAFT-A']],['upcoming',['OPEN-EARLY','OPEN-LATE']],['registration_closed',['CLOSED-A','CLOSED-B']]]){
  const result=await t.call({...q,status});assert.deepEqual(result.items.map(x=>x.code),expected);
 }
 const seen=[];let cursor=null;do{const result=await t.call({...q,status:'all',cursor});seen.push(...result.items.map(x=>x.code));cursor=result.nextCursor;}while(cursor);
 assert.deepEqual(seen,['LIVE-A','LIVE-B','NEXT-A','OPEN-LATE','NEXT-B','OPEN-EARLY','CLOSED-A','CLOSED-B','DONE-B','DONE-A','DRAFT-B','DRAFT-A']);
 data.find(x=>x.code==='DRAFT-A').updatedAt=999999999;assert.equal((await t.call({...q,status:'draft'})).items[0].code,'DRAFT-B');
});

test('V7 counts published rooms before pagination and groups scheduled rooms under registration',async()=>{
 const data=[
  ['OPEN',{}],['SCHEDULED',{registrationOpenAt:NOW+1}],['FULL',{registrationStatus:'full'}],
  ['ENDTIME',{registrationCloseAt:NOW}],['MANUAL',{registrationStatus:'closed'}],
  ['LIVE',{tournamentPhase:'live'}],['SETTLE',{tournamentPhase:'settling'}],['DONE',{archiveStatus:'completed'}],
  ['VOID',{eventCancelled:true}],['DRAFT',{registrationStatus:'draft'}]
 ].map(([code,extra])=>room(code,{ladderMode:'ranked',...extra}));
 const t=fixture(profile,data),q={viewVersion:7,roomType:'ranked'};
 const all=await t.call({...q,status:'all'}),next=await t.call({...q,status:'all',cursor:all.nextCursor});
 assert.equal(all.viewVersion,7);assert.equal(all.items.length,5);
 assert.deepEqual(all.counts,{all:9,open:3,upcoming:0,closed:0,draft:1,live:2,done:1,registration_closed:2});
 assert.deepEqual([...all.items,...next.items].map(r=>r.code).sort(),data.map(r=>r.code).filter(c=>c!=='DRAFT').sort());
 for(const [status,codes] of Object.entries({open:['FULL','OPEN','SCHEDULED'],registration_closed:['ENDTIME','MANUAL'],live:['LIVE','SETTLE'],done:['DONE'],draft:['DRAFT']})){
  assert.deepEqual((await t.call({...q,status})).items.map(r=>r.code).sort(),codes);
 }
 await assert.rejects(t.call({...q,viewVersion:6,status:'all',cursor:all.nextCursor}),/invalid-cursor/);
});

test('V8 isolates partner rooms and sorts all candidates before paging',async()=>{
 const names=['龍','山','一','林','大','水','日'];
 const data=names.map((name,i)=>room('PTN-00000'+i,{name,ladderMode:'ranked',eventAuthority:'ticket',
  eventDate:i===0?'':'2026-12-0'+(8-i)}));
 const t=fixture(profile,[...data,room('BXH-000111',{ladderMode:'ranked'})]);
 const q={status:'all',roomType:'partner',viewVersion:8};
 for(const sort of ['stroke','date_asc','date_desc']){
  const first=await t.call({...q,sort}),second=await t.call({...q,sort,cursor:first.nextCursor});
  assert.equal(first.counts.all,7);assert.equal(second.hasMore,false);
  const namesInOrder=[...first.items,...second.items].map(r=>r.name);
  assert.equal(new Set(namesInOrder).size,7);
  if(sort==='stroke'){assert.equal(namesInOrder[0],'一');assert.equal(namesInOrder.at(-1),'龍');}
  else {assert.equal(namesInOrder.at(-1),'龍');assert.equal(namesInOrder[0],sort==='date_asc'?'日':'山');}
  await assert.rejects(t.call({...q,cursor:first.nextCursor}),/invalid-cursor/);
 }
 assert.deepEqual((await t.call({...q,roomType:'ranked'})).items.map(r=>r.code),['BXH-000111']);
 assert.equal((await t.call({...q,viewVersion:7,roomType:'ranked'})).counts.all,8);
});
test('ticket schedule epoch supplies the local date when eventDate is absent',async()=>{
 const t=fixture(profile,[room('PTN-123456',{eventAuthority:'ticket',eventDate:'',startAt:Date.parse('2026-12-07T16:05:00Z')})]);
 const {items}=await t.call({status:'all',roomType:'partner',viewVersion:8});
 assert.equal(items[0].eventDate,'2026-12-08');assert.equal(items[0].startAt,'00:05:00');
});
