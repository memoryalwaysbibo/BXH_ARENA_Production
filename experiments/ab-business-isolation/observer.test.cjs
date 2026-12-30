'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createObserver}=require('./observer.cjs');
test('aggregated callbacks are room-scoped, stale connections are ignored and lanes stay independent',()=>{
 const events=[],o=createObserver((lane,e)=>{events.push([lane,e.room,e.id]);return true});
 const A=o.attach('DEMO-A');
 assert.deepEqual(A([{room:'DEMO-A',confirmed:true,lane:'A',id:1},{room:'DEMO-B',confirmed:true,lane:'B',id:2},{room:'DEMO-A',confirmed:false,lane:'A',id:3}]),{delivered:1,discarded:2});
 const B=o.attach('DEMO-B');
 assert.deepEqual(A([{room:'DEMO-A',confirmed:true,lane:'A',id:4}]),{delivered:0,discarded:1});
 assert.deepEqual(B([{room:'DEMO-B',confirmed:true,lane:'B',id:5}]),{delivered:1,discarded:0});
 o.detach();assert.deepEqual(B([{room:'DEMO-B',confirmed:true,lane:'B',id:6}]),{delivered:0,discarded:1});
 assert.deepEqual(events,[['A','DEMO-A',1],['B','DEMO-B',5]]);
});
test('consumer reattachment in the middle of a batch drops remaining old events',()=>{
 let o;const seen=[];o=createObserver((lane,e)=>{seen.push(e.id);o.attach('NEXT');return true});
 const receive=o.attach('DEMO');assert.deepEqual(receive([1,2].map(id=>({room:'DEMO',confirmed:true,lane:'A',id}))),{delivered:1,discarded:1});assert.deepEqual(seen,[1]);
});
test('a viewer failure does not discard unrelated confirmed events from the same batch',()=>{
 const seen=[],o=createObserver((lane,e)=>{if(e.id===1)throw Error('view failed');seen.push(e.id);return true;});
 const receive=o.attach('DEMO');assert.deepEqual(receive([1,2].map(id=>({room:'DEMO',confirmed:true,lane:'A',id}))),{delivered:1,discarded:1});assert.deepEqual(seen,[2]);
});
