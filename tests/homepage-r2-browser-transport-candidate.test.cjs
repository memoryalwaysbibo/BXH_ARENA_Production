'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createMeasurement,createSampledTransport,transportWindowActive}=require('../modules/main-app/homepage-r2.js');
const tick=()=>new Promise(r=>setImmediate(r));
test('finite owner-approved pilot window and disabled transport behavior',async()=>{
 const start=Date.parse('2026-12-06T04:00:00.000Z'),end=Date.parse('2026-12-13T04:00:00.000Z');
 assert.equal(transportWindowActive(start-1),false);assert.equal(transportWindowActive(start),true);assert.equal(transportWindowActive(end-1),true);assert.equal(transportWindowActive(end),false);assert.equal(transportWindowActive(NaN),false);
 let draws=0,sends=0;const t=createSampledTransport({random:()=>{draws++;return 0;},send:()=>sends++});
 t.submit({});await tick();assert.equal(draws,0);assert.equal(sends,0);
});
test('one terminal event per attempt, exact schema and bucket semantics',()=>{
 let now=0;const events=[],m=createMeasurement(()=>now,e=>events.push(e));
 m.start();now=100;m.confirmed();now=500;m.rendered();m.finish('filter');m.finish('connect');
 assert.deepEqual(events,[{schema:1,cohort:'r2-browser-v1',terminal:'filter',confirmed:true,domReady:true,confirmedBucket:1,domBucket:3}]);
 assert.equal(m.snapshot().automaticFallbacks,0);
});
test('selected first completed attempt sends once asynchronously and never retries',async()=>{
 let draws=0,sends=0;const t=createSampledTransport({enabled:true,random:()=>{draws++;return .05;},send:async()=>{sends++;throw Error('offline');}});
 const m=createMeasurement(()=>0,e=>t.submit(e));
 m.start();m.finish('watch');m.start();m.finish('leave');assert.equal(sends,0);
 await tick();assert.equal(draws,1);assert.equal(sends,1);assert.equal(m.snapshot().completed,2);
});
test('nonselected document does not resample subsequent attempts',async()=>{
 let draws=0,sends=0;const t=createSampledTransport({enabled:true,random:()=>{draws++;return .1;},send:()=>sends++});
 t.submit({});t.submit({});await tick();assert.equal(draws,1);assert.equal(sends,0);
});
test('missing timing and callback failure do not alter local classification',()=>{
 const events=[],m=createMeasurement(()=>NaN,e=>{events.push(e);throw Error('attachment');});
 m.start();m.confirmed();m.rendered();m.finish('read');
 assert.deepEqual(events,[{schema:1,cohort:'r2-browser-v1',terminal:'read',confirmed:true,domReady:true,confirmedBucket:null,domBucket:null}]);
 assert.equal(m.snapshot().automaticAfterDom,1);assert.equal(m.snapshot().domReady.count,0);
});
