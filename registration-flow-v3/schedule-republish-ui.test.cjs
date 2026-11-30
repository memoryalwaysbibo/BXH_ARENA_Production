'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=fs.readFileSync('modules/main-app/core.js','utf8');
const a=core.indexOf('let v3ScheduleBusy=false;'),b=core.indexOf('let v3SharedPublishBusy=false;',a);assert(a>0&&b>a);
const old={date:'2099-01-01',startTime:'13:00',checkin:'12:00',registrationOpenAt:Date.parse('2000-01-01'),registrationCloseAt:Date.parse('2000-01-02'),publishedAt:1};
const next={eventDate:'2099-01-01',startAt:'20:00',checkin:'19:00',registrationOpenAt:old.registrationOpenAt,registrationCloseAt:Date.parse('2099-01-02')};
function fixture({mismatch=false,locked=false}={}){
 const calls=[],toasts=[],state={id:'room',cloudCode:'BXH-TEST',registrationFlowVersion:3,meta:{...old},players:[{id:'p'}],startedAt:locked?1:0};let modal;
 const ctx={state,settingsFormDraft:{date:next.eventDate,startTime:next.startAt,checkin:next.checkin},registrationFormDraft:{registrationOpenAt:next.registrationOpenAt,registrationCloseAt:next.registrationCloseAt},currentAuthUid:()=> 'admin',isV3ManagementRoom:()=>true,ensureSettingsFormDraft(){},ensureRegistrationFormDraft(){},syncSettingsDraftFromDom(){},syncRegistrationDraftFromDom(){},render(){},openModal:m=>modal=m,showToast:(m,e)=>toasts.push({m,e}),v3PublishError:e=>e.message,publicTournamentsCache:[],publicTournamentsError:null,
 window:{engagementService:{registrationV3Operation:async request=>{calls.push({...request});return {ok:true,...request};}},cloudSync:{joinRoom:async(code,opts)=>{calls.push({code,serverOnly:opts.serverOnly});return {ok:true,data:{...state,meta:mismatch?old:{...old,date:next.eventDate,startTime:next.startAt,checkin:next.checkin,registrationOpenAt:next.registrationOpenAt,registrationCloseAt:next.registrationCloseAt,cancellationDeadline:next.registrationCloseAt+10800000}}};}}},applyRemoteState:r=>{ctx.state=r;}};
 vm.runInNewContext(core.slice(a,b),ctx);return {ctx,calls,toasts,modal:()=>modal,async confirm(){modal.onConfirm();await new Promise(r=>setImmediate(r));}};
}
test('published V3 republish sends edited schedule and confirms authoritative readback',async()=>{
 const f=fixture();f.ctx.openV3SchedulePreview();assert.match(f.modal().message,/20:00/);assert.equal(f.calls.length,0);await f.confirm();assert.deepEqual(f.calls,[{code:'BXH-TEST',action:'updateSchedule',...next},{code:'BXH-TEST',serverOnly:true}]);assert.equal(f.ctx.state.meta.registrationCloseAt,next.registrationCloseAt);assert.equal(f.ctx.state.players.length,1);assert.match(f.toasts.at(-1).m,/已更新發布/);
});
test('readback mismatch never reports success or discards current draft',async()=>{const f=fixture({mismatch:true});f.ctx.openV3SchedulePreview();await f.confirm();assert(f.toasts.every(x=>x.e));assert.equal(f.ctx.registrationFormDraft.registrationCloseAt,next.registrationCloseAt);assert.equal(f.ctx.state.meta.registrationCloseAt,old.registrationCloseAt);});
test('actual started room cannot reopen registration from UI',()=>{const f=fixture({locked:true});f.ctx.openV3SchedulePreview();assert.equal(f.modal(),undefined);assert.equal(f.calls.length,0);assert.match(f.toasts[0].m,/已開始/);});
