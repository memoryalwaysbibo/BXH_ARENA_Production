'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createMeasurement,createSampledTransport}=require('../modules/main-app/homepage-r2.js');
test('first rendered sends an independent readiness event without waiting for leave; local terminal stays intact',()=>{
 let t=0;const first=[],legacy=[],m=createMeasurement(()=>t,e=>legacy.push(e),e=>first.push(e));
 m.start();t=180;m.confirmed();t=300;m.rendered();m.rendered();
 assert.deepEqual(first,[{schema:2,cohort:'r2-browser-first-load-v2',terminal:'ready',confirmed:true,domReady:true,confirmedBucket:1,domBucket:2}]);
 assert.equal(m.snapshot().active,1);assert.equal(legacy.length,0);
 m.finish('watch');assert.equal(first.length,1);assert.equal(legacy[0].terminal,'watch');assert.equal(m.snapshot().automaticAfterDom,1);
});
test('pre-DOM automatic and intentional outcomes separated',()=>{
 const events=[],m=createMeasurement(()=>0,()=>{},e=>events.push(e));
 for(const reason of ['watch','read','unavailable','connect','full_list','filter','leave']){m.start();m.finish(reason);}
 assert.deepEqual(events.map(e=>e.terminal),['watch','read','unavailable','connect','full_list','filter','leave']);
 assert(events.every(e=>e.schema===2&&!e.domReady));
});
test('shared sampling only once per document and no retry',async()=>{
 let draws=0,sends=0;const t=createSampledTransport({enabled:true,random:()=>{draws++;return .05;},send:()=>{sends++;throw Error('offline');}});
 const m=createMeasurement(()=>0,()=>{},e=>t.submit(e));m.start();m.confirmed();m.rendered();m.finish('leave');m.start();m.finish('connect');
 await new Promise(r=>setImmediate(r));assert.equal(draws,1);assert.equal(sends,1);
});
