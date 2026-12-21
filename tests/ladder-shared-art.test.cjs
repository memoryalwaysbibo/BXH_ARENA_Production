const test=require('node:test');
const assert=require('node:assert/strict');
const row=require('./helpers/ladder-title-row.cjs');
test('season and career resolve winter26 artwork from the shared catalog',()=>{
 for(const key of ['seasonPoints','careerPoints']){
  assert.match(row('聖夜典藏者','legendary',key),/<img src="assets\/title-limited-winter26.webp" alt="聖夜典藏者"/);
 }
 assert.match(row('準時回家'),/title-common-home-on-time-v2.webp/);
 assert.equal(row('審判者'),row('裁決者'));
});
test('unmapped titles stay escaped and empty badges stay hidden',()=>{
 assert.match(row('<新稱號>'),/>&lt;新稱號><\/span>/);
 assert.doesNotMatch(row('constructor'),/<img/);
 assert.doesNotMatch(row(null),/title-chip/);
});
