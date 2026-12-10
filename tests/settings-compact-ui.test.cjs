'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),test=require('node:test');
const src=fs.readFileSync('modules/main-app/core.js','utf8');
function fn(name){const start=src.indexOf('function '+name+'(');assert(start>=0);return src.slice(start,src.indexOf('\n}',start)+2);}
test('settings page order and single integrated publication route',()=>{
  const render=fn('renderSettings');
  assert(render.indexOf('活動資訊')<render.indexOf('對戰架構'));
  assert(render.indexOf('id="f-date"')<render.indexOf('id="f-start"'));
  assert(render.indexOf('id="f-checkin"')<render.indexOf('裁判台／戰鬥台數量'));
  assert.match(render,/data-action="switch-tab" data-tab="management" hidden inert>返回賽事管理/);
  assert.equal((render.match(/renderTournamentPublishAction\(settingsReadOnly\)/g)||[]).length,1);
  assert.match(fn('renderRegistrationSettingsPanel'),/\$\{showModeSelector\?`<div class="registration-publish-actions">/);
  assert.match(render,/settings-compact-help settings-readonly-banner/);
  assert.match(render,/data-action="export-data"/);
  assert.match(render,/data-action="import-data"/);
  assert.match(render,/data-action="clear-data"/);
});
test('combined registration date-time retains exact existing and optional blank values',()=>{
  const context={epochToDatetimeLocal:e=>e||'',aiCreateRegistrationClockHint:()=>null,esc:s=>String(s??'')};
  vm.createContext(context);vm.runInContext(fn('renderHalfHourDatetimeDraft'),context);
  const filled=context.renderHalfHourDatetimeDraft('reg-open-at','registrationOpenAt','2026-12-04T19:27');
  const blank=context.renderHalfHourDatetimeDraft('reg-close-at','registrationCloseAt',null);
  assert.match(filled,/type="datetime-local"/);assert.match(filled,/value="2026-12-04T19:27"/);
  assert.match(blank,/value=""/);assert.match(blank,/data-target="reg-close-at"\s*>現在/);
});
test('management mode switch and publication preview use expected destination and station count',()=>{
  const a=src.indexOf('if(action==="switch-to-admin-mode")'),b=src.indexOf('if(action==="select-role-guest")',a);
  assert.match(src.slice(a,b),/activeTab = "management"/);
  assert.match(src,/\["裁判台／戰鬥台數量（請確認）", sm\.stations\+" 台"\]/);
});
test('current time shortcut only updates permitted form inputs and skips locked/archived fields',()=>{
  const a=src.indexOf('  if(action==="settings-use-current-time")'),b=src.indexOf('  if(action==="open-registration-publish-preview")',a);
  let input={type:'datetime-local',value:'',disabled:false,closest:()=>null,dispatchEvent:e=>events.push(e.type)};
  let events=[];const state={archiveStatus:'ongoing'};
  const c={document:{getElementById:()=>input},state,epochToDatetimeLocal:()=> '2026-12-04T01:17',Date,Event};vm.createContext(c);
  vm.runInContext('function run(action,target){'+src.slice(a,b)+'}',c);
  const click=id=>c.run('settings-use-current-time',{getAttribute:()=>id});
  click('reg-open-at');assert.equal(input.value,'2026-12-04T01:17');assert.deepEqual(events,['input','change']);
  input.type='time';click('f-start');assert.equal(input.value,'01:17');
  input.disabled=true;input.value='';click('f-start');assert.equal(input.value,'');
  input.disabled=false;state.archiveStatus='completed';click('reg-open-at');assert.equal(input.value,'');
});
