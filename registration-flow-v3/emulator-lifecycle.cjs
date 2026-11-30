'use strict';
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {createRoomHandler}=require('./create-room.cjs');
const {createApi}=require('./api.cjs');
const {createSummarySync}=require('./summary-sync.cjs');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8198');
assert.equal(process.env.GCLOUD_PROJECT,'demo-bxh-registration-v3');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const db=getFirestore(initializeApp({projectId:process.env.GCLOUD_PROJECT}));
async function runCase(settings,caseName){
 const suffix=randomBytes(5).toString('hex'),admin='admin-'+suffix,players=['a','b','c'].map(x=>x+'-'+suffix);
 const now=Date.now(),eventDate=new Date(now+86400000).toISOString().slice(0,10);
 const input={name:'Synthetic V3 '+caseName,location:'Emulator',capacity:2,stations:1,eventDate,startAt:'23:59',
 registrationOpenAt:now-1000,registrationCloseAt:now+3600000,cancellationDeadline:now+3600000,operationId:'create-'+suffix,...settings};
 const batch=db.batch();batch.set(db.doc('users/'+admin),{active:true,role:'super_admin'});
 for(const uid of players)batch.set(db.doc('users/'+uid),{active:true,role:'player',realName:uid,gameId:'Alias-'+uid,phone:'000',profileCompleted:true});
 await batch.commit();
 const created=await createRoomHandler({db})({auth:{uid:admin},app:{},data:input});
 const code=created.code,room=db.doc('tournaments/'+code),pub=db.doc('publicTournaments/'+code);
 let api=createApi({db});
 const call=(uid,action,extra={})=>api({auth:{uid},app:{},data:{code,action,...extra}});
 await assert.rejects(call(players[0],'publishRoom'),/permission-denied/);
 assert.equal((await call(admin,'publishRoom')).ok,true);
 const verifySettings=doc=>{
  const runtime=JSON.parse(doc.data||doc.bracketView);
  for(const [key,value] of Object.entries(settings)){
   if(key==='venue'){assert.deepEqual(runtime.eventInfo.venue,{...value,legacyText:input.location});continue;}
   if(key==='location')continue;
   assert.deepEqual(runtime.meta[key],value,key);
   assert.deepEqual(doc[key],value,key);
  }
  assert.equal(doc.registrationFlowVersion,3);
  assert.equal(doc.visibility,'public');
 };
 verifySettings((await room.get()).data());verifySettings((await pub.get()).data());
 const team=settings.battleMode==='team';
 const join=uid=>call(uid,'join',{operationId:'join-'+uid,...(team?{teamName:'Team '+uid,members:['A '+uid,'B '+uid,'C '+uid]}:{})});
 const [a,b]=await Promise.all([join(players[0]),join(players[1])]);
 assert.equal(a.status,'pending_review');assert.equal(b.status,'pending_review');
 await assert.rejects(join(players[2]),/full/);
 const page=await call(admin,'reviewPage',{limit:1});assert.equal(page.rows.length,1);assert(page.nextSequence);if(team){assert.equal(page.rows[0].teamMembers.length,3);assert.equal((await call(players[0],'mine')).hold.teamName,'Team '+players[0]);}
 await assert.rejects(call(players[0],'reviewPage'),/permission-denied/);
 api=createApi({db}); // new service instance, same persistent state
 assert.equal((await join(players[0])).replayed,true);
 const approve=await call(admin,'approve',{registrationId:players[0],expectedAttemptId:a.attemptId,operationId:'approve-'+suffix});
 assert.equal(approve.status,'confirmed');
 await call(admin,'reject',{registrationId:players[1],expectedAttemptId:b.attemptId,operationId:'reject-'+suffix});
 assert.equal((await join(players[2])).status,'pending_review');
 const result=await createSummarySync({db})(code);
 assert.equal(result.changed,true);
 const [rs,ps,ls]=await db.getAll(room,pub,room.collection('registrationV3State').doc('ledger'));
 assert.equal(rs.data().confirmedCount,1);assert.equal(ps.data().pendingReviewCount,1);assert.equal(ls.data().occupiedCount,2);
 verifySettings(rs.data());verifySettings(ps.data());
 const publicPlayer=JSON.parse(ps.data().bracketView).players[0],privatePlayer=JSON.parse(rs.data().data).players[0];
 assert.equal(JSON.parse(ps.data().bracketView).players.length,team?3:1);
 const expectedName=team?'A '+players[0]:settings.participantNameMode==='gameId'?'Alias-'+players[0]:players[0];
 if(team){assert.equal(JSON.parse(ps.data().bracketView).teams.length,1);assert.equal(JSON.parse(rs.data().data).teams[0].captainUid,players[0]);}
 assert.equal(publicPlayer.name,expectedName);assert.equal(privatePlayer.name,expectedName);
 assert.equal(publicPlayer.checkedIn,settings.checkinRequired===false);
 assert.equal(privatePlayer.checkedIn,settings.checkinRequired===false);
 assert.equal((await room.collection('registrations').get()).size,1);
 assert.equal((await createSummarySync({db})(code)).changed,false);
 await call(players[0],'cancel',{expectedAttemptId:a.attemptId,operationId:'cancel-'+suffix});
 await createSummarySync({db})(code);
 assert.equal(JSON.parse((await pub.get()).data().bracketView).players.length,0);
 assert.equal((await call(players[0],'mine')).hold.status,'cancelled');
 return {caseName,ok:true,checks:['create','publish','permission','capacity','pagination','restart-replay','approve','reject','release','summary','cancel'],scope:'Firestore emulator; direct API factories, no production or browser'};
}
async function waitlistCase(team){
 const suffix=randomBytes(5).toString('hex'),admin='admin-'+suffix,players=['a','b','c','d'].map(x=>x+'-'+suffix);
 const now=Date.now(),eventDate=new Date(now+86400000).toISOString().slice(0,10);
 const b=db.batch();b.set(db.doc('users/'+admin),{active:true,role:'super_admin'});
 for(const uid of players)b.set(db.doc('users/'+uid),{active:true,role:'player',realName:uid,phone:'000',profileCompleted:true});
 await b.commit();
 const created=await createRoomHandler({db})({auth:{uid:admin},app:{},data:{name:'Synthetic waitlist',location:'Emulator',capacity:1,waitlistCapacity:2,stations:1,eventDate,startAt:'23:59',registrationOpenAt:now-1000,registrationCloseAt:now+3600000,cancellationDeadline:now+3600000,operationId:'create-'+suffix,...(team?{battleMode:'team',teamSize:3}:{})}});
 const code=created.code,room=db.doc('tournaments/'+code),pub=db.doc('publicTournaments/'+code),api=createApi({db});
 const call=(uid,action,extra={})=>api({auth:{uid},app:{},data:{code,action,...extra}});
 await call(admin,'publishRoom');
 const join=uid=>call(uid,'join',{operationId:'join-'+uid,...(team?{teamName:uid,members:['A','B','C']}:{})});
 const a=await join(players[0]),b1=await join(players[1]),c=await join(players[2]);
 assert.equal(a.status,'pending_review');assert.equal(b1.status,'waitlist');assert.equal(c.status,'waitlist');
 await assert.rejects(join(players[3]),/full/);
 await assert.rejects(call(admin,'approve',{registrationId:players[1],expectedAttemptId:b1.attemptId,operationId:'premature-'+suffix}),/not-pending-review/);
 await call(admin,'reject',{registrationId:players[0],expectedAttemptId:a.attemptId,operationId:'reject-'+suffix});
 assert.equal((await call(players[1],'mine')).hold.status,'pending_review');
 assert.equal((await call(players[2],'mine')).hold.status,'waitlist');
 assert.equal((await room.collection('registrations').get()).size,0);
 await call(admin,'approve',{registrationId:players[1],expectedAttemptId:b1.attemptId,operationId:'approve-'+suffix});
 await createSummarySync({db})(code);
 const p=(await pub.get()).data();assert.equal(p.confirmedCount,1);assert.equal(p.waitlistCount,1);
 assert.equal(JSON.parse(p.bracketView).players.length,team?3:1);
 await call(players[1],'cancel',{expectedAttemptId:b1.attemptId,operationId:'cancel-'+suffix});
 assert.equal((await call(players[2],'mine')).hold.status,'pending_review');
 await createSummarySync({db})(code);
 const end=(await pub.get()).data();assert.equal(end.confirmedCount,0);assert.equal(end.pendingReviewCount,1);assert.equal(end.waitlistCount,0);
 assert.equal(JSON.parse(end.bracketView).players.length,0);
 return {caseName:team?'team-waitlist-fifo':'individual-waitlist-fifo',ok:true,checks:['bounded-waitlist','fifo-promotion','approval-required','reject-release','cancel-release','summary'],scope:'Firestore emulator; direct API factories, no production or browser'};
}
async function privateOptionalStartCase(){
 const suffix=randomBytes(5).toString('hex'),admin='admin-'+suffix,player='p-'+suffix,now=Date.now();
 const batch=db.batch();batch.set(db.doc('users/'+admin),{active:true,role:'super_admin'});
 batch.set(db.doc('users/'+player),{active:true,role:'player',realName:'Synthetic',phone:'000',profileCompleted:true});await batch.commit();
 const created=await createRoomHandler({db})({auth:{uid:admin},app:{},data:{name:'Synthetic private ranked',location:'Emulator',capacity:2,stations:1,eventDate:new Date(now+86400000).toISOString().slice(0,10),startAt:'',registrationVisibility:'private',ladderMode:'ranked',bronzeMatch:true,registrationOpenAt:now-1000,registrationCloseAt:now+3600000,cancellationDeadline:now+7200000,operationId:'create-'+suffix}});
 const code=created.code,api=createApi({db}),call=(uid,action,extra={})=>api({auth:{uid},app:{},data:{code,action,...extra}});
 await call(admin,'publishRoom');
 const room=db.doc('tournaments/'+code),pub=db.doc('publicTournaments/'+code);
 assert.equal((await pub.get()).data().visibility,'private');assert.equal((await room.get()).data().startAt,'');
 await assert.rejects(call(player,'join',{operationId:'join-'+suffix}),/permission-denied/);
 await assert.rejects(call(player,'setVisibility',{registrationVisibility:'public'}),/permission-denied/);
 await call(admin,'setVisibility',{registrationVisibility:'public'});
 assert.equal((await pub.get()).data().visibility,'public');
 assert.equal((await call(player,'join',{operationId:'join-'+suffix})).status,'pending_review');
 return {caseName:'ranked-private-optional-start',ok:true,checks:['create','publish-private','private-admission-denied','owner-visibility','public-admission'],scope:'Firestore emulator; direct API factories'};
}
async function scheduleRepublishCase(){
 const suffix=randomBytes(5).toString('hex'),admin='admin-'+suffix,a='a-'+suffix,b='b-'+suffix;let now=Date.now();
 const eventDate=new Date(now+86400000).toISOString().slice(0,10),batch=db.batch();batch.set(db.doc('users/'+admin),{active:true,role:'super_admin'});
 for(const uid of [a,b])batch.set(db.doc('users/'+uid),{active:true,role:'player',realName:uid,phone:'000',profileCompleted:true});await batch.commit();
 const created=await createRoomHandler({db,clock:()=>now})({auth:{uid:admin},app:{},data:{name:'Synthetic schedule update',location:'Emulator',capacity:2,stations:1,eventDate,startAt:'13:00',registrationOpenAt:now-1000,registrationCloseAt:now+60000,cancellationDeadline:now+10860000,operationId:'create-'+suffix}});
 const code=created.code,room=db.doc('tournaments/'+code),pub=db.doc('publicTournaments/'+code),ledger=room.collection('registrationV3State').doc('ledger'),api=createApi({db,clock:()=>now});
 const call=(uid,action,extra={})=>api({auth:{uid},app:{},data:{code,action,...extra}});
 await call(admin,'publishRoom');const initial=await call(a,'join',{operationId:'join-a-'+suffix});await call(admin,'approve',{registrationId:a,expectedAttemptId:initial.attemptId,operationId:'approve-a-'+suffix});await createSummarySync({db,clock:()=>now})(code);
 const before=(await ledger.get()).data();now+=120000;await assert.rejects(call(b,'join',{operationId:'join-b-'+suffix}),/permission-denied/);
 const next={eventDate,startAt:'20:00',checkin:'19:00',registrationOpenAt:now-180000,registrationCloseAt:now+3600000};
 await assert.rejects(call(b,'updateSchedule',next),/permission-denied/);
 assert.equal((await call(admin,'updateSchedule',next)).registrationStatus,'open');
 for(const [ref,key] of [[room,'data'],[pub,'bracketView']]){const d=(await ref.get()).data(),r=JSON.parse(d[key]);assert.equal(d.registrationCloseAt,next.registrationCloseAt);assert.equal(r.meta.registrationCloseAt,next.registrationCloseAt);assert.equal(r.meta.startTime,'20:00');assert.equal(r.players.length,1);}
 assert.deepEqual((await ledger.get()).data(),before);assert.equal((await call(b,'join',{operationId:'join-b-'+suffix})).status,'pending_review');
 return {caseName:'reopen-after-cutoff',ok:true,checks:['closed-admission','atomic-schedule-update','preserve-confirmed-and-ledger','reopened-admission']};
}
async function main(){
 const cases=[
  ['legacy-default',{}],
  ['general-double-game-id',{ladderMode:'general',formatType:'double',participantNameMode:'gameId',registrationFee:150,eventDescription:'Synthetic venue event',checkin:'12:30',checkinRequired:false,checkinLeadMinutes:30,location:'Emulator｜Taipei',venue:{name:'Emulator',address:'Taipei',googleMapsUrl:'https://maps.app.goo.gl/Example',navigationEnabled:true}}],
  ['ranked-single',{ladderMode:'ranked',formatType:'single',bronzeMatch:true,participantNameMode:'realName',checkinRequired:true}],
  ['ranked-roundrobin',{ladderMode:'ranked',formatType:'roundrobin',bronzeMatch:false,participantNameMode:'realName',checkinRequired:false}],
  ['general-team-3v3',{battleMode:'team',teamSize:3,formatType:'single',ladderMode:'general',checkinRequired:false}],
  ['enchantment-single',{playMode:'enchantment',formatType:'single',ladderMode:'general',checkinRequired:true}]
 ];
 const results=[];
 for(const [name,settings] of cases)results.push(await runCase(settings,name));
 results.push(await waitlistCase(false),await waitlistCase(true),await privateOptionalStartCase(),await scheduleRepublishCase());
 console.log(JSON.stringify({ok:true,results},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.terminate());
