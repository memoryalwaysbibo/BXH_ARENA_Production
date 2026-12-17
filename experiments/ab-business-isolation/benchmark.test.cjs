'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {run,workload}=require('./benchmark.cjs');
test('same synthetic workload completes without losing any operation in either model',()=>{
 const data=workload(),a=run(false,data),b=run(true,data);
 assert.equal(a.operations,80);assert.equal(b.operations,80);assert.equal(a.writes,b.writes);
 assert(b.conflicts<a.conflicts);assert(b.readBytes<a.readBytes);assert(b.writeBytes<a.writeBytes);
 assert.equal(b.aNotifications,32);assert.equal(b.bNotifications,48);assert(b.p95CompletionRound<a.p95CompletionRound);
});
test('distinct rooms do not inherently contend for a room document',()=>{
 const data=workload();data.events=[{lane:'A',room:'DEMO-A',key:'p0'},{lane:'B',room:'DEMO-B',key:'m0',bucket:0}];
 assert.equal(run(false,data).conflicts,0);assert.equal(run(true,data).conflicts,0);
});
