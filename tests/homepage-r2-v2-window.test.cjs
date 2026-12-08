'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {cohortWindowActive,canSubmitMeasurement,transportWindowActive}=require('../modules/main-app/homepage-r2.js');
const v1Start=Date.parse('2026-12-06T04:00:00Z'),v1End=Date.parse('2026-12-13T04:00:00Z'),v2Start=Date.parse('2026-12-14T04:00:00Z'),v2End=Date.parse('2026-12-21T04:00:00Z');
test('v1 is unchanged regardless of hypothetical v2 flag',()=>{
 for(const flag of [false,true]){
  assert.equal(cohortWindowActive(1,v1Start-1,flag),false);
  assert.equal(cohortWindowActive(1,v1Start,flag),true);
  assert.equal(cohortWindowActive(1,v1End-1,flag),true);
  assert.equal(cohortWindowActive(1,v1End,flag),false);
  assert.equal(cohortWindowActive(1,v2Start,flag),false);
 }
});
test('proposed v2 is disabled and independent even if later authorized',()=>{
 for(const t of [v1Start,v1End,v2Start-1,v2Start,v2End-1,v2End,NaN])assert.equal(cohortWindowActive(2,t),false);
 assert.equal(cohortWindowActive(2,v2Start-1,true),false);
 assert.equal(cohortWindowActive(2,v2Start,true),true);
 assert.equal(cohortWindowActive(2,v2End-1,true),true);
 assert.equal(cohortWindowActive(2,v2End,true),false);
 assert.equal(cohortWindowActive(2,NaN,true),false);
 assert.equal(transportWindowActive(v2Start),false);
});
test('cohort mismatch or expired deferred submission is rejected',()=>{
 const v1={schema:1,cohort:'r2-browser-v1'},v2={schema:2,cohort:'r2-browser-first-load-v2'};
 assert.equal(canSubmitMeasurement(v1,v1End-1),true);
 assert.equal(canSubmitMeasurement(v1,v1End),false);
 assert.equal(canSubmitMeasurement(v2,v1Start),false);
 assert.equal(canSubmitMeasurement(v2,v2Start),false);
 assert.equal(canSubmitMeasurement({...v1,cohort:v2.cohort},v1Start),false);
 assert.equal(canSubmitMeasurement(null,v1Start),false);
});
