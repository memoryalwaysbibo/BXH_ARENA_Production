'use strict';
// Tests of the existing read result boundary, not a cloud transport or an
// authorization test. Fake snapshots contain only synthetic values.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../../modules/cloud/cloud-runtime.js'),'utf8');
const begin=source.indexOf('    async readBracketFromServer(code){'),end=source.indexOf('    async pushUpdate(',begin);
assert(begin>=0&&end>begin);
function harness(privateDoc,publicDoc){
 let reads=0;
 const ctx=vm.createContext({cloudEnabled:true,dbHandle:{},fx:{
  doc:(_,collection,id)=>collection+'/'+id,
  getDocFromServer:async path=>{reads++;const data=path.startsWith('tournaments/')?privateDoc:publicDoc;return{exists:()=>!!data,data:()=>structuredClone(data)};}
 }});
 const api=vm.runInContext('({'+source.slice(begin,end)+'})',ctx);
 return {read:()=>api.readBracketFromServer('DEMO-ROOM'),reads:()=>reads};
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
