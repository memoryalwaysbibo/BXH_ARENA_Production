'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createPreviewPool,previewPoolStillCurrent}=require('../modules/main-app/bracket-commit.js');
test('compact local projection contains no registration or personal records',()=>{
 const full=[{id:'a',name:'吳小明',checkedIn:true,registrationUid:'private',email:'private',checkinAt:123},{id:'b',name:'吳小明',checkedIn:true},{id:'c',name:'另一人'}];
 const before=JSON.stringify(full),pool=createPreviewPool(full,3);
 assert.deepEqual(pool.players,[{id:'a',name:'吳小明',label:'吳小明-A'},{id:'b',name:'吳小明',label:'吳小明-B'},{id:'c',name:'另一人',label:'另一人'}]);
 assert.equal(JSON.stringify(full),before);
 assert(!JSON.stringify(pool).includes('private'));
});
test('existing duplicate suffixes survive reordering or withdrawal without rewriting canonical names',()=>{
 const players=[{id:'a',name:'吳小明'},{id:'b',name:'吳小明'}],first=createPreviewPool(players,1);
 const reversed=createPreviewPool([...players].reverse(),1,first.players);
 assert.equal(reversed.players[0].label,'吳小明-B');assert.equal(reversed.players[1].label,'吳小明-A');
 assert.equal(createPreviewPool([players[1]],2,first.players).players[0].label,'吳小明-B');
});
test('literal names with suffixes do not collide with generated labels',()=>{
 const pool=createPreviewPool([{id:'a',name:'吳小明'},{id:'b',name:'吳小明'},{id:'c',name:'吳小明-A'}],1);
 assert.equal(new Set(pool.players.map(p=>p.label)).size,3);
 assert.equal(pool.players[2].label,'吳小明-A');
});
test('name and membership changes or stale revisions require new confirmation',()=>{
 const players=[{id:'a',name:'甲'},{id:'b',name:'乙'}],pool=createPreviewPool(players,1);
 assert.equal(previewPoolStillCurrent(pool,[...players].reverse(),1),true);
 assert.equal(previewPoolStillCurrent(pool,players,2),false);
 assert.equal(previewPoolStillCurrent(pool,[players[0]],1),false);
 assert.equal(previewPoolStillCurrent(pool,[{id:'a',name:'丙'},players[1]],1),false);
 assert.throws(()=>createPreviewPool([players[0],players[0]],1),/invalid-preview-identity/);
});
