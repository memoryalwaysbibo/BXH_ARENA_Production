'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=fs.readFileSync('modules/main-app/core.js','utf8'),cloud=fs.readFileSync('modules/cloud/cloud-runtime.js','utf8');
function fragment(s,a,b){const x=s.indexOf(a),y=s.indexOf(b,x+1);assert(x>=0&&y>x);return s.slice(x,y);}
function fixture({result={ok:true},admin=true}={}){
 const calls=[],toasts=[],inputs={'ladder-adjust-points':{value:'90'},'ladder-adjust-reason':{value:'回收測試積分'}};
 const ctx=vm.createContext({pendingModal:null,ladderSelectedUid:null,ladderPublicData:{control:{currentSeason:'S1'},players:[{uid:'p1',playerName:'測試玩家',seasonPoints:100,careerPoints:200}]},isAdminTierOrAbove:()=>admin,currentAuthUid:()=> 'admin',render(){},showToast:(m,e)=>toasts.push({m,e}),esc:s=>String(s??''),document:{getElementById:id=>inputs[id]},window:{cloudSync:{adjustLadderPoints:async(...args)=>{calls.push(args);return result;}}},adminDisplayName:'admin',userProfile:{displayName:'admin'},ladderPublicLoaded:true,ladderAdminLogsLoaded:true,myLadderProfileCache:{},loadLadderPublic:async()=>{},loadLadderAdminLogs:async()=>{}});
 vm.runInContext(fragment(core,'function ladderAdjustmentValue(','function renderLadderSeasonHistory(')+fragment(core,'function renderModal(){','/* ==== tab: history ===='),ctx);
 return {ctx,calls,toasts,inputs};
}
test('click target opens visible adjustment modal with selected player, baseline and reason input',()=>{
 const f=fixture();f.ctx.openLadderAdjustment('p1');const html=f.ctx.renderModal();assert.match(html,/role="dialog"/);assert.match(html,/手動更正積分｜測試玩家/);assert.match(html,/id="ladder-adjust-points"[^>]*value="100"/);assert.match(html,/id="ladder-adjust-reason"/);assert.match(html,/確認更正/);
});
test('confirmation sends expected baseline and exact new total, then closes after success',async()=>{
 const f=fixture();f.ctx.openLadderAdjustment('p1');const mm=f.ctx.pendingModal;await f.ctx.submitLadderAdjustment(mm);assert.deepEqual(JSON.parse(JSON.stringify(f.calls)),[['p1',90,'回收測試積分','admin',{seasonId:'S1',seasonPoints:100}]]);assert.equal(f.ctx.pendingModal,null);assert.match(f.toasts[0].m,/更正完成/);
});
test('invalid number, missing reason and stale points keep modal open without false success',async()=>{
 const f=fixture({result:{ok:false,reason:'points-changed'}});f.ctx.openLadderAdjustment('p1');const mm=f.ctx.pendingModal;
 for(const value of ['','-10','1.5','1e2','100']){f.inputs['ladder-adjust-points'].value=value;await f.ctx.submitLadderAdjustment(mm);assert.equal(f.calls.length,0);assert.equal(f.ctx.pendingModal,mm);}
 f.inputs['ladder-adjust-points'].value='90';f.inputs['ladder-adjust-reason'].value='';await f.ctx.submitLadderAdjustment(mm);assert.equal(f.calls.length,0);
 f.inputs['ladder-adjust-reason'].value='測試回收';await f.ctx.submitLadderAdjustment(mm);assert.equal(f.calls.length,1);assert.match(mm.error,/積分或賽季已變更/);assert.equal(f.ctx.pendingModal,mm);assert.equal(f.toasts.length,0);
});
test('non-admin cannot open adjustment',()=>{const f=fixture({admin:false});f.ctx.openLadderAdjustment('p1');assert.equal(f.ctx.pendingModal,null);assert.equal(f.calls.length,0);});
function runtime({points=100,season='S1'}={}){
 const writes=[];const ctx={cloudEnabled:true,authHandle:{currentUser:{uid:'admin'}},dbHandle:{},fx:{doc:(_db,...parts)=>parts.join('/'),collection:()=>({}),serverTimestamp:()=>1,runTransaction:async(_db,fn)=>fn({get:async ref=>({exists:()=>true,data:()=>ref==='ladderPlayers/p1'?{currentSeason:season,seasonPoints:points,careerPoints:200}:{currentSeason:season}}),update:(...x)=>writes.push(x),set:(...x)=>writes.push(x)})},cloudLadderTier:()=> '黑鐵',cloudLadderTierIndex:()=>0};
 const src=fragment(cloud,'    async adjustLadderPoints(','    async openNewLadderSeason(');const api=vm.runInNewContext('({'+src+'})',ctx);return {api,writes};
}
test('transaction rejects stale displayed points and season without writes',async()=>{
 const a=runtime({points:110});assert.equal((await a.api.adjustLadderPoints('p1',90,'test','admin',{seasonId:'S1',seasonPoints:100})).reason,'points-changed');assert.equal(a.writes.length,0);
 const b=runtime({season:'S2'});assert.equal((await b.api.adjustLadderPoints('p1',90,'test','admin',{seasonId:'S1',seasonPoints:100})).reason,'season-changed');assert.equal(b.writes.length,0);
});
test('matching baseline writes points and audit together, repeat is rejected after changed baseline',async()=>{
 const f=runtime();const r=await f.api.adjustLadderPoints('p1',90,'test','admin',{seasonId:'S1',seasonPoints:100});assert.equal(r.delta,-10);assert.equal(f.writes.length,2);assert.equal(f.writes[0][1].careerPoints,190);assert.equal(f.writes[1][1].delta,-10);
});
