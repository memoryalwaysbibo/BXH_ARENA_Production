'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('modules/main-app/core.js','utf8');
function fn(name){const start=src.indexOf('function '+name+'(');assert(start>=0);return src.slice(start,src.indexOf('\n}',start)+2);}
function setup(overrides={}){
  const context={
    state:{id:'room-1',archiveStatus:'active',cloudCode:'BXH-EXAMPLE',matches:[],meta:{registrationEnabled:true},bracketSize:0},
    settingsFormDraft:{name:'測試賽',date:'2026-12-04',venueName:'場地',venueAddress:'地址',googleMapsUrl:'',navigationEnabled:true,ladderMode:'general',battleMode:'individual',formatType:'single',playMode:'standard',stations:4,bronzeMatch:true,checkin:'11:00',startTime:'13:00',checkinRequired:true,checkinLeadMinutes:30},
    registrationFormDraft:{registrationEnabled:true,participantNameMode:'realName',targetGroup:'open',registrationOpenAt:'2026-12-04T19:00',registrationCloseAt:'2026-12-05T19:00',registrationCapacity:32,waitlistCapacity:8,registrationFee:200,eventDescription:'活動說明',registrationVisibility:'public'},
    esc:s=>String(s??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'),
    isPartnerOrganizerMode:()=>false, onsiteRegistrationSettingsLocked:()=>false,
    ensureSettingsFormDraft(){},ensureRegistrationFormDraft(){}, managedRegistrationSettingsNotice:()=>'',aiCreateBetaActorAllowed:()=>true,aiCreateLastApplied:null,
    renderAiCreateAssistant:()=>'',renderAiCreateSuggestionPanel:()=>'',renderAiCreateReviewPanel:()=>'',isTester:()=>false,isSuperAdmin:()=>true,canCreateOfficialTournament:()=>true,
    settingsFormDraftDirty:false,registrationFormDraftDirty:false,settingsCloudFeedback:()=>null,settingsCloudFeedbackHtml:()=>'',
    canUseBxhStandardTemplate:()=>true,bxhEventTemplateContext:()=>({template:{version:1,versionLabel:'v1',rules:'規則',notices:'注意',legalPositioning:'定位'}}),roomStandardTemplateConfig:()=>({}),roomStandardTemplateSelected:()=>true,isAdminTierOrAbove:()=>true,isStaffTier:()=>false,
    registrationGameIdDisabled:()=>false,registrationParticipantNameMode:x=>x,getEffectiveRegistrationStatus:()=> 'open',REGISTRATION_STATUS_LABELS:{open:'開放'},isV3ManagementRoom:()=>false,epochToDatetimeLocal:x=>x||'',aiCreateRegistrationClockHint:()=>null,renderInlineRegistrationShare:()=>'<div id="registration-inline-qr"></div>',canCreateOfficialTournament:()=>true,lobbyListingV3Enabled:()=>false,lobbyListingOfficialDraftEnabled:()=>false,lobbyListingOfficialExistingEnabled:()=>false,canEditLobbyListingV3:()=>false,lobbyListingSaving:false,window:{},...overrides
  };
  vm.createContext(context);
  vm.runInContext(['captureSettingsLayoutOpen','settingsCategoryNav','settingsShareTools','settingsLayoutSectionStart','bindSettingsLayoutNavigation','renderBxhEventTemplateSettingsSection','renderSettings','renderRegistrationSettingsPanel','renderHalfHourDatetimeDraft','renderTournamentPublishAction','renderNewTournamentRegistrationVersion'].map(fn).join('\n'),context);
  return context;
}
module.exports={setup,fn};
