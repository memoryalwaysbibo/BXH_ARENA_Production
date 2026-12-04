'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const core=fs.readFileSync(require('node:path').join(__dirname,'../modules/main-app/core.js'),'utf8');
const cloud=fs.readFileSync(require('node:path').join(__dirname,'../modules/cloud/cloud-runtime.js'),'utf8');
function setup({room={},enabled=true,response,readback,superAdmin=true,officialCreator=superAdmin}={}){
 const state={registrationFlowVersion:3,cloudCode:'BXH-ABC123',meta:{registrationVisibility:'public'},...room};
 const c={state,lobbyListingSaving:false,publicTournamentsCache:[{}],publicTournamentsLastSignature:'before',window:{BXH_LOBBY_LISTING_V1:enabled,engagementService:{registrationV3Operation:async p=>{c.requests.push(p);return response??{ok:true,code:p.code,lobbyListed:p.lobbyListed};}},cloudSync:{joinRoom:async(code,opt)=>{c.reads.push([code,opt]);return readback??{ok:true,data:{lobbyListed:false}};}},BXHLobbyFastCache:{clear:()=>{c.cleared++;}}},requests:[],reads:[],cleared:0,toasts:[],isV3ManagementRoom:()=>true,isSuperAdmin:()=>superAdmin,canCreateOfficialTournament:()=>officialCreator,currentAuthUid:()=>c.actor,actor:'host',render:()=>{},showToast:(...x)=>c.toasts.push(x)};
 vm.createContext(c);
 vm.runInContext(core.slice(core.indexOf('function lobbyListingV3Enabled()'),core.indexOf('async function publishV3SharedDraft()')),c);
 return c;
}
test('new V3 defaults ON; draft OFF does not call backend until create',async()=>{
 const c=setup({room:{cloudCode:null}});
 assert.equal(await c.setV3LobbyListing(false),true);
 assert.equal(c.state.lobbyListed,false);
 assert.equal(c.requests.length,0);
 assert.match(core,/lobbyListingV3Enabled\(\)&&draft\.lobbyListed===false\?\{lobbyListed:false\}/);
});
test('saved V3 OFF requires exact ack and server readback, preserves room privacy',async()=>{
 const c=setup();
 assert.equal(await c.setV3LobbyListing(false),true);
 assert.equal(c.state.lobbyListed,false);
 assert.equal(c.state.meta.registrationVisibility,'public');
 assert.equal(c.requests[0].action,'setLobbyListed');
 assert.equal(c.reads[0][1].serverOnly,true);
 assert.equal(c.cleared,1);
 assert.match(cloud,/parsed\.lobbyListed=d\.lobbyListed!==false/);
});
test('uncertain write, stale readback, archived room or disabled feature never reports success',async()=>{
 for(const opt of [{response:{ok:false}},{readback:{ok:true,data:{lobbyListed:true}}},{room:{archiveStatus:'completed'}},{enabled:false}]){
  const c=setup(opt);
  assert.equal(await c.setV3LobbyListing(false),false);
  assert.notEqual(c.state.lobbyListed,false);
  assert.equal(c.cleared,0);
 }
});
test('official V1 trusted draft supports independent switch only in existing create scope',()=>{
 const c=setup({room:{cloudCode:null,registrationFlowVersion:1,meta:{eventAuthority:'official',registrationVisibility:'public'}}});
 c.isV3ManagementRoom=()=>false;c.canCreateOfficialTournament=()=>true;c.isPartnerOrganizerMode=()=>false;
 assert.equal(c.setOfficialDraftLobbyListing(false),true);
 assert.equal(c.state.lobbyListed,false);
 assert.equal(c.state.meta.registrationVisibility,'public');
 assert.equal(c.requests.length,0);
 c.state.cloudCode='BXH-ABC123';
 assert.equal(c.setOfficialDraftLobbyListing(true),false);
 c.state.cloudCode=null;c.state.meta.battleMode='team';
 assert.equal(c.setOfficialDraftLobbyListing(true),false);
 c.state.meta.battleMode='individual';c.isPartnerOrganizerMode=()=>true;
 assert.equal(c.setOfficialDraftLobbyListing(true),false);
});
test('existing official room switch requires exact ack and server readback before displaying success',async()=>{
 const c=setup({room:{id:'fixture-room',registrationFlowVersion:1,meta:{eventAuthority:'official',registrationVisibility:'public'}},readback:{ok:true,data:{id:'fixture-room',lobbyListed:false}}});
 c.isV3ManagementRoom=()=>false;c.isPartnerOrganizerMode=()=>false;c.isAdminTierOrAbove=()=>true;c.crypto={randomUUID:()=>'fixture-operation-id'};
 c.window.engagementService.setOfficialLobbyListing=async p=>({ok:true,...p});
 assert.equal(await c.setOfficialExistingLobbyListing(false),true);
 assert.equal(c.state.lobbyListed,false);assert.equal(c.state.meta.registrationVisibility,'public');assert.equal(c.cleared,1);
 c.window.engagementService.setOfficialLobbyListing=async p=>({ok:true,...p,roomId:'other'});
 assert.equal(await c.setOfficialExistingLobbyListing(true),false);
 assert.equal(c.state.lobbyListed,false);
});

test('V3 lobby draft toggle follows existing official creator permission',async()=>{const allowed=setup({room:{cloudCode:null},superAdmin:false,officialCreator:true});assert.equal(await allowed.setV3LobbyListing(false),true);const denied=setup({room:{cloudCode:null},superAdmin:false,officialCreator:false});assert.equal(await denied.setV3LobbyListing(false),false);assert.notEqual(denied.state.lobbyListed,false);});
