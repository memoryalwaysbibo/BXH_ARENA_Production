'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const core=fs.readFileSync(path.join(__dirname,'../modules/main-app/core.js'),'utf8');
function loadBuilder(){
 const start=core.indexOf('const HUNTER_ROUND_SCHEMA_VERSION ='),end=core.indexOf('function checkWinnerSide(',start);
 assert(start>=0&&end>start);
 const context=vm.createContext({POINT_TYPES:{spin:1,knockout:2,burst:2,extreme:3},window:{}});
 vm.runInContext(core.slice(start,end),context);return s=>JSON.parse(JSON.stringify(context.buildHunterTournamentMatchRecords(s)));
}
test('existing Hunter record builder sees only active match IDs and replacement victory methods',()=>{
 const build=loadBuilder(),old={id:'old-match',a:{playerId:'a'},b:{playerId:'b'},scoreA:4,scoreB:0,winnerId:'a',loserId:'b',completed:true,resultMethod:'score',log:[{side:'A',type:'burst',points:2},{side:'A',type:'burst',points:2}]};
 const room={id:'room',cloudCode:'BXH-TEST',meta:{eventAuthority:'official',playMode:'standard'},players:[{id:'a',name:'A'},{id:'b',name:'B'}],matches:[old]};
 const prior=build(room);assert.equal(prior.length,1);assert.equal(prior[0].analyzable,true);assert.equal(prior[0].roundCount,2);
 const waiting={...room,matches:[],startedAt:null,bracketDraw:{id:'reverted',cancelled:true,remade:true},archive:{matches:[old]}};
 assert.deepEqual(build(waiting),[]);
 const next={...waiting,startedAt:2,matches:[{...old,id:'new-match',winnerId:'b',loserId:'a',scoreA:0,scoreB:4,log:[{side:'B',type:'spin',points:1},{side:'B',type:'extreme',points:3}]}]};
 const records=build(next);assert.equal(records.length,1);assert.equal(records[0].matchId,'new-match');assert.equal(records[0].winnerLocalPlayerId,'b');assert.equal(records[0].analyzable,true);
 assert.deepEqual(records[0].rounds.map(x=>x.type),['spin','extreme']);
 assert.equal(waiting.archive.matches[0].winnerId,'a');
});
