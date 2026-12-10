'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../commerce-ui.js'),'utf8');
function setup({response,renderFail=false}={}){
 const calls=[],timers=new Map();let seq=0,fail=renderFail;
 const sandbox={window:{engagementService:{commerce:async p=>{calls.push(p.action);return response?response(p):{ok:true,products:[],storeOpen:true,tickets:[]};}}},
 currentAuthUid:()=> 'fixture',engagementSessionEpoch:1,isSuperAdmin:()=>false,isPartnerOrganizerMode:()=>true,
 activeTab:'commerce-shop',render(){if(fail){fail=false;throw Error('render-failed');}},setTimeout(fn,ms){const id=++seq;timers.set(id,{fn,ms});return id;},clearTimeout(id){timers.delete(id);},URL,Date,esc:String,
 sessionStorage:{getItem:()=>null},document:{addEventListener(){},querySelector(){return null;}}};
 vm.createContext(sandbox);vm.runInContext(source,sandbox);
 return {ui:sandbox.window.BXHCommerce,sandbox,calls,timers,runTimers(ms){for(const [id,t] of [...timers])if(t.ms===ms){timers.delete(id);t.fn();}}};
}
test('render exception releases loading lock rather than trapping subsequent reads',async()=>{
 const f=setup({renderFail:true});f.ui.shop();const c=f.ui.context();
 await f.ui.load('catalog');assert.equal(c.loading,false);assert.ok(c.error);await f.ui.load('catalog');assert.equal(c.loading,false);assert.equal(c.products.length,0);
});
test('missing read payload does not silently requeue indefinitely',async()=>{
 for(const kind of ['catalog','my-tickets']){
  const f=setup({response:()=>({ok:true})});f.ui.shop();await f.ui.load(kind);const c=f.ui.context();assert.equal(c.loading,false);assert.match(c.error,/資料格式/);
 }
});
test('a hung read has a bounded wait and late data cannot overwrite a manual retry',async()=>{
 let resolve;const f=setup({response:()=>new Promise(r=>{resolve=r;})});f.ui.shop();const pending=f.ui.load('catalog');const c=f.ui.context();assert.equal(c.loading,true);
 f.runTimers(20000);await pending;assert.equal(c.loading,false);assert.match(c.error,/逾時/);
 f.sandbox.window.engagementService.commerce=async()=>({ok:true,products:[{id:'fresh'}],storeOpen:true});
 await f.ui.load('catalog');assert.equal(c.products[0].id,'fresh');resolve({ok:true,products:[{id:'late'}],storeOpen:true});await Promise.resolve();assert.equal(c.products[0].id,'fresh');
});
test('scheduled read from previous surface does not occupy current storefront',async()=>{
 const f=setup();f.ui.shop();f.sandbox.activeTab='commerce-orders';f.ui.orders();f.runTimers(0);await new Promise(r=>setImmediate(r));assert.deepEqual(f.calls,['my-orders']);
});
test('empty catalogs and empty ticket wallets are valid confirmed results',async()=>{
 const f=setup();f.ui.shop();await f.ui.load('catalog');await f.ui.load('my-tickets');const c=f.ui.context();assert.equal(c.products.length,0);assert.equal(c.tickets.length,0);assert.equal(c.error,'');assert.equal(c.loading,false);
});
