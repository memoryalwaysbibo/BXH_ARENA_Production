const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {test}=require('node:test');
const src=fs.readFileSync(__dirname+'/../modules/cloud/cloud-runtime.js','utf8');
const helper=src.slice(src.indexOf('  function logTournamentOperationFailure('),src.indexOf('  // Release switch:'));
function setup(log){
  const context=vm.createContext({console:{warn:log}});
  vm.runInContext(helper+'\n globalThis.report=logTournamentOperationFailure;',context);
  return context.report;
}
test('safe structured denial diagnostic',()=>{
  let record; setup((_,x)=>record=x)('draw','BXH-ABC234',{code:'firestore/permission-denied',message:'SECRET',details:{token:'SECRET'}});
  assert.equal(record.errorCode,'permission-denied');assert.equal(record.operation,'draw');assert.equal(record.room,'BXH-ABC234');assert.equal(record.outcome,'not-confirmed');assert.ok(!JSON.stringify(record).includes('SECRET'));
});
test('separate mock error categories',()=>{
  const codes=[]; const report=setup((_,x)=>codes.push(x.errorCode));
  for(const code of ['functions/aborted','unavailable','failed-precondition','unrecognized-secret'])report('roster-save','BXH-ABC234',{code});
  assert.deepEqual(codes,['aborted','unavailable','failed-precondition','unknown']);
});
test('invalid room and operation are redacted',()=>{
  let record; setup((_,x)=>record=x)('SECRET','user@example.com',{code:'SECRET'});
  assert.equal(record.room,null);assert.equal(record.operation,'tournament-sync');assert.equal(record.errorCode,'unknown');
});
test('logging failure does not affect operations',()=>{assert.doesNotThrow(()=>setup(()=>{throw Error('logger offline')})('start','BXH-ABC234',{code:'internal'}))});
test('existing callable error is rethrown unchanged',async()=>{
  const logs=[]; const error=Object.assign(Error('synthetic'),{code:'internal'});
  const method=src.match(/async adminOverrideRoster\(payload\)\{[\s\S]*?\n    \},/)[0].slice(0,-1);
  const ctx=vm.createContext({console:{warn:(_,r)=>logs.push(r)},callEngagementFunction:async()=>{throw error}});
  vm.runInContext(helper+'\n globalThis.api={'+method+'};',ctx);
  await assert.rejects(ctx.api.adminOverrideRoster({code:'BXH-ABC234'}),e=>e===error);
  assert.equal(logs.length,1);assert.equal(logs[0].errorCode,'internal');
});
test('successful mock call stays silent and retains result',async()=>{
  const logs=[]; const receipt={ok:true};
  const method=src.match(/async adminOverrideRoster\(payload\)\{[\s\S]*?\n    \},/)[0].slice(0,-1);
  const ctx=vm.createContext({console:{warn:(_,r)=>logs.push(r)},callEngagementFunction:async()=>receipt});
  vm.runInContext(helper+'\n globalThis.api={'+method+'};',ctx);
  assert.equal(await ctx.api.adminOverrideRoster({code:'BXH-ABC234'}),receipt); assert.equal(logs.length,0);
});

test('isolated callable preserves original errors when diagnostics are unavailable',async()=>{
  const error=Object.assign(Error('synthetic'),{code:'internal'});
  for(const name of ['adminRecoverOnsiteWaitlist','adminOverrideRoster','adminOverrideCheckin']){
    const method=src.match(new RegExp('async '+name+'\\(payload\\)\\{[\\s\\S]*?\\n    \\},'))[0].slice(0,-1);
    const context=vm.createContext({callEngagementFunction:async()=>{throw error}});
    vm.runInContext('globalThis.api={'+method+'};',context);
    await assert.rejects(context.api[name]({code:'BXH-ABC234'}),e=>e===error);
  }
});
