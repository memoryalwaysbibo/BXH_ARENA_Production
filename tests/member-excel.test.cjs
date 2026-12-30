const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../modules/cloud/cloud-runtime.js'),'utf8');
const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
function harness(n,deny=Infinity){
  const reads=[],saves=[];
  const rows=Array.from({length:n},(_,i)=>({id:'syn'+i,data:()=>({realName:'fixture',uid:'wrong',email:i+'@example.invalid'})}));
  let checks=0;
  const ctx={authReady:true,authHandle:{currentUser:{uid:'owner'}},dbHandle:{},USERS_COLLECTION:'users',withTimeout:p=>p,fx:{
    doc:()=>({}),getDocFromServer:async()=>({exists:()=>true,data:()=>({active:true,role:++checks>=deny?'admin':'super_admin'})}),
    collection:()=>({}),limit:limit=>({limit}),startAfter:d=>({offset:rows.indexOf(d)+1}),query:(...args)=>Object.assign({},...args),
    getDocs:async({offset=0,limit})=>{const docs=rows.slice(offset,offset+limit);reads.push(...docs.map(d=>d.id));return {docs};}
  }};
  vm.runInNewContext('service=({'+src.slice(src.indexOf('    async queryManagedAccounts('),src.indexOf('    async listUsers('))+'})',ctx);
  const handle={name:'synthetic.xlsx',createWritable:async()=>({write:async b=>saves.push(b),close:async()=>saves.push('closed'),abort:async()=>saves.push('aborted')})};
  return {reads,saves,params:{uid:'owner',valid:()=>true,auth:ctx.service,handle,notify:()=>{}}};
}
const mod=import('../modules/main-app/iam-export.mjs');
test('toolbar action is super-admin only',()=>{
  assert.match(core,/const SUPER_ADMIN_ONLY_ACTIONS = new Set\(\[[^\]]*"account-export-excel"/);
  assert.match(core,/isSuperAdmin\(\)\?.{0,100}data-action="account-export-excel"/);
});
for(const n of [50,51,150,1570])test('all '+n+' documents once',async()=>{
  const h=harness(n);await (await mod).exportAll(h.params);
  assert.equal(h.reads.length,n);assert.equal(new Set(h.reads).size,n);
  assert.equal(h.saves[1],'closed');
});
for(const deny of [1,2,3,4])test('revocation at check '+deny,async()=>{
  const h=harness(80,deny);await assert.rejects((await mod).exportAll(h.params),/not-authorized/);
  assert.ok(!h.saves.includes('closed'));if(deny===1)assert.equal(h.reads.length,0);
  if(deny===4)assert.equal(h.saves[1],'aborted');
});
test('no partial file on offline page or missing continuation',async()=>{
  for(const page of [{users:[{uid:'1'}],truncated:true},{users:[{uid:'1'},{uid:'1'}],truncated:false}]){
    const h=harness(1);h.params.auth.queryManagedAccounts=async()=>page;
    await assert.rejects((await mod).exportAll(h.params));assert.equal(h.saves.length,0);
  }
});
