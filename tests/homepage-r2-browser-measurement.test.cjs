'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createMeasurement,create}=require('../modules/main-app/homepage-r2.js');
const tick=()=>new Promise(r=>setImmediate(r));
test('one attempt and first confirmed/DOM timestamps only; bounded buckets and independent snapshots',()=>{
 let t=0;const m=createMeasurement(()=>t);
 m.start();t=20;m.start();m.rendered();t=150;m.confirmed();t=600;m.confirmed();m.rendered();t=800;m.rendered();
 const s=m.snapshot();assert.equal(s.attempts,1);assert.equal(s.active,1);assert.equal(s.confirmed.count,1);assert.equal(s.domReady.count,1);
 assert.equal(s.confirmed.buckets[1],1);assert.equal(s.domReady.buckets[3],1);s.terminal.watch=99;s.domReady.buckets[3]=99;
 assert.equal(m.snapshot().terminal.watch,0);assert.equal(m.snapshot().domReady.buckets[3],1);
});
test('automatic failures distinguished from complete-list/search/leave, before and after visible DOM',()=>{
 let t=0;const m=createMeasurement(()=>t);
 m.start();m.finish('watch');m.finish('watch');
 m.start();m.confirmed();m.rendered();m.finish('read');
 for(const reason of ['full_list','filter','leave','connect','unavailable']){m.start();m.finish(reason);}
 m.start();const s=m.snapshot();assert.equal(s.attempts,8);assert.equal(s.completed,7);assert.equal(s.active,1);
 assert.equal(s.automaticFallbacks,4);assert.equal(s.automaticBeforeDom,3);assert.equal(s.automaticAfterDom,1);assert.equal(s.automaticFallbackPercentOfCompleted,57.14);
 assert.equal(s.terminal.full_list,1);assert.equal(s.terminal.filter,1);assert.equal(s.terminal.leave,1);
});
test('invalid clocks and reasons cannot create fabricated samples or change outcome',()=>{
 const m=createMeasurement(()=>{throw Error('clock unavailable')});
 m.start();m.confirmed();m.rendered();m.finish('unknown');assert.equal(m.snapshot().active,1);
 m.finish('leave');assert.equal(m.snapshot().completed,1);assert.equal(m.snapshot().confirmed.count,0);assert.equal(m.snapshot().domReady.count,0);
});
test('controller labels watch and read failures without changing fallback behavior',async()=>{
 const reasons=[];
 const a=create({watch:(_,fail)=>{fail();return ()=>{};},read:async()=>{},notify:()=>{},fallback:r=>reasons.push(r)});a.start();
 let signal;const b=create({watch:fn=>{signal=fn;return ()=>{};},read:async()=>{throw Error('offline')},notify:()=>{},fallback:r=>reasons.push(r)});b.start();
 signal({version:1,fromCache:false,hasPendingWrites:false});await tick();
 assert.deepEqual(reasons,['watch','read']);
});
test('privacy pending is not automatic fallback; no confirmed/DOM observation is synthesized',async()=>{
 let signal;const reasons=[],notifications=[];
 const c=create({watch:fn=>{signal=fn;return ()=>{};},read:async()=>({kind:'pending'}),notify:x=>notifications.push(x),fallback:r=>reasons.push(r),retryMs:10000});c.start();
 signal({version:1,fromCache:false,hasPendingWrites:false});await tick();c.stop();
 assert.deepEqual(reasons,[]);assert.deepEqual(notifications,[{cards:[],server:false,version:null}]);
});
