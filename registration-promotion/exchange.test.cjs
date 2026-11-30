'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore,FieldValue,Timestamp}=require('firebase-admin/firestore');
const {createPromotionHandler}=require('./functions/service.cjs');
const {createExchangeBinding}=require('./functions/exchange-binding.cjs');
const {onCall,HttpsError}=require('firebase-functions/v2/https');
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8091'||process.env.GCLOUD_PROJECT!=='demo-seated-promotion')throw Error('Dedicated local emulator required');
let app,db,n=0;
before(()=>{app=initializeApp({projectId:'demo-seated-promotion'},'exchange-regression');db=getFirestore(app);});
after(async()=>{await db?.terminate();await deleteApp(app);});
async function fixture(){
 const code='BXH-EXCHANGE'+(++n),actor='actor-exchange'+n,tr=db.doc('tournaments/'+code),pr=db.doc('publicTournaments/'+code),from=tr.collection('registrations').doc('r154'),to=tr.collection('registrations').doc('reserve');
 const players=Array.from({length:160},(_,i)=>({id:'p'+i,name:i===154?'Same Name':'Synthetic '+i,registrationId:'r'+i,registrationUid:'user'+i,source:'online',checkedIn:i<154}));
 const candidate={id:'reserve',name:'Same Name',registrationId:'reserve',registrationUid:'reserve',source:'online',checkedIn:false,waitRank:1};
 const state={id:code,cloudCode:code,archiveStatus:'ongoing',meta:{name:'Synthetic',eventAuthority:'official',registrationCapacity:160,checkinRequired:true,stations:6,battleMode:'individual'},players,waitlistPlayers:[candidate],matches:[],bracketSize:0,registrationRosterRevision:5,qrCheckinManaged:true,qrCheckinRevision:3,courtLifecycleEpoch:1,courtAssignments:{}};
 const common={eventAuthority:'official',createdBy:'host',ownerUid:'host',assignedStaffUids:[actor],tournamentPhase:'waiting',archiveStatus:'ongoing',registrationStatus:'full',capacity:160,confirmedCount:160,waitlistCount:1,qrCheckinManaged:true,qrCheckinRevision:3};
 const seats={version:1,revision:7,courts:{1:{main:{uid:'ref'},backup1:{uid:'backup1'},backup2:{uid:'backup2'}}}};
 const batch=db.batch();batch.set(tr,{...common,refereeSeatsV1:seats,courtLifecycleEpoch:1,courtLifecycleWriteSeq:9,data:JSON.stringify(state),qrCheckin:{enabled:true,session:'synthetic'}});batch.set(pr,{...common,bracketView:JSON.stringify({meta:{name:'Public'},players:players.map(x=>({id:x.id,name:x.name,checkedIn:x.checkedIn})),matches:[],registrationRosterRevision:5})});
 for(const p of players)batch.set(tr.collection('registrations').doc(p.registrationId),{uid:p.registrationUid,status:'confirmed',displayName:p.name});batch.set(to,{status:'waitlist',waitRank:1,uid:'reserve'});batch.set(db.doc('users/'+actor),{active:true,role:'staff',realName:'Fixture Staff'});batch.set(db.doc('systemConfig/qrCheckin'),{enabled:true,writerGuardsVerified:true,roomCodes:[code]});await batch.commit();
 const gate=db.doc('systemSettings/registrationExchangeV1');
 await gate.set({enabled:true,writerGuardsVerified:true,rooms:{[code]:code}});
 const handler=createExchangeBinding({db,FieldValue,Timestamp,onCall,HttpsError,clock:()=>1000});
 const request={auth:{uid:actor},data:{code,roomId:code,action:'exchange',fromRegistrationId:'r154',toRegistrationId:'reserve',checkIn:true,expectedRosterRevision:5,expectedQrRevision:3,operationId:'exchange-operation-123'}};
 const run=patch=>handler.run({...request,data:{...request.data,...patch}});const snapshot=async()=>Promise.all([tr,pr,from,to].map(async r=>(await r.get()).data()));
 return {tr,pr,from,to,actor,run,request,snapshot,seats,gate};
}
test('160/154 → atomic 160/155 exchange, same-name identity, existing attendance receipt and idempotence',async()=>{
 const h=await fixture(),out=await h.run(),[t,p,a,b]=await h.snapshot(),s=JSON.parse(t.data),m=JSON.parse(p.bracketView);
 assert.deepEqual([out.confirmedCount,out.checkedInCount,out.pendingCheckinCount],[160,155,5]);assert.equal(a.status,'waitlist');assert.equal(b.status,'confirmed');assert.deepEqual(t.refereeSeatsV1,h.seats);assert.equal(t.qrCheckinRevision,4);assert.equal(t.courtLifecycleWriteSeq,10);assert.equal(s.registrationRosterRevision,6);
 assert.equal(s.players.find(x=>x.id==='reserve').checkedIn,true);assert.equal(s.waitlistPlayers.find(x=>x.id==='p154').checkedIn,false);assert.deepEqual(m.players.map(x=>[x.id,x.checkedIn]),s.players.map(x=>[x.id,x.checkedIn]));assert(!p.bracketView.includes('registrationUid'));
 const before=await h.snapshot();assert.equal((await h.run()).replayed,true);assert.deepEqual(await h.snapshot(),before);
 for(const collection of ['checkinReceipts','checkinAudit','checkinOperations','rosterPromotionOperations'])assert.equal((await h.tr.collection(collection).get()).size,1);
 const audit=(await h.tr.collection('checkinAudit').get()).docs[0].data();assert.equal(audit.actorUid,h.actor);assert.equal(audit.method,'manual');assert.equal(audit.actorName,'Fixture Staff');assert.equal(audit.actorRole,'staff');
});
test('stale revision and active draw reject with no partial writes; concurrent requests commit once',async()=>{
 const h=await fixture(),before=await h.snapshot();await assert.rejects(h.run({expectedQrRevision:2}),/qr-checkin-stale/);assert.deepEqual(await h.snapshot(),before);
 const s=JSON.parse(before[0].data);s.bracketSize=256;await h.tr.update({data:JSON.stringify(s)});const drawn=await h.snapshot();await assert.rejects(h.run(),/exchange-route-not-supported/);assert.deepEqual(await h.snapshot(),drawn);await h.tr.update({data:before[0].data});
 const results=await Promise.allSettled([h.run(),h.run({operationId:'exchange-operation-456'})]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal((await h.tr.collection('checkinAudit').get()).size,1);
});
test('missing integration cannot silently change attendance or use a second operation',async()=>{
 const h=await fixture(),before=await h.snapshot();await assert.rejects(createPromotionHandler(db)(h.request),/exchange-integration-required/);assert.deepEqual(await h.snapshot(),before);
});

test('optional check-in false keeps 154 attendants and does not write attendance history',async()=>{
 const h=await fixture(),r=await h.run({checkIn:false});assert.deepEqual([r.confirmedCount,r.checkedInCount,r.pendingCheckinCount],[160,154,6]);
 for(const c of ['checkinReceipts','checkinAudit','checkinOperations'])assert.equal((await h.tr.collection(c).get()).size,0);
});
test('stale room, revoked role or QR feature rejects the whole exchange',async()=>{
 const h=await fixture(),before=await h.snapshot();await assert.rejects(h.run({roomId:'other'}),/room-changed/);assert.deepEqual(await h.snapshot(),before);
 await db.doc('systemConfig/qrCheckin').update({enabled:false});await assert.rejects(h.run(),/feature-unavailable/);assert.deepEqual(await h.snapshot(),before);
 await db.doc('users/'+h.actor).update({active:false});await assert.rejects(h.run(),/permission-denied/);assert.deepEqual(await h.snapshot(),before);
});

test('independent endpoint denies missing, disabled and mismatched room configuration without writes',async()=>{
 const h=await fixture(),before=await h.snapshot();
 await h.gate.delete();await assert.rejects(h.run(),/exchange-feature-unavailable/);
 await h.gate.set({enabled:true,writerGuardsVerified:true,rooms:{[h.request.data.code]:'different'}});
 await assert.rejects(h.run(),/exchange-feature-unavailable/);assert.deepEqual(await h.snapshot(),before);
 const closed=createExchangeBinding({db,FieldValue,Timestamp,onCall,HttpsError,stagedOnly:true});
 await assert.rejects(closed.run(h.request),/exchange-feature-unavailable/);assert.deepEqual(await h.snapshot(),before);
});
