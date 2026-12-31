'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../modules/cloud/cloud-runtime.js'),'utf8');
const start=src.indexOf('  function v1RosterCommitScope('),end=src.indexOf('  function buildPublicMirrorFields(',start);
const ctx=vm.createContext({});vm.runInContext(src.slice(start,end),ctx);
const check=ctx.assertV1RosterCommit;
function fixture(){
 const common={eventAuthority:'official',registrationEnabled:true,registrationRosterSyncBackendEnabled:true,confirmedCount:1,waitlistCount:1};
 const a={players:[{id:'p',name:'A',checkedIn:true,source:'online',registrationId:'r'}],waitlistPlayers:[{id:'w',name:'B',source:'online',registrationId:'w'}],registrationRosterRevision:51};
 const mirror={registrationRosterRevision:51,players:[{id:'p',name:'A',checkedIn:true}]};
 return {common,a,mirror,incoming:structuredClone(a)};
}
const run=f=>check(f.common,f.a,{...f.common,bracketView:JSON.stringify(f.mirror)},f.incoming,'BXH-DEMO');
test('same roster and counts allows existing commit mechanism',()=>assert.doesNotThrow(()=>run(fixture())));
test('same version but different mirror content blocks commit',()=>{const f=fixture();f.mirror.players[0].name='Other';assert.throws(()=>run(f),/roster-content-mismatch/);});
test('draw from old or edited private roster blocks commit',()=>{const f=fixture();f.incoming.players[0].name='Old';assert.throws(()=>run(f),/roster-content-mismatch/);});
test('revision mismatch and counter drift block commit',()=>{const f=fixture();f.mirror.registrationRosterRevision=46;assert.throws(()=>run(f),/roster-content-mismatch/);f.mirror.registrationRosterRevision=51;f.common.waitlistCount=2;assert.throws(()=>run(f),/roster-content-mismatch/);});
test('existing V2, V3 and separate score owners are not modified',()=>{for(const marker of [{registrationFlowVersion:2},{registrationFlowVersion:3},{scoreStorage:{}},{scoreBucketProjection:{}},{onsiteWaitlistServerOwned:true}]){const f=fixture();Object.assign(f.common,marker);f.mirror.registrationRosterRevision=46;assert.doesNotThrow(()=>run(f));}});
test('partial backend flag or absent mirror cannot accept an opted-in V1 commit',()=>{const f=fixture();assert.throws(()=>check(f.common,f.a,null,f.incoming,'BXH-DEMO'),/roster-content-mismatch/);assert.throws(()=>check(f.common,f.a,{...f.common,registrationRosterSyncBackendEnabled:false,bracketView:JSON.stringify(f.mirror)},f.incoming,'BXH-DEMO'),/roster-content-mismatch/);});

// Exercise the actual opt-in direct transport with a stubbed Firestore SDK.
// The separate captured Rules suite checks authenticated client writes.
const methodStart=src.indexOf('    async addLocalRosterPlayers('),methodEnd=src.indexOf('    async promoteLocalWaitlistRoster(',methodStart);
function directFixture(){
 const code='BXH-DEMO',uid='admin',roomId='room',storage=new Map();
 const common={eventAuthority:'official',registrationEnabled:true,registrationRosterSyncBackendEnabled:true,tournamentPhase:'waiting',registrationStatus:'open',capacity:8,confirmedCount:0,waitlistCount:0,updatedAt:1};
 let room={...common,data:JSON.stringify({id:roomId,meta:{checkinRequired:true},players:[],waitlistPlayers:[],registrationRosterRevision:51})},
     peer={...common,bracketView:JSON.stringify({players:[],registrationRosterRevision:51})},writes=0,attempts=0,drop=false;
 const sandbox={window:{engagementService:{registrationManagementOperation:async()=>null}},currentUserUidForWrites:()=>uid,
   crypto:require('node:crypto').webcrypto,TextEncoder,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
   dbHandle:{},advanceOnsiteWriteFence:()=>({}),fx:{doc:(_db,c)=>c,runTransaction:async(_db,fn)=>{
    attempts++;const changes=[];await fn({get:async ref=>({exists:()=>true,data:()=>structuredClone(ref==='tournaments'?room:peer)}),update:(ref,patch)=>changes.push([ref,patch])});
    changes.forEach(([ref,patch])=>{writes++;if(ref==='tournaments')room={...room,...patch};else peer={...peer,...patch};});
    if(drop)throw Error('network');
   }}};
 vm.createContext(sandbox);
 vm.runInContext(src.slice(start,end)+'\nthis.api={'+src.slice(methodStart,methodEnd)+'};',sandbox);
 const api=sandbox.api;
 api.getPublicTournamentFull=async()=>structuredClone(peer);
 api.listRegistrationsForAdmin=async()=>[];
 api.readAdminRosterFromServer=async()=>({ok:true,data:JSON.parse(room.data),publicData:JSON.parse(peer.bracketView)});
 return {run:names=>api.addLocalRosterPlayers(code,names,{uid,roomId}), storage,drop:()=>{drop=true;},read:()=>({room:JSON.parse(room.data),peer:JSON.parse(peer.bracketView),writes,attempts}),
  disable:()=>{peer.registrationRosterSyncBackendEnabled=false;},setRows:rows=>{api.listRegistrationsForAdmin=async()=>rows;}};
}
test('direct onsite uses paired transaction and advances revision once',async()=>{
 const x=directFixture();const r=await x.run(['Guest','Guest']);
 assert.equal(r.addedCount,2);const d=x.read();assert.equal(d.writes,2);assert.equal(d.room.registrationRosterRevision,52);
 assert.equal(d.peer.registrationRosterRevision,52);assert.equal(new Set(d.room.players.map(p=>p.id)).size,2);assert.equal(x.storage.size,0);
});
test('unknown acknowledgement retains operation and retry is read-only, even after disable',async()=>{
 const x=directFixture();x.drop();await assert.rejects(x.run(['Guest']),/registration-management-pending/);assert.equal(x.storage.size,1);x.disable();
 const confirmed=await x.run(['Guest']);assert.equal(confirmed.addedCount,1);assert.equal(x.read().attempts,1);assert.equal(x.read().writes,2);assert.equal(x.storage.size,0);
});
test('pending active registration blocks onsite before writing a new roster',async()=>{
 const x=directFixture();x.setRows([{registrationId:'r',status:'confirmed',displayName:'New'}]);
 await assert.rejects(x.run(['Guest']),/roster-content-mismatch/);assert.equal(x.read().writes,0);assert.equal(x.storage.size,0);
});

test('public JSON owner mismatch is blocked before V1 commit',()=>{
 for(const marker of [{registrationFlowVersion:3},{meta:{battleMode:'team'}},{scoreBucketProjection:{}},{ticketRoomVersion:1},{eventAuthority:'community'}]){
  const f=fixture();Object.assign(f.mirror,marker);assert.throws(()=>run(f),/roster-content-mismatch/);
 }
});
