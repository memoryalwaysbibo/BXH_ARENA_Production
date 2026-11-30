'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('modules/main-app/core.js','utf8');
const first=source.indexOf('function ladderTransactionActorLabel('),last=source.indexOf('function deriveDoubleElimPlacements(',first);
assert(first>=0&&last>first);
const ctx=vm.createContext({esc:s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')});
vm.runInContext(source.slice(first,last),ctx);
test('V3, other event awards and auto settlement all display the system label without rewriting historical actors',()=>{
 const rows=[{type:'event',eventCode:'BXH-V3',eventName:'V3測試',actorName:'管理員甲',actorUid:'manual-a',delta:10},{type:'event',eventCode:'PTN-EXAMPLE',actorName:'管理員乙',actorUid:'manual-b',delta:100},{type:'event',actorName:'BXH AUTO',actorUid:'system',delta:29}];
 const snapshot=JSON.stringify(rows),html=ctx.renderLadderTransactionList(rows);
 assert.equal((html.match(/<td>BXH AUTO<\/td>/g)||[]).length,3);
 assert.doesNotMatch(html,/管理員甲|管理員乙|manual-a|manual-b/);
 assert.match(html,/V3測試/);assert.equal(JSON.stringify(rows),snapshot);
});
test('manual adjustments and unknown transaction types retain actual actor or fallback',()=>{
 const html=ctx.renderLadderTransactionList([{type:'adjustment',actorName:'黑爸',delta:-10},{type:'adjustment',actorUid:'admin-id',delta:-100},{type:'other',actorName:'其他人'},{type:'adjustment'}]);
 assert.match(html,/<td>黑爸<\/td>/);assert.match(html,/<td>admin-id<\/td>/);assert.match(html,/<td>其他人<\/td>/);assert.match(html,/<td>—<\/td>/);assert.doesNotMatch(html,/BXH AUTO/);
});
