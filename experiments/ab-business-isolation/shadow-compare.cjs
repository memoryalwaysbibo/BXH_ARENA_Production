'use strict';

// Diagnostic comparison only; callers supply already-confirmed synthetic
// readbacks and reference views. No writes, no primary-state mutation, no
// permission decision. Reports contain counts/categories, not player data.
const {createRosterRecovery}=require('./roster-recovery.cjs');
const {createScoringReadback}=require('./scoring-readback.cjs');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sorted=rows=>rows.slice().sort((a,b)=>a[0].localeCompare(b[0]));
const ids=rows=>rows.map(p=>p.id).sort();
const rankKeys=['championId','runnerUpId','thirdId','fourthId'];
function createShadow({room,roomId,reference}){
 const roster=createRosterRecovery({room,roomId});
 let scoring=null;
 const counters={compared:0,matched:0,divergent:0,unavailable:0,reasons:{}};
 function record(status,reasons=[]){
  counters.compared++;counters[status]++;
  for(const reason of reasons)counters.reasons[reason]=(counters.reasons[reason]||0)+1;
  return {status,reasons:reasons.slice()};
 }
 return {
  observe(input){
   try{
    if(input.room!==room||input.roomId!==roomId)return record('unavailable',['room-conflict']);
    const legacy=reference(JSON.parse(input.privateDoc.data));
    if(input.privateDoc.tournamentPhase==='waiting'){
     const r=roster.read(input);
     if(!r.ok)return record('unavailable',[r.reason]);
     const s=r.view.snapshot,reasons=[];
     if(!eq(ids(s.eligible),ids(legacy.eligible)))reasons.push('eligible-ids');
     if(!eq(sorted(s.rows.filter(p=>p.status==='confirmed').map(p=>[p.id,p.name,p.checkedIn])),sorted(legacy.players.map(p=>[p.id,p.name,p.checkedIn===true]))))reasons.push('confirmed-roster');
     return record(reasons.length?'divergent':'matched',reasons);
    }
    if(!scoring){
     const r=roster.start(input,input.epoch);
     if(!r.ok)return record('unavailable',[r.reason]);
     scoring=createScoringReadback({room,roomId,handoff:r.handoff,initialPrivateDoc:input.privateDoc});
    }
    const r=scoring.accept(input);
    if(!r.ok)return record('unavailable',[r.reason]);
    const projected=scoring.view(),reasons=[];
    const canonical=rows=>sorted(rows.map(m=>[m.id,m.bracket??null,m.round??0,m.indexInRound??0,m.station??null,m.a?.playerId??m.a??null,m.b?.playerId??m.b??null,m.scoreA??null,m.scoreB??null,m.winnerId??null,m.loserId??null,m.completed===true,m.isBye===true,m.status||'pending',m.resultMethod??null]));
    if(!eq(canonical(projected.matches),canonical(legacy.matches)))reasons.push('match-values');
    if(!eq(rankKeys.map(k=>projected.result[k]),rankKeys.map(k=>legacy[k]??null)))reasons.push('placements');
    if(projected.result.archiveStatus!==(legacy.archiveStatus||'ongoing')||projected.result.ladderPointsAwarded!==(legacy.ladderPointsAwarded===true)||projected.result.completedAt!==(legacy.completedAt??null)||projected.result.archivedAt!==(legacy.archivedAt??null))reasons.push('archive');
    return record(reasons.length?'divergent':'matched',reasons);
   }catch{return record('unavailable',['reference-or-source-error']);}
  },
  report:()=>structuredClone(counters)
 };
}
module.exports={createShadow};
