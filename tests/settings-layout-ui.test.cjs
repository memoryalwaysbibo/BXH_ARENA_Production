'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const vm=require('node:vm');
const {setup,fn}=require('./helpers/settings-layout-fixture.cjs');
test('all three primary sections render with original draft/control hooks and exactly one save/publish route',()=>{
  const c=setup(),html=c.renderSettings();
  for(const name of ['basic','battle','registration']){
    assert.match(html,new RegExp('data-settings-section="'+name+'" open'));
    assert.match(html,new RegExp('data-settings-jump="'+name+'"'));
  }
  for(const id of ['f-name','f-date','f-venue-name','f-venue-address','f-google-maps-url','f-navigation-enabled','f-battle-mode','f-format','f-play-mode','f-stations','f-bronze','f-checkin','f-start','f-checkin-lead','reg-open-at','reg-close-at','reg-capacity','reg-fee','reg-waitlist-capacity','reg-event-desc','import-file-input']){
    assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
  }
  for(const action of ['save-meta','open-registration-publish-preview','event-template-toggle','open-share-modal','cloud-copy-code','ai-create-open','set-registration-enabled','toggle-event-cancelled','export-data','import-data','clear-data']){
    assert.equal((html.match(new RegExp('data-action="'+action+'"','g'))||[]).length,1,action);
  }
  assert(html.indexOf('class="settings-compact-help settings-share-tools"')<html.indexOf('class="settings-save-bar"'));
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
test('version cards preserve V1 default, V2 disabled and V3 authorized official creator direct action',()=>{
  const c=setup();
  const admin=c.renderNewTournamentRegistrationVersion();
  assert.match(admin,/aria-pressed="true"><strong>V1/);
  assert.match(admin,/disabled aria-pressed="false"><strong>V2/);
  assert.match(admin,/data-action="v3-create-open"\s+aria-pressed="false"><strong>V3/);
  c.isSuperAdmin=()=>false;
  assert.doesNotMatch(c.renderNewTournamentRegistrationVersion(),/data-action="v3-create-open" disabled/);
  c.canCreateOfficialTournament=()=>false;
  assert.match(c.renderNewTournamentRegistrationVersion(),/data-action="v3-create-open" disabled aria-pressed="false"><strong>V3/);
});

test('compact header excludes creation and routine configuration; routine controls remain inside section 03',()=>{
  const c=setup(),html=c.renderSettings();
  const header=html.slice(html.indexOf('class="settings-toolbar"'),html.indexOf('class="settings-layout-nav"'));
  assert.match(header,/class="settings-toolbar-heading"/);
  assert.match(header,/data-tab="management" hidden inert/);
  assert.match(header,/data-action="ai-create-open">AI協助/);
  assert.doesNotMatch(header,/設定說明|報名方式|data-action="set-registration-enabled"/);
  for(const action of ['switch-tab','ai-create-open'])assert.match(header,new RegExp('data-action="'+action+'"'));
  assert.doesNotMatch(html,/data-action="(?:new-tournament-blank|commerce-open-ticket-create)"/);
  const registration=html.slice(html.indexOf('data-settings-section="registration"'),html.indexOf('class="settings-compact-help settings-share-tools"'));
  assert.match(registration,/<details class="settings-compact-help settings-standard-options" hidden inert>/);
  assert.match(registration,/設定說明：/);
  assert.match(registration,/data-action="set-registration-enabled" data-value="true"/);
  c.state.bracketSize=4;
  assert.match(c.renderSettings(),/data-action="set-registration-enabled" data-value="true" disabled/);
  assert.equal((html.match(/data-settings-jump="/g)||[]).length,3);
  assert.equal((html.match(/class="settings-nav-number"/g)||[]).length,3);
});

test('tournament management retains official, PTN and tester creation entry without expanding role permissions',()=>{
  const c=setup({hasAdminAccess:()=>true,adminTournamentListLoaded:true,adminTournamentListBusy:false,adminTournamentListError:null,adminTournamentListItems:[],adminTournamentListSearch:'',adminTournamentListFilter:'all',scheduleAdminTournamentListRefresh:()=>{},firebaseUser:null,document:{querySelectorAll:()=>[]},currentSettingsSavedNotice:()=>null,readManagedRoomRecord:()=>null,adminTournamentListControlsHtml:()=>'',managementSortHtml:()=>'',adminTournamentListRoomType:'official',adminTournamentListPaginationHtml:()=>'',userProfile:{role:'super_admin',active:true}});
  vm.runInContext(fn('renderTournamentManagementTab')+fn('renderManagementListPage'),c);
  c.managementCreateMenu=false;
  assert.match(c.renderTournamentManagementTab(),/data-action="management-create-menu">＋ 新增賽事/);
  c.managementCreateMenu=true;
  const admin=c.renderTournamentManagementTab();
  assert.match(admin,/data-action="cloud-admin-new-tournament">建立新賽事/);
  assert.match(admin,/data-action="management-drafts">草稿/);
  c.canCreateOfficialTournament=()=>false;c.isTester=()=>true;
  const tester=c.renderTournamentManagementTab();
  assert.match(tester,/data-action="new-tournament-blank">建立新賽事/);
  assert.doesNotMatch(tester,/data-action="cloud-admin-new-tournament"/);
  c.isTester=()=>false;c.isPartnerOrganizerMode=()=>true;c.window.BXHCommerce={ticketPilot:()=>true};
  assert.match(c.renderTournamentManagementTab(),/data-action="commerce-open-ticket-create">建立新賽事/);
  c.window.BXHCommerce.ticketPilot=()=>false;
  assert.doesNotMatch(c.renderTournamentManagementTab(),/data-action="(?:cloud-admin-new-tournament|new-tournament-blank|commerce-open-ticket-create)"/);
});

test('share is omitted from primary navigation but its original controls remain in a default-closed disclosure',()=>{
  const c=setup(),html=c.renderSettings();
  assert.doesNotMatch(html,/data-settings-jump="share"|data-settings-section="share"/);
  const disclosure=html.slice(html.indexOf('<details class="settings-compact-help settings-share-tools">'),html.indexOf('<details class="settings-compact-help settings-danger settings-maintenance-tools">'));
  assert.match(disclosure,/^<details class="settings-compact-help settings-share-tools">/);
  assert.match(disclosure,/data-action="open-share-modal"/);
  assert.match(disclosure,/data-action="cloud-copy-code"/);
  c.state.cloudCode='';
  assert.match(c.renderSettings(),/成功後即可產生分享網址與 QR/);
});

test('template is a collapsed single-line summary inside registration with live version, original toggle and edit controls',()=>{
  const c=setup();
  c.bxhEventTemplateContext=()=>({template:{version:3,versionLabel:'v1.3',rules:'規則',notices:'注意',legalPositioning:'定位'},canEdit:true});
  let html=c.renderSettings();
  assert.doesNotMatch(html,/data-settings-jump="template"/);
  assert(html.indexOf('data-settings-section="registration"')<html.indexOf('class="settings-template-summary-label"'));
  assert.match(html,/data-settings-section="template" >[\s\S]*?✅ V1.3/);
  assert.match(html,/data-action="event-template-toggle" checked/);
  assert.match(html,/data-action="event-template-edit"/);
  c.roomStandardTemplateConfig=()=>({snapshot:{version:2,versionLabel:'v1.2'}});
  html=c.renderSettings();
  assert.match(html,/✅ V1.2/);
  assert.match(html,/本場仍保留 v1.2 快照/);
  c.roomStandardTemplateSelected=()=>false;
  assert.match(c.renderSettings(),/○ V1.2（未套用）/);
  c.isAdminTierOrAbove=()=>false;c.isStaffTier=()=>true;
  assert.doesNotMatch(c.renderSettings(),/data-action="event-template-edit"/);
  c.isAdminTierOrAbove=()=>true;c.bxhEventTemplateContext=()=>({template:{version:3,versionLabel:'v1.3',rules:'規則',notices:'注意',legalPositioning:'定位'},canEdit:true,editing:true});
  html=c.renderSettings();
  assert.match(html,/data-settings-section="template" open>/);
  assert.match(html,/data-action="event-template-save"/);
});

test('rarely used tools are fully hidden and inert with all original actions in markup',()=>{
  const html=setup().renderSettings();
  const tools=html.slice(html.indexOf('<details class="settings-compact-help settings-extra-tools" hidden inert>'),html.indexOf('class="settings-save-bar"'));
  assert.match(tools,/^<details class="settings-compact-help settings-extra-tools" hidden inert>\s*<summary>其他工具<\/summary>/);
  for(const action of ['open-share-modal','cloud-copy-code','export-data','import-data','clear-data'])assert.match(tools,new RegExp('data-action="'+action+'"'));
  assert.match(tools,/<details class="settings-compact-help settings-danger settings-maintenance-tools">/);
  assert.match(tools,/id="import-file-input"/);
});

test('merged schedule, native inputs, paired registration fields and template retain exact values and handlers',()=>{
 const c=setup(),html=c.renderSettings();
 const basic=html.slice(html.indexOf('data-settings-section="basic"'),html.indexOf('data-settings-section="battle"'));
 for(const id of ['f-date','f-start','f-checkin','f-checkin-lead'])assert.match(basic,new RegExp('id="'+id+'"'));
 assert(basic.indexOf('id="f-start"')<basic.indexOf('id="f-checkin"'));
 assert.doesNotMatch(html,/data-settings-(?:section|jump)="time"/);
 assert.equal((html.match(/class="review-native-picker"/g)||[]).length,5);
 for(const id of ['f-start','f-checkin','reg-open-at','reg-close-at'])assert.match(html,new RegExp('data-target="'+id+'" hidden inert'));
 assert.match(basic,/<option value="30" selected>/);assert.match(basic,/<option value="60" >/);
 const order=['id="reg-capacity"','id="reg-waitlist-capacity"','id="reg-fee"','class="settings-template-summary-label"','id="reg-event-desc"','data-value="public"','data-value="private"','data-action="toggle-event-cancelled"'];
 for(let i=1;i<order.length;i++)assert(html.indexOf(order[i-1])<html.indexOf(order[i]),order[i]);
 c.settingsFormDraft.checkinRequired=false;assert.doesNotMatch(c.renderSettings(),/id="f-checkin-lead"/);
 c.onsiteRegistrationSettingsLocked=()=>true;assert.match(c.renderSettings(),/id="reg-waitlist-capacity" disabled/);
});

test('lobby listing is a single ON/OFF control in activity settings, off selected when saved false',()=>{
 const c=setup({lobbyListingOfficialExistingEnabled:()=>true});
 c.state.lobbyListed=false;const html=c.renderSettings();
 assert.equal((html.match(/data-action="set-v3-lobby-listed"/g)||[]).length,2);
 assert.match(html,/大廳顯示/);assert.match(html,/btn-primary" data-action="set-v3-lobby-listed" data-value="false"/);
 assert.equal((setup().renderSettings().match(/data-action="set-v3-lobby-listed"/g)||[]).length,0);
});
