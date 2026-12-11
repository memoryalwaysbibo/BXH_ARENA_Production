'use strict';

// Offline, read-only comparison of already-confirmed synthetic snapshots.
// No score computation, authorization, Firestore access or settlement action.
const id=x=>typeof x==='string'&&x.length>0;
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=reason=>({ok:false,reason});
const resultKeys=['championId','runnerUpId','thirdId','fourthId'];
const topology=m=>[m.id,m.bracket??null,m.round??0,m.indexInRound??0];
function matches(state,entrants){
 if(!Array.isArray(state.matches)||!state.matches.length)throw Error('invalid-matches');
 const seen=new Set();
 return state.matches.map(m=>{
  if(!id(m?.id)||seen.has(m.id))throw Error('invalid-match-id');
  seen.add(m.id);
  const row={id:m.id,bracket:m.bracket??null,round:m.round??0,indexInRound:m.indexInRound??0,station:m.station??null,
   a:m.a?.playerId??null,b:m.b?.playerId??null,scoreA:m.scoreA??null,scoreB:m.scoreB??null,
   winnerId:m.winnerId??null,loserId:m.loserId??null,completed:m.completed===true,isBye:m.isBye===true,
   status:m.status||'pending',resultMethod:m.resultMethod??null};
  if([row.a,row.b,row.winnerId,row.loserId].some(x=>x!==null&&!entrants.has(x)))throw Error('unknown-entrant');
  if([row.scoreA,row.scoreB].some(x=>x!==null&&!integer(x)))throw Error('invalid-score');
  if(row.winnerId!==null&&![row.a,row.b].includes(row.winnerId))throw Error('invalid-winner');
  if(row.loserId!==null&&(![row.a,row.b].includes(row.loserId)||row.loserId===row.winnerId))throw Error('invalid-loser');
  return row;
 }).sort((a,b)=>a.id.localeCompare(b.id));
}
function createScoringReadback({room,roomId,handoff,initialPrivateDoc}){
 // The initial snapshot must come from the separate confirmed-start adapter.
 handoff=structuredClone(handoff);
 const seed=JSON.parse(initialPrivateDoc.data);
 const entrants=new Set(handoff.entrants.map(p=>p.id));
 const initial=matches(seed,entrants);
 if(room!==handoff.room||seed.id!==roomId||seed.bracketDraw?.id!==handoff.drawVersion||
 !same(initial.map(m=>m.id),handoff.matches.map(m=>m.id).sort((a,b)=>a.localeCompare(b))))throw Error('invalid-handoff');
 const structure=initial.map(topology);
 const markers=d=>[d.registrationFlowVersion??null,d.registrationQueueVersion??null];
 const initialMarkers=markers(initialPrivateDoc);
 let last=null,sequence=-1;
 return {
  accept(input){
   try{
    if(input.room!==room||input.epoch!==handoff.epoch||!integer(input.sequence)||input.sequence<=sequence)return fail('stale-source');
    if(!same(markers(input.privateDoc),initialMarkers)||!same(markers(input.publicDoc),initialMarkers))return fail('version-conflict');
    const a=JSON.parse(input.privateDoc.data),b=JSON.parse(input.publicDoc.bracketView);
    if(a.id!==roomId||(b.id!=null&&b.id!==roomId)||a.bracketDraw?.id!==handoff.drawVersion||
       (b.bracketDraw?.id!=null&&b.bracketDraw.id!==handoff.drawVersion)||!seed.startedAt||a.startedAt!==seed.startedAt||b.startedAt!==seed.startedAt||
       a.drawnAt!==seed.drawnAt||b.drawnAt!==seed.drawnAt||a.bracketSize!==seed.bracketSize||b.bracketSize!==seed.bracketSize)return fail('handoff-conflict');
    if(input.privateDoc.scoreStorage||input.publicDoc.scoreStorage||[a,b].some(s=>s.meta?.battleMode==='team'||(s.meta?.formatType||'single')!=='single'||s.meta?.playMode==='enchantment'||s.meta?.bronzeMatch===true))return fail('unsupported-format');
    const rows=matches(a,entrants),mirror=matches(b,entrants);
    if(!same(rows.map(topology),structure)||!same(rows,mirror))return fail('match-mirror-conflict');
    const publication=s=>({archiveStatus:s.archiveStatus||'ongoing',completedAt:s.completedAt??null,archivedAt:s.archivedAt??null,ladderPointsAwarded:s.ladderPointsAwarded===true,...Object.fromEntries(resultKeys.map(k=>[k,s[k]??null]))});
    const result=publication(a);
    if(!same(result,publication(b))||resultKeys.some(k=>result[k]!==null&&!entrants.has(result[k])))return fail('result-mirror-conflict');
    const settlementPhase=a.settlementPhase??'idle';
    if(!['idle','processing','ladder','archive','sync-pending','failed','completed'].includes(settlementPhase))return fail('unknown-settlement-phase');
    if((settlementPhase==='completed')!==(result.archiveStatus==='completed')||(last?.result.archiveStatus==='completed'&&result.archiveStatus!=='completed'))return fail('archive-phase-conflict');
    // A progression readback may change multiple matches together. Publish
    // only after checking the complete paired snapshot, never individual rows.
    const next={matches:rows,result,settlementPhase};
    // A different completed readback needs the separate correction / rebase
    // contract; this observer does not silently replace an archived result.
    if(last?.result.archiveStatus==='completed'&&!same(last,next))return fail('archived-readback-changed');
    const previous=new Map((last?.matches||[]).map(m=>[m.id,m]));
    const changed=rows.filter(m=>!same(m,previous.get(m.id)));
    const resultChanged=!last||!same(result,last.result)||settlementPhase!==last.settlementPhase;
    last=next;sequence=input.sequence;
    return {ok:true,sequence,changes:structuredClone(changed),...(resultChanged?{result:structuredClone(result),settlementPhase}:{})};
   }catch{return fail('invalid-readback');}
  },
  view:()=>structuredClone(last)
 };
}
module.exports={createScoringReadback};
