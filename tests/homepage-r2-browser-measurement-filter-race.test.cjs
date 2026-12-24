'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');
const {createMeasurement}=require('../modules/main-app/homepage-r2.js');
const core=readFileSync(require('node:path').join(__dirname,'../modules/main-app/core.js'),'utf8');
const slice=(a,b)=>{const start=core.indexOf(a),end=core.indexOf(b,start);assert(start>=0&&end>start);return core.slice(start,end);};
const load=slice('  if(action==="load-public-tournaments" || action==="refresh-public-tournaments"){','    if(publicTournamentsLoading||publicTournamentsReconcilePromise) return;')+'return;\n}';
const bounded=slice('function boundedLobbyRead(', 'function rememberLobbyDetailReturn(');
const filters=slice('  if(action==="apply-find-events-filter"){','  if(action==="toggle-find-events-filters"){');
const tick=()=>new Promise(r=>setImmediate(r));
function fixture(){
 const meter=createMeasurement(()=>0);let resolve,reject;
 const connection=new Promise((a,b)=>{resolve=a;reject=b;});
 const values={};
 const sandbox={window:{BXHHomepageR2:{measurement:meter},cloudSync:{connect:()=>connection}},
  document:{getElementById:id=>({value:values[id]||''})},meter,findEventsFilters:{keyword:'',region:'',date:'',format:'all'},
  findEventsFiltersOpen:false,homepageR2Controller:null,homepageR2FallbackGeneration:-1,lobbyGeneration:1,
  publicTournamentsLoading:false,publicTournamentsReconcilePromise:null,beginCalls:0,controllerSwitches:0,
  LOBBY_READ_DEADLINE_MS:8000,setTimeout,clearTimeout,
  captureLobbyContext:()=>({generation:1}),lobbyContextIsCurrent:()=>true,
  cloudAvailable:()=>true,renderPreservingScroll:()=>{}};
 sandbox.homepageR2Eligible=()=>{const f=sandbox.findEventsFilters;return sandbox.homepageR2FallbackGeneration!==1&&!f.keyword&&!f.date&&!f.region&&(!f.format||f.format==='all');};
 sandbox.beginHomepageR2=()=>{sandbox.beginCalls++;if(!sandbox.homepageR2Eligible())return false;meter.start();return true;};
 sandbox.useR1HomepageForContext=reason=>{sandbox.controllerSwitches++;meter.finish(reason);};
 runInNewContext(bounded+'\nfunction handleAction(action,target){\n'+load+'\n'+filters+'\n}',sandbox);
 return {meter,sandbox,values,resolve,reject,act:(a)=>sandbox.handleAction(a,null)};
}
for(const [action,field] of [['apply-find-events-quick-search','fe-quick-search'],['apply-find-events-filter','fe-region']]){
 test(action+' during connection is intentional, even if connection later succeeds',async()=>{
  const f=fixture();f.act('load-public-tournaments');assert.equal(f.meter.snapshot().active,1);
  f.values[field]='synthetic query';f.act(action);
  assert.equal(f.meter.snapshot().terminal.filter,1);assert.equal(f.meter.snapshot().active,0);
  f.resolve();await tick();const s=f.meter.snapshot();
  assert.equal(s.terminal.filter,1);assert.equal(s.terminal.connect,0);assert.equal(s.automaticFallbacks,0);assert.equal(s.automaticFallbackPercentOfCompleted,0);
  assert.equal(s.completed,1);assert.equal(f.sandbox.homepageR2FallbackGeneration,1);
  assert.equal(f.sandbox.controllerSwitches,0,'do not change pre-existing navigation behavior');
 });
}
test('actual connection rejection without intentional filter remains automatic',async()=>{
 const f=fixture();f.act('load-public-tournaments');f.reject(Error('offline'));await tick();
 const s=f.meter.snapshot();assert.equal(s.terminal.filter,0);assert.equal(s.terminal.connect,1);assert.equal(s.automaticFallbackPercentOfCompleted,100);
});
test('empty search does not prematurely end a pending R2 attempt',async()=>{
 const f=fixture();f.act('load-public-tournaments');f.act('apply-find-events-quick-search');
 assert.equal(f.meter.snapshot().active,1);assert.equal(f.meter.snapshot().terminal.filter,0);
 f.resolve();await tick();assert.equal(f.sandbox.beginCalls,1);assert.equal(f.meter.snapshot().active,1);
 assert.equal(f.meter.snapshot().completed,0);
});
test('connection rejection after deliberate filter cannot overwrite the terminal intent',async()=>{
 const f=fixture();f.act('load-public-tournaments');f.values['fe-quick-search']='synthetic query';f.act('apply-find-events-quick-search');f.reject(Error('offline'));await tick();
 const s=f.meter.snapshot();assert.equal(s.terminal.filter,1);assert.equal(s.terminal.connect,0);assert.equal(s.automaticFallbacks,0);assert.equal(s.completed,1);
});
