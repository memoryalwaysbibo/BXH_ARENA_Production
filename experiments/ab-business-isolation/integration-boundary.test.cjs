'use strict';
// Tests of the existing read result boundary, not a cloud transport or an
// authorization test. Fake snapshots contain only synthetic values.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../../modules/cloud/cloud-runtime.js'),'utf8');
const begin=source.indexOf('    async readBracketFromServer(code){'),end=source.indexOf('    async pushUpdate(',begin);
assert(begin>=0&&end>begin);
const helperStart=source.indexOf('  const AB_READBACK_OBSERVATION_ENABLED = false;'),helperEnd=source.indexOf('  // Release switch:',helperStart);
assert(helperStart>=0&&helperEnd>helperStart);
function harness(privateDoc,publicDoc,{enable=false,loggerThrows=false}={}){
 let reads=0;const diagnostics=[];
 const ctx=vm.createContext({cloudEnabled:true,dbHandle:{},console:{debug:(...args)=>{if(loggerThrows)throw Error("logger failed");diagnostics.push(args);}},fx:{
  doc:(_,collection,id)=>collection+'/'+id,
  getDocFromServer:async path=>{reads++;const data=path.startsWith('tournaments/')?privateDoc:publicDoc;return{exists:()=>!!data,data:()=>structuredClone(data)};}
 }});
 vm.runInContext(source.slice(helperStart,helperEnd).replace('= false;',enable?'= true;':'= false;'),ctx);
 const api=vm.runInContext('({'+source.slice(begin,end)+'})',ctx);
 return {read:()=>api.readBracketFromServer('DEMO-ROOM'),reads:()=>reads,diagnostics};
}
test('existing authorized readback shape omits root version metadata needed for A/B shadow',async()=>{
 const state={id:'synthetic-room',meta:{formatType:'single'},players:[],matches:[]};
 const tags={registrationFlowVersion:3,registrationFormalRevision:6,qrCheckinRevision:5,tournamentPhase:'waiting'};
 const h=harness({...tags,data:JSON.stringify(state)},{...tags,bracketView:JSON.stringify(state)});
 const result=await h.read();
 assert.equal(result.ok,true);assert.equal(h.reads(),2);
 assert.deepEqual(Object.keys(result).sort(),['data','ok','publicData']);
 for(const key of Object.keys(tags))assert.equal(Object.hasOwn(result,key)||Object.hasOwn(result.data,key)||Object.hasOwn(result.publicData,key),false);
 // An observation cannot infer these values from the lossy read envelope.
 assert.equal(result.data.id,'synthetic-room');
});
test('existing failed or incomplete read returns no source for observer',async()=>{
 const h=harness({data:'{}'},null);const r=await h.read();
 assert.equal(r.ok,false);assert.deepEqual(Object.keys(r),['ok']);assert.equal(h.reads(),2);
 const malformed=harness({data:'not-json'},{bracketView:'{}'});
 assert.equal((await malformed.read()).ok,false);
});
test('disabled candidate has no observation; enabled local harness reports only fixed categories',async()=>{
 const state={id:'private-room',players:[{id:'private-id',name:'private-name',phone:'private-phone'}],qrCheckinRevision:8};
 const a={data:JSON.stringify(state),registrationFlowVersion:3,registrationFormalRevision:11,qrCheckinRevision:8,tournamentPhase:'waiting'};
 const b={bracketView:JSON.stringify({players:[],qrCheckinRevision:8}),registrationFlowVersion:3,registrationFormalRevision:12,tournamentPhase:'waiting'};
 const off=harness(a,b),on=harness(a,b,{enable:true});
 const legacy=await off.read(),observed=await on.read();
 assert.deepEqual(JSON.parse(JSON.stringify(observed)),JSON.parse(JSON.stringify(legacy)));assert.equal(off.reads(),2);assert.equal(on.reads(),2);assert.equal(off.diagnostics.length,0);
 assert.equal(on.diagnostics.length,1);
 const summary=JSON.parse(JSON.stringify(on.diagnostics[0][1]));
 assert.deepEqual(summary,{versions:{registrationFlowVersion:'matched',registrationQueueVersion:'missing',registrationRosterRevision:'missing',qrCheckinRevision:'matched',registrationFormalRevision:'mismatch',onsiteWaitlistRuntimeRevision:'missing'},content:{scope:'unsupported'},phase:'matched'});
 assert(!JSON.stringify(on.diagnostics).includes('private-'));
});
test('observation failure preserves successful result; failed source produces no observation',async()=>{
 const a={data:'{"id":"synthetic","players":[]}'},b={bracketView:'{"players":[]}'};
 const off=harness(a,b),on=harness(a,b,{enable:true,loggerThrows:true});
 assert.deepEqual(JSON.parse(JSON.stringify(await on.read())),JSON.parse(JSON.stringify(await off.read())));assert.equal(on.reads(),2);
 const failed=harness(a,null,{enable:true});assert.equal((await failed.read()).ok,false);assert.equal(failed.diagnostics.length,0);
});
test('content comparison checks identities, attendance, scores and result without changing the primary view',async()=>{
 const state={id:'private-room',meta:{formatType:'single'},players:[{id:'private-a',name:'same-name',checkedIn:true},{id:'private-b',name:'same-name',checkedIn:false}],matches:[{id:'match-one',a:{playerId:'private-a'},b:{playerId:'private-b'},scoreA:1,scoreB:0}],archiveStatus:'ongoing'};
 const publicState=structuredClone(state);publicState.players.reverse();
 const a={data:JSON.stringify(state)},b={bracketView:JSON.stringify(publicState)};
 const h=harness(a,b,{enable:true});const original=await h.read();
 assert.deepEqual(JSON.parse(JSON.stringify(h.diagnostics[0][1].content)),{scope:'individual-single',roster:'matched',pairing:'matched',scores:'matched',result:'matched'});
 publicState.players[0].checkedIn=true;publicState.matches[0].scoreA=2;publicState.archiveStatus='completed';
 const mismatch=harness(a,{bracketView:JSON.stringify(publicState)},{enable:true});
 assert.equal((await mismatch.read()).data.matches[0].scoreA,1);
 assert.deepEqual(JSON.parse(JSON.stringify(mismatch.diagnostics[0][1].content)),{scope:'individual-single',roster:'mismatch',pairing:'matched',scores:'mismatch',result:'mismatch'});
 assert(!JSON.stringify(mismatch.diagnostics).includes('private-'));assert(!JSON.stringify(mismatch.diagnostics).includes('same-name'));
 assert.equal(h.reads(),2);assert.equal(mismatch.reads(),2);assert.equal(original.data.players.length,2);
});
test('bucket roots and unsupported modes do not compare stale root results',async()=>{
 const a={data:JSON.stringify({meta:{formatType:'single'},players:[],matches:[]})};
 const b={bracketView:JSON.stringify({meta:{formatType:'single'},players:[],matches:[]})};
 for(const [x,y] of [[{...a,scoreStorage:{}},b],[a,{...b,scoreBucketProjection:{}}]]){
  const h=harness(x,y,{enable:true});assert.equal((await h.read()).ok,true);
  assert.deepEqual(JSON.parse(JSON.stringify(h.diagnostics[0][1].content)),{scope:'existing-bucket'});
 }
 const h=harness({...a,data:JSON.stringify({meta:{formatType:'double'}})},b,{enable:true});await h.read();
 assert.deepEqual(JSON.parse(JSON.stringify(h.diagnostics[0][1].content)),{scope:'unsupported'});
});
test('malformed or duplicate row identifiers are not reported as matching',async()=>{
 const state={meta:{formatType:'single'},players:[{id:'a',name:'same'},{id:'a',name:'same'}],matches:[]};
 const h=harness({data:JSON.stringify(state)},{bracketView:JSON.stringify(state)},{enable:true});await h.read();
 assert.equal(h.diagnostics[0][1].content.roster,'invalid');
});
