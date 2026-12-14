const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync(require.resolve('../modules/main-app/watch-return.js'),'utf8');
function fixture(){
  const history={state:{keep:1},steps:0,replaceState(s){this.state=s},pushState(s){this.steps++;this.state=s},back(){this.steps--}};
  const env={history,window:{addEventListener(){}},currentRole:'player',currentAuthUid:()=>'a',state:{cloudCode:'ROOM'},publicWatchReturnContext:'player-registered',activeTab:'bracket'};
  vm.runInNewContext(source,env);
  return {env,api:env.window.BXHWatchReturn,history};
}
test('family selection is isolated by account and never hides the only group',()=>{
  const {api,env}=fixture(),self={},child={familyPlayerId:'kid'},rows=[self,child];
  assert.equal(api.schedule(rows).rows[0],self);
  api.choose('kids');
  assert.equal(api.schedule(rows).rows[0],child);
  assert.equal(api.schedule([self]).rows[0],self);
  env.currentAuthUid=()=>'b';
  assert.equal(api.schedule(rows).rows[0],self);
});
test('watch tabs share a single browser entry and preserve other state',()=>{
  const {api,history,env}=fixture();
  const a={id:'a',owner:'player:a',source:'player-registered',code:'ROOM'};
  api.joined({...a,code:'OTHER'});assert.equal(history.steps,0);
  api.joined(a);api.switched('live');api.switched('bracket');
  assert.equal(history.state.keep,1);assert.equal(history.steps,1);
  assert.equal(history.state.bxhWatchV15.tab,'bracket');
  env.currentAuthUid=()=>'b';assert.equal(api.back(),false);
  env.currentAuthUid=()=>'a';assert.equal(api.back(),true);api.back();assert.equal(history.steps,0);
});
test('schedule badges describe only the hidden family group',()=>{
  const {api}=fixture(),rows=[{},{familyPlayerId:'child'}];
  const highlights={kids:['soon'],self:['called']};
  assert.match(api.schedule(rows,highlights).html,/下一場/);
  assert.doesNotMatch(api.schedule(rows,highlights).html,/準備上場/);
  api.choose('kids');
  assert.match(api.schedule(rows,highlights).html,/準備上場/);
  assert.doesNotMatch(api.schedule(rows,highlights).html,/下一場/);
});
