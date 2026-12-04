'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=fs.readFileSync('modules/main-app/core.js','utf8');
const cloud=fs.readFileSync('modules/cloud/cloud-runtime.js','utf8');
function fragment(a,b){const i=core.indexOf(a),j=core.indexOf(b,i+a.length);assert(i>=0&&j>i);return core.slice(i,j);}
const valid={ladderMode:'general',battleMode:'individual',formatType:'single',playMode:'standard',registrationEnabled:true,registrationVisibility:'public',targetGroup:'open',waitlistCapacity:0,participantNameMode:'realName',checkinRequired:true,registrationCapacity:128,stations:4,date:'2099-01-01',startTime:'13:00',name:'Test',location:'Arena',registrationOpenAt:Date.parse('2098-12-31T12:00:00+08:00'),registrationCloseAt:Date.parse('2099-01-01T12:00:00+08:00'),cancellationDeadline:Date.parse('2099-01-01T15:00:00+08:00')};
test('V3 entry opens shared new-tournament draft rather than independent form',()=>{
 const code=fragment('  if(action==="v3-create-open"){','  if(action==="cloud-admin-new-tournament"){');
 let args;const context={action:'v3-create-open',isSuperAdmin:()=>false,canCreateOfficialTournament:()=>true,closeModal(){},doNewTournament:(...a)=>{args=a;}};
 vm.runInNewContext('(function(){'+code+'})()',context);assert.deepEqual(args,[false,3]);
 args=undefined;context.canCreateOfficialTournament=()=>false;vm.runInNewContext('(function(){'+code+'})()',context);assert.equal(args,undefined);
 assert(!code.includes('v3-create-name'));assert.match(cloud,/registrationFlowVersion===3.*registration-v3-required/);
});
test('existing V3 backend contract is not silently weakened by shared form',()=>{
 const text=fragment('function v3SharedDraftErrors(m){','let v3SharedPublishBusy');
 const ctx={};vm.runInNewContext(text,ctx);
 assert.equal(ctx.v3SharedDraftErrors(valid).length,0);
 assert.equal(ctx.v3SharedDraftErrors({...valid,playMode:'enchantment'}).length,0);
 assert(ctx.v3SharedDraftErrors({...valid,playMode:'enchantment',formatType:'double'}).length>0);
 assert(ctx.v3SharedDraftErrors({...valid,ladderMode:'ranked'}).length>0);
 assert.equal(ctx.v3SharedDraftErrors({...valid,ladderMode:'ranked',bronzeMatch:true}).length,0);
 assert.equal(ctx.v3SharedDraftErrors({...valid,formatType:'double'}).length,0);
 assert.equal(ctx.v3SharedDraftErrors({...valid,formatType:'roundrobin'}).length,0);
 assert(ctx.v3SharedDraftErrors({...valid,battleMode:'team'}).length>0);
 assert.equal(ctx.v3SharedDraftErrors({...valid,battleMode:'team',teamSize:3,registrationCapacity:64}).length,0);
 assert(ctx.v3SharedDraftErrors({...valid,battleMode:'team',teamSize:3,registrationCapacity:65}).length>0);
 assert.equal(ctx.v3SharedDraftErrors({...valid,participantNameMode:'gameId'}).length,0);
 assert(ctx.v3SharedDraftErrors({...valid,participantNameMode:'gameId',ladderMode:'ranked',bronzeMatch:true}).length>0);
 assert(ctx.v3SharedDraftErrors({...valid,registrationCapacity:320}).length>0);
 assert.equal(ctx.v3SharedDraftErrors({...valid,waitlistCapacity:8}).length,0);
 assert(ctx.v3SharedDraftErrors({...valid,waitlistCapacity:193}).length>0);
});
test('publishing a local V3 draft uses only V3 create and publish services',async()=>{
 const text=fragment('function v3SharedDraftErrors(m){','async function publishRegistrationConfig(){');
 const settings={registrationFee:150,eventDescription:'Activity',registrationNotes:'Bring gear',checkin:'12:30',checkinRequired:false,checkinLeadMinutes:30};
 const state={id:'draft',meta:{...valid,...settings},registrationFlowVersion:3,players:[],matches:[]},calls=[];
 const ctx={state,venueForEventState:()=>({name:'Arena',address:'',googleMapsUrl:'',navigationEnabled:false}),isSuperAdmin:()=>true,canCreateOfficialTournament:()=>true,currentAuthUid:()=> 'admin',saveRecord:async()=>true,window:{engagementService:{
 createRegistrationRoomV3:async payload=>{calls.push(['create',payload]);return {ok:true,code:'BXH-TEST01'};},
 registrationV3Operation:async payload=>{calls.push(['publish',payload]);return {ok:true};}}},
 resolveAndJoinTournamentByCode:async()=>({ok:true}),appPhase:'app',activeTab:'settings',publicTournamentsCache:[],render(){},showToast(){},mapRegistrationError:e=>e.message};
 vm.runInNewContext(text,ctx);await ctx.publishV3SharedDraft();
 assert.equal(calls.length,2);assert.equal(calls[0][1].venue.name,'Arena');for(const [key,value] of Object.entries(settings))assert.equal(calls[0][1][key],value);assert.equal(calls[0][1].capacity,128);assert.equal(calls[1][1].action,'publishRoom');
 assert.equal(state.cloudCode,'BXH-TEST01');
});

test('V3 pre-start roster sync uses server summary and canonical readback, not legacy roster writes',async()=>{
 const source=fragment('async function syncLatestOnlineRosterBeforeLock(registrationRows){','  if(peopleOnsiteWaitlistManaged()) return refreshBackendRegistrationRoster(context);')+'}';
 const calls=[],state={id:'draft',cloudCode:'BXH-TEST01',registrationFlowVersion:3,meta:{registrationEnabled:true},players:[],teams:[]};
 const remote={...state,players:[{id:'online_a'}]};
 const ctx={state,window:{cloudSync:{connect:async()=>{}},engagementService:{registrationV3Operation:async q=>{calls.push(q);return {ok:true};}}},isCommunityQuickRegistration:()=>false,captureRegistrationRosterContext:()=>({code:state.cloudCode,roomId:state.id}),requireRegistrationRosterContext(){},readVerifiedOnlineRoster:async()=>remote,applyRemoteState:r=>{ctx.state=r;},publicTournamentsCache:null,myRegistrationsCache:null};
 vm.runInNewContext(source,ctx);
 const r=await ctx.syncLatestOnlineRosterBeforeLock();
 assert.equal(r.changed,true);assert.equal(r.confirmed,1);assert.equal(calls[0].action,'syncSummary');
});

test('V3 authenticated callable obtains App Check before sending create or publish',async()=>{
 const a=cloud.indexOf('  async function callEngagementFunction('),b=cloud.indexOf('  const registrationV2RouteHints=',a);
 assert(a>=0&&b>a);
 const calls=[];
 const context={engagementSessionEpoch:1,firebaseUser:{uid:'admin'},authReady:true,authHandle:{currentUser:{uid:'admin'}},functionsHandle:{},
  tryInitFirebase:async()=>true,withTimeout:async promise=>promise,ensureHunterClashAppCheck:async()=>{calls.push('app-check');},
  fnx:{httpsCallable:(_handle,name)=>async()=>{calls.push(name);return {data:{ok:true}};}}};
 vm.runInNewContext(cloud.slice(a,b),context);
 for(const name of ['createRegistrationRoomV3','registrationFlowV3'])assert.equal((await context.callEngagementFunction(name,{},60000)).ok,true);
 assert.deepEqual(calls,['app-check','createRegistrationRoomV3','app-check','registrationFlowV3']);
 context.ensureHunterClashAppCheck=async()=>{throw Error('verification unavailable');};
 await assert.rejects(context.callEngagementFunction('createRegistrationRoomV3',{},60000),/app-check-unavailable/);
 assert.equal(calls.length,4);
});
test('V3 permits cutoff after scheduled start and rejects expired cutoff',()=>{
 const source=fragment('function v3SharedDraftErrors(m){','let v3SharedPublishBusy');
 const ctx={};vm.runInNewContext(source,ctx);
 assert.equal(ctx.v3SharedDraftErrors({...valid,registrationCloseAt:Date.parse('2099-01-01T23:00:00+08:00')}).length,0);
 assert.match(ctx.v3SharedDraftErrors({...valid,registrationCloseAt:1}).join(' '),/晚於現在/);
});
test('V3 failure identifies phase and preserves a confirmed cloud draft code',async()=>{
 const source=fragment('function v3PublishError(e,stage,code){','async function publishRegistrationConfig(){');
 const state={id:'draft',meta:valid,registrationFlowVersion:3,players:[],matches:[]},toasts=[];
 const ctx={state,venueForEventState:()=>({name:'Arena',address:'',googleMapsUrl:'',navigationEnabled:false}),isSuperAdmin:()=>true,canCreateOfficialTournament:()=>true,currentAuthUid:()=> 'admin',saveRecord:async()=>true,window:{engagementService:{
 createRegistrationRoomV3:async()=>({ok:true,code:'BXH-TEST01'}),
 registrationV3Operation:async()=>{throw Object.assign(Error('invalid-room-settings'),{code:'functions/invalid-argument'});}}},
 render(){},showToast:m=>toasts.push(m),mapRegistrationError:e=>e.message};
 vm.runInNewContext(source,ctx);await ctx.publishV3SharedDraft();
 assert.equal(state.cloudCode,'BXH-TEST01');
 assert.match(toasts[0],/V3 正式發布失敗.*invalid-room-settings.*BXH-TEST01/);
});

test('ordinary V3 ranked private draft can omit scheduled start; missing required fields are reported individually',()=>{
 const ctx={};vm.runInNewContext(fragment('function v3SharedDraftErrors(m){','let v3SharedPublishBusy'),ctx);
 assert.equal(ctx.v3SharedDraftErrors({...valid,ladderMode:'ranked',bronzeMatch:true,startTime:'',registrationVisibility:'private'}).length,0);
 assert.equal(ctx.v3SharedDraftErrors({...valid,targetGroup:undefined,registrationVisibility:undefined}).length,0);
 assert.match(ctx.v3SharedDraftErrors({...valid,registrationCloseAt:null}).join(' '),/報名截止時間/);
 assert.match(ctx.v3SharedDraftErrors({...valid,targetGroup:'children'}).join(' '),/活動組別/);
});
test('V3 reads current visible registration picker values rather than stale hidden values',()=>{
 const source=fragment('function syncRegistrationDraftFromDom(){','let legacyPublicDocsPreview');
 const values={'.half-hour-date':{value:'2099-01-01'},'.half-hour-hour':{value:'19'},'.half-hour-minute':{value:'00'}};
 const hidden={value:'2099-01-01T10:00',getAttribute:k=>k==='data-draft-field'?'registrationCloseAt':'datetime',closest:()=>({querySelector:k=>values[k]})};
 const ctx={state:{registrationFlowVersion:3},registrationFormDraft:{},document:{querySelectorAll:()=>[hidden]},datetimeLocalToEpoch:v=>v};
 vm.runInNewContext(source,ctx);ctx.syncRegistrationDraftFromDom();
 assert.equal(ctx.registrationFormDraft.registrationCloseAt,'2099-01-01T19:00');
 values['.half-hour-hour'].value='';ctx.syncRegistrationDraftFromDom();assert.equal(ctx.registrationFormDraft.registrationCloseAt,'');
});
