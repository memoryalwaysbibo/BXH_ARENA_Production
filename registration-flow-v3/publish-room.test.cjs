'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {documents}=require('./create-room.cjs');
const {createPublishHandler}=require('./publish-room.cjs');
function fixture(version=3,settings={}){
 const code='BXH-ABC123',room='tournaments/'+code,pub='publicTournaments/'+code,now=Date.parse('2027-01-01T09:00+08:00');
 const input={name:'V3',location:'Arena',capacity:192,stations:4,eventDate:'2027-01-01',startAt:'13:00',registrationOpenAt:now-1000,registrationCloseAt:now+3600000,cancellationDeadline:now+3600000,...settings};
 const x=documents({input,code,owner:'admin',roomId:'id',now});
 const data=new Map([[room,{...x.privateRoom,registrationFlowVersion:version}],[pub,{...x.publicRoom,registrationFlowVersion:version}],[room+'/registrationV3State/ledger',x.ledger],['users/admin',{active:true,role:'super_admin'}],['users/player',{active:true,role:'player'}]]);
 const ref=path=>({path,collection:n=>ref(path+'/'+n),doc:n=>ref(path+'/'+n)});
 const db={doc:ref,runTransaction:async fn=>{
  const draft=structuredClone(data),result=await fn({getAll:async(...refs)=>refs.map(r=>({exists:draft.has(r.path),data:()=>draft.get(r.path)})),update:(r,v)=>draft.set(r.path,{...draft.get(r.path),...v})});
  for(const [k,v] of draft)data.set(k,v);return result;
 }};
 const publish=createPublishHandler({db,clock:()=>now});
 return {data,room,pub,call:(uid='admin',extra={})=>publish({auth:{uid},app:{},data:{code,...extra}})};
}
test('authorized draft publication atomically enables both room copies',async()=>{
 const f=fixture();assert.equal((await f.call()).registrationStatus,'open');
 for(const path of [f.room,f.pub]){const doc=f.data.get(path);assert.equal(doc.registrationEnabled,true);assert.equal(doc.visibility,'public');}
 assert.equal(JSON.parse(f.data.get(f.room).data).meta.registrationEnabled,true);
 assert.equal((await f.call()).replayed,true);
});
test('legacy rooms and unrelated players cannot publish through V3',async()=>{
 for(const v of [1,2]){const f=fixture(v),before=structuredClone(f.data);await assert.rejects(f.call(),/registration-v3-required/);assert.deepEqual(f.data,before);}
 const f=fixture(),before=structuredClone(f.data);await assert.rejects(f.call('player'),/permission-denied/);assert.deepEqual(f.data,before);
});

test('ranked room can use a registration cutoff after scheduled start, as in V1',async()=>{
 const f=fixture(3,{ladderMode:'ranked',formatType:'single',battleMode:'individual',bronzeMatch:true,startAt:'15:00',
  registrationOpenAt:Date.parse('2027-01-01T10:00+08:00'),registrationCloseAt:Date.parse('2027-01-01T23:00+08:00'),
  cancellationDeadline:Date.parse('2027-01-02T02:00+08:00')});
 assert.equal((await f.call()).registrationStatus,'scheduled');
 assert.equal(f.data.get(f.room).registrationCloseAt,Date.parse('2027-01-01T23:00+08:00'));
});
test('expired or reversed registration window still rejects',async()=>{
 for(const settings of [{registrationCloseAt:Date.parse('2027-01-01T08:59+08:00')},{registrationOpenAt:Date.parse('2027-01-01T11:00+08:00')}])
  await assert.rejects(fixture(3,settings).call(),/invalid-room-settings/);
});
test('private published room preserves private visibility and can be reopened by authorized owner',async()=>{
 const f=fixture(3,{registrationVisibility:'private',startAt:''});
 assert.equal((await f.call()).ok,true);
 for(const path of [f.room,f.pub])assert.equal(f.data.get(path).visibility,'private');
 await assert.rejects(f.call('player',{action:'setVisibility',registrationVisibility:'public'}),/permission-denied/);
 assert.equal((await f.call('admin',{action:'setVisibility',registrationVisibility:'public'})).ok,true);
 for(const path of [f.room,f.pub])assert.equal(f.data.get(path).visibility,'public');
 assert.equal(JSON.parse(f.data.get(f.room).data).meta.startTime,'');
});
const schedule={action:'updateSchedule',eventDate:'2027-01-01',startAt:'20:00',checkin:'19:00',registrationOpenAt:Date.parse('2027-01-01T08:00+08:00'),registrationCloseAt:Date.parse('2027-01-01T22:00+08:00')};
test('republish after cutoff atomically updates both copies and preserves existing registrations and ledger',async()=>{
 const f=fixture();await f.call();
 for(const [path,key] of [[f.room,'data'],[f.pub,'bracketView']]){const room=f.data.get(path),s=JSON.parse(room[key]);room.registrationCloseAt=Date.parse('2027-01-01T08:30+08:00');room.registrationStatus='closed';s.meta.registrationCloseAt=room.registrationCloseAt;s.meta.registrationStatus='closed';s.players=[{id:'online_p',name:'P',checkedIn:true,source:'online'}];room[key]=JSON.stringify(s);}
 const ledger=f.data.get(f.room+'/registrationV3State/ledger');Object.assign(ledger,{occupiedCount:1,confirmedCount:1,sequence:1,revision:2,formalRevision:1});
 f.data.set(f.room+'/registrations/p',{uid:'p',status:'confirmed',attemptId:'attempt1'});const saved=structuredClone(f.data);
 const result=await f.call('admin',schedule);assert.equal(result.registrationStatus,'open');assert.equal(result.cancellationDeadline,schedule.registrationCloseAt+10800000);
 for(const [path,key] of [[f.room,'data'],[f.pub,'bracketView']]){const room=f.data.get(path),s=JSON.parse(room[key]);assert.equal(room.startAt,'20:00');assert.equal(s.meta.startTime,'20:00');assert.equal(room.registrationCloseAt,schedule.registrationCloseAt);assert.equal(s.meta.registrationCloseAt,schedule.registrationCloseAt);assert.equal(room.registrationStatus,'open');assert.equal(room.publishedAt,saved.get(path).publishedAt);assert.deepEqual(s.players,JSON.parse(saved.get(path)[key]).players);}
 assert.deepEqual(f.data.get(f.room+'/registrationV3State/ledger'),saved.get(f.room+'/registrationV3State/ledger'));assert.deepEqual(f.data.get(f.room+'/registrations/p'),saved.get(f.room+'/registrations/p'));
});
test('schedule edits reject invalid times, unauthorized users and actual started or drawn rooms',async()=>{
 const f=fixture();await f.call();const before=structuredClone(f.data);
 await assert.rejects(f.call('player',schedule),/permission-denied/);
 for(const x of [{startAt:'25:00'},{eventDate:'2027-02-30'},{registrationCloseAt:1},{registrationOpenAt:schedule.registrationCloseAt}])await assert.rejects(f.call('admin',{...schedule,...x}),/invalid-room-settings/);
 assert.deepEqual(f.data,before);
 const room=f.data.get(f.room),state=JSON.parse(room.data);state.bracketSize=8;room.data=JSON.stringify(state);await assert.rejects(f.call('admin',schedule),/permission-denied/);
 state.bracketSize=0;state.startedAt=1;room.data=JSON.stringify(state);await assert.rejects(f.call('admin',schedule),/permission-denied/);
 for(const v of [1,2])await assert.rejects(fixture(v).call('admin',schedule),/registration-v3-required/);
});
