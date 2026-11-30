'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),core=fs.readFileSync(path.join(root,'modules/main-app/core.js'),'utf8');
const cloudFixture=fs.readFileSync(path.join(__dirname,'community-quick-registration-cloud.test.cjs'),'utf8');
const quietRequire=name=>name==='node:test'?()=>{}:require(name);
const fixture=new Function('require','__dirname',cloudFixture.slice(0,cloudFixture.indexOf('for (const capacity of [null'))+';return {harness,state};')(quietRequire,__dirname);
const clone=x=>JSON.parse(JSON.stringify(x));
function fn(name){const m=new RegExp('^(?:async )?function '+name+'\\(','m').exec(core);assert(m,name);return core.slice(m.index,core.indexOf('\n}',m.index)+2);}
async function finalized(){
 const h=fixture.harness();await h.api.createCommunityRoom(fixture.state());
 const state=JSON.parse(h.docs.get('tournaments/LOCAL').data);
 Object.assign(state,{onsiteWaitlistServerOwned:true,onsiteWaitlistFinalized:true,onsiteWaitlistRuntimeRevision:7});
 Object.assign(state.meta,{registrationCapacity:32,registrationStatus:'closed',registrationAutoFillEnabled:false,waitlistEnabled:false});
 for(const [key,field]of [['tournaments/LOCAL','data'],['publicTournaments/LOCAL','bracketView']])Object.assign(h.docs.get(key),{onsiteWaitlistServerOwned:true,onsiteWaitlistFinalized:true,onsiteWaitlistRuntimeRevision:7,capacity:32,[field]:JSON.stringify(state)});
 h.writes.length=0;return {h,state};
}
test('explicit changed capacity is rejected rather than silently saved as the old value',async()=>{
 const {h,state}=await finalized();state.meta.registrationCapacity=64;
 assert.equal(await h.api.pushUpdate('LOCAL',state,{registrationSettings:true}),false);
 assert.equal(h.ctx.window.__BXH_LAST_CLOUD_ERROR_CODE,'onsite-registration-settings-managed');assert.equal(h.writes.length,0);assert.equal(h.docs.get('tournaments/LOCAL').capacity,32);
});
test('each protected time, enabled flag, waitlist limit and auto-fill edit is rejected atomically',async()=>{
 for(const patch of [{registrationEnabled:false},{registrationOpenAt:1800000000000},{registrationCloseAt:1800000001000},{waitlistCapacity:8},{cancellationDeadline:1800000002000},{registrationAutoFillEnabled:true}]){
  const {h,state}=await finalized();Object.assign(state.meta,patch);assert.equal(await h.api.pushUpdate('LOCAL',state,{registrationSettings:true}),false,JSON.stringify(patch));assert.equal(h.writes.length,0);assert.equal(h.ctx.window.__BXH_LAST_CLOUD_ERROR_CODE,'onsite-registration-settings-managed');
 }
});
test('name/fee/description changes still save when protected settings are unchanged',async()=>{
 const {h,state}=await finalized();Object.assign(state.meta,{name:'Updated name',registrationFee:200,eventDescription:'Updated description'});
 assert.equal(await h.api.pushUpdate('LOCAL',state,{registrationSettings:true}),true);
 const saved=JSON.parse(h.docs.get('tournaments/LOCAL').data);assert.equal(saved.meta.name,'Updated name');assert.equal(saved.meta.registrationFee,200);assert.equal(saved.meta.registrationCapacity,32);assert.equal(saved.onsiteWaitlistRuntimeRevision,8);
});
test('ordinary non-settings saves retain canonical rebasing compatibility',async()=>{
 const {h,state}=await finalized();state.meta.registrationCapacity=64;assert.equal(await h.api.pushUpdate('LOCAL',state),true);assert.equal(h.docs.get('tournaments/LOCAL').capacity,32);
});
test('unmanaged rooms still accept explicit capacity changes',async()=>{
 const h=fixture.harness(),state=fixture.state();await h.api.createCommunityRoom(state);state.meta.registrationCapacity=64;assert.equal(await h.api.pushUpdate('LOCAL',state,{registrationSettings:true}),true);assert.equal(h.docs.get('tournaments/LOCAL').capacity,64);
});
test('zero and null waitlist/time representations do not falsely reject metadata edits',async()=>{
 const {h,state}=await finalized();state.meta.waitlistCapacity=0;state.meta.registrationCloseAt=null;assert.equal(await h.api.pushUpdate('LOCAL',state,{registrationSettings:true}),true);
});
test('a retained positive waitlist limit with a closed draw permits metadata edits',async()=>{
 const {h,state}=await finalized();state.meta.waitlistCapacity=8;state.meta.name='Updated';
 for(const [key,field]of [['tournaments/LOCAL','data'],['publicTournaments/LOCAL','bracketView']])Object.assign(h.docs.get(key),{waitlistCapacity:8,waitlistEnabled:false,[field]:JSON.stringify(state)});
 assert.equal(await h.api.pushUpdate('LOCAL',state,{registrationSettings:true}),true);assert.equal(h.docs.get('tournaments/LOCAL').waitlistEnabled,false);assert.equal(JSON.parse(h.docs.get('tournaments/LOCAL').data).meta.name,'Updated');
});
function savingContext(extra={}){
 const calls={cached:[],writes:[],toasts:[],reset:0};
 const ctx=vm.createContext({window:{},state:{id:'room',cloudCode:'BXH-ROOM',meta:{registrationEnabled:false}},currentRole:'admin',communitySettingsWriteGate:null,
  touchCommunityActivity(){},cloneStateForSave:clone,cloudAvailable:()=>true,saveRecord:async s=>{calls.cached.push(clone(s));return true;},
  enqueueCloudStateWrite:async(code,s,options)=>{calls.writes.push({code,options});return true;},cloudStatus:'connected',cloudAccessLimited:false,cloudAccessMessage:'',
  showToast:(message,error)=>calls.toasts.push({message,error}),render(){},resetRegistrationFormDraft(){calls.reset++;},resetSettingsFormDraft(){},registrationSettingsSaveEpoch:0,...extra});
 vm.runInContext(['settingsCloudFeedback','beginSettingsCloudFeedback','finishSettingsCloudFeedback','settingsCloudFeedbackHtml'].map(fn).join('\n')+'\n'+fn('saveState'),ctx);return {ctx,calls};
}
test('explicit save sends intent and caches only after cloud acceptance',async()=>{
 const {ctx,calls}=savingContext(),options={registrationSettings:true};assert.equal(await ctx.saveState(options),true);assert.equal(calls.writes[0].options.registrationSettings,true);assert.equal(options.cloudSaved,true);assert.equal(calls.cached.length,1);
});
test('policy rejection never caches a failed draft or queues an unmarked retry',async()=>{
 const {ctx,calls}=savingContext();ctx.enqueueCloudStateWrite=async()=>{ctx.window.__BXH_LAST_CLOUD_ERROR_CODE='onsite-registration-settings-managed';return false;};ctx.queueCloudSyncRetry=()=>{throw Error('must not queue');};
 assert.equal(await ctx.saveState({registrationSettings:true}),false);assert.equal(calls.cached.length,0);assert.equal(ctx.cloudStatus,'connected');assert.equal(ctx.cloudAccessLimited,false);
});
test('offline explicit edits do not become cached authoritative settings',async()=>{
 const {ctx,calls}=savingContext({cloudAvailable:()=>false});assert.equal(await ctx.saveState({registrationSettings:true}),false);assert.equal(calls.cached.length,0);assert.equal(calls.writes.length,0);assert.equal(ctx.window.__BXH_LAST_CLOUD_ERROR_CODE,'unavailable');
});
test('community detached saves also propagate explicit settings intent',async()=>{
 const {ctx,calls}=savingContext(),o={settingsToken:{isCurrent:()=>true}};assert.equal(await ctx.saveState(o),true);assert.equal(calls.writes[0].options.registrationSettings,true);assert.equal(o.cloudSaved,true);
});
test('failed save restores prior metadata, keeps drafts, and cannot report success',async()=>{
 const {ctx,calls}=savingContext();ctx.saveState=async()=>{ctx.window.__BXH_LAST_CLOUD_ERROR_CODE='onsite-registration-settings-managed';return false;};vm.runInContext(fn('reportManagedRegistrationSettings')+'\n'+fn('saveRegistrationSettingsAndReport'),ctx);
 const previous={name:'before'};ctx.state.meta={name:'edited'};assert.equal(await ctx.saveRegistrationSettingsAndReport(previous,'saved'),false);assert.equal(ctx.state.meta.name,'before');assert.equal(calls.reset,0);assert(calls.toasts.every(x=>x.message!=='saved'));assert(calls.toasts[0].message.includes('備取／抽籤'));
});
test('cloud-accepted local cache failure is not reported as a failed cloud save',async()=>{
 const {ctx,calls}=savingContext();ctx.saveState=async options=>{options.cloudSaved=true;return false;};vm.runInContext(fn('saveRegistrationSettingsAndReport'),ctx);assert.equal(await ctx.saveRegistrationSettingsAndReport({},'saved'),true);assert.equal(calls.reset,1);assert(calls.toasts[0].message.includes('已儲存到雲端'));
});
test('late save completion cannot roll back a different room',async()=>{
 const {ctx,calls}=savingContext();let finish;ctx.saveState=()=>new Promise(r=>finish=r);vm.runInContext(fn('saveRegistrationSettingsAndReport'),ctx);const pending=ctx.saveRegistrationSettingsAndReport({name:'old'},'saved');ctx.state={id:'other',meta:{name:'other'}};finish(false);assert.equal(await pending,false);assert.equal(ctx.state.meta.name,'other');assert.equal(calls.toasts.length,0);
});
test('preflight locks only changed protected settings and permits ordinary metadata',()=>{
 const ctx=vm.createContext({state:{onsiteWaitlistServerOwned:true,meta:{registrationEnabled:true,registrationCapacity:32,waitlistCapacity:0}}});vm.runInContext(fn('onsiteRegistrationSettingsLocked')+'\n'+fn('managedRegistrationSettingsChanged'),ctx);
 assert.equal(ctx.managedRegistrationSettingsChanged({registrationCapacity:64}),true);assert.equal(ctx.managedRegistrationSettingsChanged({name:'Updated'}),false);assert.equal(ctx.managedRegistrationSettingsChanged({registrationCapacity:32,waitlistCapacity:null}),false);ctx.state.onsiteWaitlistServerOwned=false;assert.equal(ctx.managedRegistrationSettingsChanged({registrationCapacity:64}),false);
});
test('same-room realtime replacement still reports an accepted save',async()=>{
 const {ctx,calls}=savingContext();let finish;ctx.saveState=()=>new Promise(r=>finish=r);vm.runInContext(fn('saveRegistrationSettingsAndReport'),ctx);
 const pending=ctx.saveRegistrationSettingsAndReport({},'saved');ctx.state=clone(ctx.state);finish(true);assert.equal(await pending,true);assert.equal(calls.reset,1);assert.equal(calls.toasts[0].message,'saved');
});
test('failed completion preserves a newer same-room snapshot',async()=>{
 const {ctx,calls}=savingContext();let finish;ctx.saveState=()=>new Promise(r=>finish=r);vm.runInContext(fn('saveRegistrationSettingsAndReport'),ctx);
 const pending=ctx.saveRegistrationSettingsAndReport({name:'old'},'saved');ctx.state=clone(ctx.state);ctx.state.meta.name='remote';finish(false);assert.equal(await pending,false);assert.equal(ctx.state.meta.name,'remote');assert.equal(calls.reset,0);
});

test('active draw rejects stale settings and publish actions before state changes',()=>{
 const a=core.indexOf('function handleAction(action, target){'),b=core.indexOf("  if(action==='bracket-commit-submit')",a);
 const guard=core.slice(a,b)+'globalThis.reached=true;}';
 for(const finalized of [false,true])for(const action of ['save-meta','save-registration-settings','open-registration-publish-preview','community-save-settings','toggle-event-cancelled']){
  const state={onsiteWaitlistServerOwned:true,onsiteWaitlistFinalized:finalized,meta:{registrationCapacity:32}},before=clone(state),toasts=[];
  const ctx=vm.createContext({state,window:{},showToast:x=>toasts.push(x),reached:false});
  vm.runInContext(fn('settingsCloudFeedback')+'\n'+fn('onsiteRegistrationSettingsLocked')+'\n'+guard,ctx);ctx.handleAction(action,{});
  assert.deepEqual(state,before);assert.equal(ctx.reached,finalized,action);assert.equal(toasts.length,finalized?0:1);
 }
});
test('publish button stays visible but disabled until the managed draw is finalized',()=>{
 const ctx=vm.createContext({window:{},state:{cloudCode:'ROOM',onsiteWaitlistServerOwned:true,onsiteWaitlistFinalized:false,meta:{publishedAt:1}}});
 vm.runInContext(fn('settingsCloudFeedback')+'\n'+fn('onsiteRegistrationSettingsLocked')+'\n'+fn('renderTournamentPublishAction'),ctx);
 assert.match(ctx.renderTournamentPublishAction(false),/disabled/);assert.match(ctx.renderTournamentPublishAction(false),/暫停發布/);
 ctx.state.onsiteWaitlistFinalized=true;assert.doesNotMatch(ctx.renderTournamentPublishAction(false),/disabled/);
 assert.equal(ctx.renderTournamentPublishAction(true),'');
});

test('settings feedback stays pending until the original cloud response and retains failure reason',async()=>{
 const {ctx,calls}=savingContext({esc:String});let finish;
 ctx.saveState=()=>new Promise(r=>finish=r);
 vm.runInContext(fn('reportManagedRegistrationSettings')+'\n'+fn('saveRegistrationSettingsAndReport'),ctx);
 const pending=ctx.saveRegistrationSettingsAndReport({name:'confirmed'},'saved');
 assert.match(ctx.settingsCloudFeedbackHtml(),/雲端儲存中/);assert.equal(calls.toasts.length,0);
 ctx.window.__BXH_LAST_CLOUD_ERROR_CODE='permission-denied';finish(false);
 assert.equal(await pending,false);assert.match(ctx.settingsCloudFeedbackHtml(),/尚未確認儲存.*permission-denied/);
 assert.equal(calls.reset,0);ctx.state={id:'other',cloudCode:'OTHER',meta:{}};assert.equal(ctx.settingsCloudFeedbackHtml(),'');
});
test('failed existing-room republish restores last confirmed settings and leaves draft intact',async()=>{
 const ctx=vm.createContext({window:{},Date,state:{id:'room',cloudCode:'TEST',meta:{publishedAt:123,registrationStatus:'closed',registrationCloseAt:500}},computeRegistrationStatus:()=> 'open',render(){},showToast(){},resetSettingsFormDraft(){assert.fail('must keep draft');},resetRegistrationFormDraft(){assert.fail('must keep draft');}});
 let finish;ctx.saveState=()=>new Promise(r=>finish=r);
 vm.runInContext(['settingsCloudFeedback','beginSettingsCloudFeedback','finishSettingsCloudFeedback','publishRegistrationConfig'].map(fn).join('\n'),ctx);
 const old={meta:clone(ctx.state.meta),eventInfo:{venue:{name:'original'}},testLadderEnabled:false};
 ctx.state.meta.registrationCloseAt=900;ctx.state.eventInfo={venue:{name:'edited'}};
 const pending=ctx.publishRegistrationConfig(undefined,old);assert.equal(ctx.settingsCloudFeedback().status,'saving');
 ctx.window.__BXH_LAST_CLOUD_ERROR_CODE='permission-denied';finish(false);await pending;
 assert.deepEqual(ctx.state.meta,old.meta);assert.deepEqual(ctx.state.eventInfo,old.eventInfo);assert.equal(ctx.settingsCloudFeedback().status,'failed');
});
test('existing-room republish clears reviewed drafts only after cloud confirmation',async()=>{
 let finish,resets=0;
 const ctx=vm.createContext({window:{},Date,state:{id:'room',cloudCode:'TEST',meta:{publishedAt:123,registrationStatus:'closed'}},computeRegistrationStatus:()=> 'open',render(){},showToast(){},saveState:()=>new Promise(r=>finish=r),resetSettingsFormDraft(){resets++;},resetRegistrationFormDraft(){resets++;},publishPendingPosterCover:async()=>{},publicTournamentsCache:null,publicTournamentsError:null});
 vm.runInContext(['settingsCloudFeedback','beginSettingsCloudFeedback','finishSettingsCloudFeedback','publishRegistrationConfig'].map(fn).join('\n'),ctx);
 const pending=ctx.publishRegistrationConfig(undefined,{meta:{publishedAt:123}});assert.equal(resets,0);finish(true);await pending;
 assert.equal(resets,2);assert.equal(ctx.settingsCloudFeedback().status,'saved');assert(ctx.state.meta.publishedAt>123);
});

test('missing explicit save acknowledgement is treated as unconfirmed, not success',async()=>{
 const {ctx,calls}=savingContext({esc:String});ctx.saveState=async()=>undefined;
 vm.runInContext(fn('reportManagedRegistrationSettings')+'\n'+fn('saveRegistrationSettingsAndReport'),ctx);
 const old={name:'confirmed'};
 assert.equal(await ctx.saveRegistrationSettingsAndReport(old,'saved'),false);
 assert.deepEqual(ctx.state.meta,old);assert.equal(calls.reset,0);
 assert.match(ctx.settingsCloudFeedbackHtml(),/尚未確認儲存/);
});

function cancellationFixture(st){
 const notices=[],resets=[];
 const ctx=vm.createContext({window:{},state:st,esc:String,currentAuthUid:()=> 'staff',canOperateCurrentTournament:()=>true,render(){},showToast:(...args)=>notices.push(args),openModal:m=>{ctx.modal=m;},saveState:async()=>true});
 vm.runInContext(fs.readFileSync(path.join(root,'modules/main-app/match-utils.js'),'utf8'),ctx);
 vm.runInContext(['eventCancellationHasResults','eventCancellationUnavailable','eventCancellationButtonHtml','openEventCancellationConfirmation','settingsCloudFeedback','beginSettingsCloudFeedback','finishSettingsCloudFeedback','onsiteRegistrationSettingsLocked'].map(fn).join('\n'),ctx);
 return {ctx,notices,resets};
}
test('cancellation eligibility is independent of deadline, draw, roster and start for an unscored standard room',()=>{
 const {ctx}=cancellationFixture({meta:{registrationCloseAt:1},startedAt:2,bracketSize:32,matches:[{scoreA:0,scoreB:0},{isBye:true,completed:true,winnerId:'bye'}]});
 assert.equal(ctx.eventCancellationUnavailable(),'');assert.match(ctx.eventCancellationButtonHtml(),/取消賽事/);
});
test('any real score, confirmed decision or score ledger prevents cancellation',()=>{
 for(const match of [{scoreA:1},{scoreB:1},{log:[{points:1}]},{completed:true},{winnerId:'p'},{confirmedAt:1}]){
   const {ctx,notices}=cancellationFixture({meta:{},matches:[match]});assert.match(ctx.eventCancellationUnavailable(),/已有比分或賽果/);ctx.openEventCancellationConfirmation();assert.equal(ctx.modal,undefined);assert.equal(notices.length,1);
 }
});
test('cancel retains roster and requires write acknowledgement before reporting success',async()=>{
 const st={id:'room',cloudCode:'TEST',meta:{eventCancelled:false},players:[{id:'p'}],matches:[]};const {ctx,notices}=cancellationFixture(st);let finish;
 ctx.saveState=()=>new Promise(r=>finish=r);ctx.openEventCancellationConfirmation();const result=ctx.modal.onConfirm();assert.equal(notices.length,0);finish(false);await result;assert.equal(st.meta.eventCancelled,false);assert.equal(st.players.length,1);assert.match(notices[0][0],/尚未確認/);
 ctx.saveState=async()=>true;ctx.openEventCancellationConfirmation();await ctx.modal.onConfirm();assert.equal(st.meta.eventCancelled,true);assert.equal(st.players.length,1);assert.match(notices.at(-1)[0],/賽事已取消/);
});
test('scores arriving while confirmation dialog open prevent cancellation',async()=>{
 const st={id:'room',cloudCode:'TEST',meta:{},matches:[]};const {ctx,notices}=cancellationFixture(st);ctx.saveState=()=>assert.fail('no write');ctx.openEventCancellationConfirmation();st.matches.push({scoreA:1});await ctx.modal.onConfirm();assert.match(notices[0][0],/已有比分/);
});
test('ordinary cloud transaction refuses cancellation if a newer authoritative room has actual score data',async()=>{
 const h=fixture.harness();await h.api.createCommunityRoom(fixture.state());const doc=h.docs.get('tournaments/LOCAL');const base=JSON.parse(doc.data);const incoming=clone(base);incoming.meta.eventCancelled=true;base.matches=[{id:'m',scoreA:1,scoreB:0}];h.docs.set('tournaments/LOCAL',{...doc,data:JSON.stringify(base)});h.writes.length=0;
 assert.equal(await h.api.pushUpdate('LOCAL',incoming,{registrationSettings:true,eventCancellation:true}),false);assert.equal(h.ctx.window.__BXH_LAST_CLOUD_ERROR_CODE,'cancellation-has-results');assert.equal(h.writes.length,0);
});

test('unscored ordinary room cancellation and explicit restoration preserve roster; stale ordinary write does not reopen it',async()=>{
 const h=fixture.harness();await h.api.createCommunityRoom(fixture.state());const base=JSON.parse(h.docs.get('tournaments/LOCAL').data),candidate=clone(base);candidate.meta.eventCancelled=true;candidate.meta.registrationStatus='cancelled';
 assert.equal(await h.api.pushUpdate('LOCAL',candidate,{registrationSettings:true,eventCancellation:true}),true);
 const committed=JSON.parse(h.docs.get('tournaments/LOCAL').data);assert.equal(committed.meta.eventCancelled,true);assert.deepEqual(committed.players,base.players);
 h.writes.length=0;assert.equal(await h.api.pushUpdate('LOCAL',base),false);assert.equal(h.ctx.window.__BXH_LAST_CLOUD_ERROR_CODE,'cancelled-room-stale');assert.equal(h.writes.length,0);
 const restored=clone(committed);restored.meta.eventCancelled=false;restored.meta.registrationStatus='open';assert.equal(await h.api.pushUpdate('LOCAL',restored,{registrationSettings:true,eventCancellation:true}),true);
});
