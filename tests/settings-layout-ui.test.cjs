'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {setup}=require('./helpers/settings-layout-fixture.cjs');
test('all six sections render with original draft/control hooks and exactly one save/publish route',()=>{
  const c=setup(),html=c.renderSettings();
  for(const name of ['basic','battle','time','registration','template','share']){
    assert.match(html,new RegExp('data-settings-section="'+name+'" open'));
    assert.match(html,new RegExp('data-settings-jump="'+name+'"'));
  }
  for(const id of ['f-name','f-date','f-venue-name','f-venue-address','f-google-maps-url','f-navigation-enabled','f-battle-mode','f-format','f-play-mode','f-stations','f-bronze','f-checkin','f-start','f-checkin-lead','reg-open-at','reg-close-at','reg-capacity','reg-fee','reg-waitlist-capacity','reg-event-desc','import-file-input']){
    assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
  }
  for(const action of ['save-meta','open-registration-publish-preview','event-template-toggle','open-share-modal','cloud-copy-code','ai-create-open','new-tournament-blank','toggle-event-cancelled','export-data','import-data','clear-data']){
    assert.equal((html.match(new RegExp('data-action="'+action+'"','g'))||[]).length,1,action);
  }
  assert(html.indexOf('data-settings-section="share"')<html.indexOf('class="settings-save-bar"'));
});
test('disclosure state stays room-local and does not remove draft controls',()=>{
  const c=setup({document:{querySelector:()=>({dataset:{settingsLayoutRoom:'room-1'},querySelectorAll:()=>[{dataset:{settingsSection:'basic'},open:false},{dataset:{settingsSection:'registration'},open:true}]})}});
  assert.match(c.renderSettings(),/data-settings-section="basic" >/);
  assert.match(c.renderSettings(),/id="f-name"[^>]+value="測試賽"/);
  assert.match(c.renderSettings(),/data-settings-section="registration" open/);
  c.state.id='room-2';
  assert.match(c.renderSettings(),/data-settings-section="basic" open/);
});
test('section navigation opens just the target and only scrolls focused UI',()=>{
  let handler,focused=false,scrolled=false;
  const section={dataset:{settingsSection:'battle'},open:false,style:{},querySelector:()=>({focus:()=>focused=true}),scrollIntoView:()=>scrolled=true};
  const other={dataset:{settingsSection:'basic'},open:false};
  const page={querySelectorAll:s=>s==='[data-settings-jump]'?[{dataset:{settingsJump:'battle'},addEventListener:(event,cb)=>{assert.equal(event,'click');handler=cb;}}]:[other,section]};
  const c=setup();c.bindSettingsLayoutNavigation({querySelector:s=>s==='.settings-compact-page'?page:{getBoundingClientRect:()=>({height:110})}});
  handler();assert(section.open);assert(!other.open);assert(focused&&scrolled);assert.equal(section.style.scrollMarginTop,'122px');
});
test('conditional V3, team, archived and PTN template visibility remain intact',()=>{
  const c=setup();c.state.registrationFlowVersion=3;c.isV3ManagementRoom=()=>true;
  assert.match(c.renderSettings(),/V3 先卡位後審核/);
  assert.match(c.renderSettings(),/data-value="children" disabled/);
  c.settingsFormDraft.battleMode='team';c.settingsFormDraft.teamSize=3;
  assert.match(c.renderSettings(),/id="f-team-size"/);assert.match(c.renderSettings(),/正取隊伍上限/);
  c.state.archiveStatus='completed';
  assert.match(c.renderSettings(),/data-action="save-meta" disabled/);
  assert.doesNotMatch(c.renderSettings(),/data-action="open-registration-publish-preview"/);
  c.canUseBxhStandardTemplate=()=>false;c.isPartnerOrganizerMode=()=>true;
  assert.doesNotMatch(c.renderSettings(),/data-settings-(?:section|jump)="template"/);
  assert.doesNotMatch(c.renderSettings(),/data-action="new-tournament-blank"/);
});
test('version cards preserve V1 default, V2 disabled and V3 highest-admin-only direct action',()=>{
  const c=setup();
  const admin=c.renderNewTournamentRegistrationVersion();
  assert.match(admin,/aria-pressed="true"><strong>V1/);
  assert.match(admin,/disabled aria-pressed="false"><strong>V2/);
  assert.match(admin,/data-action="v3-create-open"\s+aria-pressed="false"><strong>V3/);
  c.isSuperAdmin=()=>false;
  assert.match(c.renderNewTournamentRegistrationVersion(),/data-action="v3-create-open" disabled aria-pressed="false"><strong>V3/);
});

test('compact header groups registration, help and all existing action buttons',()=>{
  const c=setup(),html=c.renderSettings();
  const header=html.slice(html.indexOf('class="settings-toolbar"'),html.indexOf('class="settings-layout-nav"'));
  assert.match(header,/class="settings-toolbar-heading"/);
  assert.match(header,/data-action="set-registration-enabled"/);
  for(const action of ['switch-tab','ai-create-open','new-tournament-blank'])assert.match(header,new RegExp('data-action="'+action+'"'));
  assert.equal((html.match(/data-settings-jump="/g)||[]).length,6);
  assert.equal((html.match(/class="settings-nav-number"/g)||[]).length,6);
});
