'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {inspectGroup,inspectBucket}=require('./settlement-readback.cjs');
const {makeManifest}=require('../../referee-seats/functions/bucket-state.cjs');
function group(){
 const code='DEMO-G',roomId='demo-group',seasonId='S1';
 const ladderResults=[{playerId:'private-a',placement:1,pointsEarned:40},{playerId:'private-b',placement:2,pointsEarned:20}];
 const state={id:roomId,archiveStatus:'completed',settlementPhase:'completed',ladderPointsAwarded:true,ladderSeasonId:seasonId,ladderResults};
 const room={eventAuthority:'official',ladderMode:'ranked',archiveStatus:'completed',tournamentPhase:'done',ladderPointsAwarded:true,ladderSeasonId:seasonId,ladderResults, data:JSON.stringify(state)};
 const publicDocument={archiveStatus:'completed',tournamentPhase:'done',bracketView:JSON.stringify({archiveStatus:'completed',ladderPointsAwarded:true})};
 const plan={parentRoomId:roomId,settlement:{seasonId,effectiveCount:3,creditedCount:2}};
 const ledgers=ladderResults.map(x=>({documentId:code+'_'+x.playerId,data:{type:'event',eventCode:code,playerUid:x.playerId,seasonId,placement:x.placement,pointsEarned:x.pointsEarned,delta:x.pointsEarned,beforeSeasonPoints:10,afterSeasonPoints:10+x.pointsEarned,beforeCareerPoints:20,afterCareerPoints:20+x.pointsEarned,countsTowardCareer:true}}));
 return {code,roomId,room,publicDocument,plan,ledgers};
}
test('group readback checks receipt and complete ledger count, repeat only observes',()=>{
 const f=group(),before=structuredClone(f),a=inspectGroup(f);
 assert.deepEqual(a,{ok:true,kind:'group-ledger-readback',seasonId:'S1',creditedCount:2,effectiveCount:3});
 assert.deepEqual(inspectGroup(f),a);assert.deepEqual(f,before);assert(!JSON.stringify(a).includes('private'));
});
test('duplicate, missing, wrong season, wrong room, mismatched points cannot confirm ledger',()=>{
 for(const mutate of [f=>f.ledgers[1]=f.ledgers[0],f=>f.ledgers.pop(),f=>f.ledgers[0].data.seasonId='S0',f=>f.ledgers[0].data.eventCode='other',f=>f.ledgers[0].data.afterSeasonPoints++,f=>f.room.ladderResults[0].pointsEarned++,f=>f.plan.parentRoomId='other']){const f=group();mutate(f);assert.equal(inspectGroup(f).ok,false);}
});
test('trial season totals preserve career and pending mirror must not confirm',()=>{
 const f=group();for(const {data:d} of f.ledgers){d.countsTowardCareer=false;d.afterCareerPoints=d.beforeCareerPoints;}
 assert.equal(inspectGroup(f).ok,true);
 f.publicDocument.archiveStatus='ongoing';assert.equal(inspectGroup(f).ok,false);
});
function bucket(ranked){
 const code='BXH-DEMO01',state={id:'demo-bucket',cloudCode:code,meta:{stations:1,ladderMode:ranked?'ranked':'general'},archiveStatus:'completed',settlementPhase:'completed',archivedAt:1000,championId:'a',runnerUpId:'b',ladderPointsAwarded:ranked,matches:[{id:'final',completed:true,winnerId:'a',loserId:'b',scoreA:4,scoreB:2}]};
 const manifest=makeManifest(state,'epoch-1'),versions={'court-1':3};
 const room={scoreStorage:manifest,ladderMode:state.meta.ladderMode,data:JSON.stringify(state),archiveStatus:'completed',tournamentPhase:'done',ladderPointsAwarded:ranked};
 const publicDocument={archiveStatus:'completed',tournamentPhase:'done',bracketView:JSON.stringify(state),scoreBucketProjection:{epoch:manifest.epoch,versions}};
 if(ranked){room.bucketSettlement={version:1,status:'completed',epoch:manifest.epoch,versions,completedAt:1000};publicDocument.bucketSettlement=structuredClone(room.bucketSettlement);}
 return {code,expected:{roomId:state.id,epoch:manifest.epoch},room,publicDocument};
}
test('existing bucket archive verifier supports general and ranked acknowledgements',()=>{
 for(const ranked of [false,true]){const f=bucket(ranked),result=inspectBucket(f);assert.equal(result.ok,true);assert.equal(result.ladderPointsAwarded,ranked);assert(!Object.hasOwn(result,'matches'));}
});
test('missing ranked receipt or mismatched bucket versions remain unconfirmed',()=>{
 const f=bucket(true);delete f.publicDocument.bucketSettlement;assert.equal(inspectBucket(f).ok,false);
 const g=bucket(true);g.publicDocument.bucketSettlement.versions['court-1']=2;assert.equal(inspectBucket(g).ok,false);
});
