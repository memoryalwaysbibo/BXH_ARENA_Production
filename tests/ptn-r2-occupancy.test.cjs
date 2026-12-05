'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const local=fs.existsSync(path.join(__dirname,'domain-utils.js'));
const source=fs.readFileSync(path.join(__dirname,local?'domain-utils.js':'../modules/main-app/domain-utils.js'),'utf8');
const {toLobbyItem}=require(path.join(__dirname,local?'homepage-r2.js':'../modules/main-app/homepage-r2.js'));
const sandbox={window:{}};vm.runInNewContext(source,sandbox);
const count=sandbox.window.BXHDomainUtils.communityRegistrationParticipantCount;
const card={id:'PTN-TEST01',name:'PTN',visibility:'public',eventAuthority:'ticket',ticketRoomVersion:1,registrationQueueVersion:2,capacity:32,confirmedCount:30,ptnOnsiteGuestVersion:1,ptnOnsiteCount:2,ptnOccupiedCount:32};
test('R2 first-page PTN count includes onsite entrants even before detail is expanded',()=>{
 const raw=toLobbyItem(card);
 assert.equal(raw.confirmedCount,30);assert.equal(count(raw),32);
 assert.equal(count(toLobbyItem({...card,ptnOnsiteCount:1,ptnOccupiedCount:31})),31);
});
test('unmarked rooms and inconsistent count data retain prior count logic',()=>{
 for(const patch of [{ptnOnsiteGuestVersion:undefined},{id:'BXH-FIXTURE'},{eventAuthority:'official'},{ptnOccupiedCount:33},{ptnOnsiteCount:1},{registrationQueueVersion:3},{capacity:31}])
  assert.equal(count(toLobbyItem({...card,...patch})),30);
});
test('R1 existing public roster and community counts remain unchanged',()=>{
 assert.equal(count({code:'PTN-TEST01',eventAuthority:'ticket',confirmedCount:2,parsedData:{players:[{id:'p1'},{id:'p2'},{id:'g1'}]}}),3);
 assert.equal(count({eventAuthority:'community',communityQuickRegistration:true,confirmedCount:2,communityParticipantCount:5}),5);
});
