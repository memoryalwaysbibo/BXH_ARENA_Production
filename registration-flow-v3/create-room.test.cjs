'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createRoomHandler}=require('./create-room.cjs');
function fixture(role='super_admin',now=1){
 const data=new Map([['users/actor',{active:true,role}]]);
 const ref=path=>({path,collection:n=>ref(path+'/'+n),doc:n=>ref(path+'/'+n)});
 const db={doc:ref,async runTransaction(fn){
  const draft=structuredClone(data);
  const result=await fn({getAll:async(...refs)=>refs.map(r=>({exists:draft.has(r.path),data:()=>draft.get(r.path)})),
   create:(r,v)=>{assert(!draft.has(r.path));draft.set(r.path,v);}});
  for(const [k,v] of draft)data.set(k,v);return result;
 }};
 const create=createRoomHandler({db,clock:()=>now,newCode:()=> 'BXH-ABC123',newId:()=> 'new-room'});
 const input={operationId:'create-001',name:'V3',location:'Arena',eventDate:'2027-01-01',startAt:'13:00',stations:4,capacity:192,registrationOpenAt:10,registrationCloseAt:100,cancellationDeadline:90};
 return {data,call:(patch={},app={})=>create({auth:{uid:'actor'},app,data:{...input,...patch}})};
}
test('super admin atomically creates new V3 draft and zero ledger; replay is safe',async()=>{
 const f=fixture(),r=await f.call();
 assert.equal(r.code,'BXH-ABC123');
 const room=f.data.get('tournaments/'+r.code),pub=f.data.get('publicTournaments/'+r.code),ledger=f.data.get('tournaments/'+r.code+'/registrationV3State/ledger');
 assert.equal(room.ownerUid,'actor');assert.equal(room.registrationFlowVersion,3);
 assert.equal(pub.registrationFlowVersion,3);assert.equal(pub.visibility,'private');
 assert.equal(ledger.capacity,192);assert.equal(ledger.occupiedCount,0);
 assert.equal((await f.call()).replayed,true);
 await assert.rejects(f.call({name:'Changed'}),/operation-conflict/);
});
test('ordinary admins cannot create V3 and App Check is required',async()=>{
 const f=fixture('admin');await assert.rejects(f.call(),/super-admin-required/);assert.equal(f.data.size,1);
 await assert.rejects(fixture().call({},null),/app-check-required/);
});
test('existing legacy room code never overwritten',async()=>{
 const f=fixture();f.data.set('tournaments/BXH-ABC123',{registrationFlowVersion:2});
 await assert.rejects(f.call(),/room-code-conflict/);
 assert.equal(f.data.get('tournaments/BXH-ABC123').registrationFlowVersion,2);
});
test('optional shared settings are persisted to both room projections',async()=>{
 const f=fixture(),settings={registrationFee:150,eventDescription:'Activity',registrationNotes:'Bring gear',checkin:'12:30',checkinRequired:false,checkinLeadMinutes:30};
 const r=await f.call(settings);
 const room=f.data.get('tournaments/'+r.code),pub=f.data.get('publicTournaments/'+r.code);
 for(const [key,value] of Object.entries(settings)){
  assert.equal(room[key],value);assert.equal(pub[key],value);
  assert.equal(JSON.parse(room.data).meta[key],value);
  assert.equal(JSON.parse(pub.bracketView).meta[key],value);
 }
 await assert.rejects(f.call({...settings,registrationFee:151}),/operation-conflict/);
});
test('invalid optional settings fail before any writes',async()=>{
 const f=fixture();await assert.rejects(f.call({checkin:'25:00'}),/invalid-room-settings/);
 await assert.rejects(f.call({registrationFee:-1}),/invalid-room-settings/);
 assert.equal(f.data.size,1);
});
test('individual competition settings persist consistently in A and B projections',async()=>{
 for(const formatType of ['single','double','roundrobin']){
  const f=fixture(),settings={formatType,ladderMode:'ranked',battleMode:'individual',playMode:'standard',bronzeMatch:formatType==='single'};
  const r=await f.call(settings);
  const room=f.data.get('tournaments/'+r.code),pub=f.data.get('publicTournaments/'+r.code);
  for(const [key,value] of Object.entries(settings)){
   assert.equal(room[key],value);assert.equal(pub[key],value);
   assert.equal(JSON.parse(room.data).meta[key],value);
   assert.equal(JSON.parse(pub.bracketView).meta[key],value);
  }
 }
});
test('unsupported competition combinations do not create a room',async()=>{
 const f=fixture();
 for(const settings of [{battleMode:'team'},{playMode:'enchantment',formatType:'double'},{ladderMode:'ranked',bronzeMatch:false},{formatType:'double',bronzeMatch:true}])
  await assert.rejects(f.call(settings),/invalid-room-settings/);
 assert.equal(f.data.size,1);
});
test('general room can select game ID but ranked room cannot',async()=>{
 const f=fixture(),r=await f.call({participantNameMode:'gameId'});
 assert.equal(f.data.get('tournaments/'+r.code).participantNameMode,'gameId');
 assert.equal(JSON.parse(f.data.get('publicTournaments/'+r.code).bracketView).meta.participantNameMode,'gameId');
 await assert.rejects(fixture().call({participantNameMode:'gameId',ladderMode:'ranked'}),/invalid-room-settings/);
});
test('venue navigation survives creation in both room projections',async()=>{
 const f=fixture(),venue={name:'Arena',address:'Taipei',googleMapsUrl:'https://maps.app.goo.gl/Example',navigationEnabled:true};
 const r=await f.call({location:'Arena｜Taipei',venue});
 const room=f.data.get('tournaments/'+r.code),pub=f.data.get('publicTournaments/'+r.code);
 for(const value of [JSON.parse(room.data),JSON.parse(pub.bracketView)])assert.deepEqual(value.eventInfo.venue,{...venue,legacyText:'Arena｜Taipei'});
 await assert.rejects(f.call({location:'Arena｜Taipei',venue:{...venue,navigationEnabled:false}}),/operation-conflict/);
});
test('invalid venue links or mismatched location fail before creation',async()=>{
 const f=fixture();
 await assert.rejects(f.call({venue:{name:'Arena',googleMapsUrl:'https://example.com/maps',navigationEnabled:true}}),/invalid-room-settings/);
 await assert.rejects(f.call({venue:{name:'Other'}}),/invalid-room-settings/);
 assert.equal(f.data.size,1);
});

test('team room capacity counts teams within initial 192-player scope',async()=>{
 const f=fixture(),r=await f.call({battleMode:'team',teamSize:3,capacity:64});
 const room=f.data.get('tournaments/'+r.code);
 assert.equal(room.battleMode,'team');assert.equal(room.teamSize,3);assert.equal(room.capacity,64);
 assert.equal(JSON.parse(room.data).meta.teamSize,3);
 await assert.rejects(fixture().call({battleMode:'team',teamSize:3,capacity:65}),/invalid-room-settings/);
});

test('enchantment candidate preserves the existing general individual single-elimination pilot contract',async()=>{
 const f=fixture(),r=await f.call({playMode:'enchantment'});
 for(const doc of [f.data.get('tournaments/'+r.code),f.data.get('publicTournaments/'+r.code)]){
  const s=JSON.parse(doc.data||doc.bracketView);
  assert.equal(s.meta.enchantmentPilot,true);assert.equal(s.meta.playMode,'enchantment');
  assert.equal(s.meta.ladderMode,'general');assert.equal(s.meta.formatType,'single');assert.equal(s.meta.bronzeMatch,false);
 }
 for(const invalid of [{battleMode:'team',teamSize:3,capacity:2},{ladderMode:'ranked'},{bronzeMatch:true},{formatType:'roundrobin'}])
  await assert.rejects(fixture().call({playMode:'enchantment',...invalid}),/invalid-room-settings/);
});
test('optional scheduled start and private publication preference are preserved',async()=>{
 const f=fixture(),r=await f.call({startAt:'',registrationVisibility:'private'});
 const room=f.data.get('tournaments/'+r.code);
 assert.equal(room.startAt,'');assert.equal(room.registrationV3PublishVisibility,'private');
 assert.equal(f.data.get('publicTournaments/'+r.code).visibility,'private');
 await assert.rejects(f.call({startAt:'',registrationVisibility:'public'}),/operation-conflict/);
});

test('expired registration window leaves no orphaned cloud draft',async()=>{
 const f=fixture('super_admin',100);
 await assert.rejects(f.call(),/invalid-room-settings/);
 assert.equal(f.data.size,1);
});
