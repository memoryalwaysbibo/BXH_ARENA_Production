'use strict';

// Offline adapter for synthetic snapshots in the existing private/public
// Firestore document shapes. The caller is responsible for obtaining an
// authorized, server-confirmed readback. Never performs reads or writes itself.
const {signature}=require('../../modules/main-app/bracket-commit.js');
const {rosterProjection}=require('./projection.cjs');
const has=(obj,key)=>Object.hasOwn(obj,key);
const fail=reason=>({ok:false,reason});
const id=x=>typeof x==='string'&&x.length>0;
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
function decode(s){try{return JSON.parse(s);}catch{return null;}}
function version(doc){
 if(has(doc,'registrationFlowVersion')&&![1,3,null].includes(doc.registrationFlowVersion))return null;
 if(has(doc,'registrationQueueVersion')&&![0,1,2,null].includes(doc.registrationQueueVersion))return null;
 if(doc.registrationFlowVersion===3&&doc.registrationQueueVersion===2)return null;
 if(doc.registrationFlowVersion===3)return 3;
 if(doc.registrationQueueVersion===2)return 2;
 return 1;
}
function rosterKey(players){
 if(!Array.isArray(players)||players.some(p=>!id(p?.id)||!id(p?.name))||new Set(players.map(p=>p.id)).size!==players.length)return null;
 return JSON.stringify(players.map(p=>[p.id,p.name,p.checkedIn===true]).sort((a,b)=>a[0].localeCompare(b[0])));
}
function adaptReadback({room,roomId,privateDoc,publicDoc,formalRevision}={}){
 if(!id(room)||!id(roomId)||!privateDoc||!publicDoc)return fail('missing-readback');
 const registrationVersion=version(privateDoc);
 if(!registrationVersion||registrationVersion!==version(publicDoc))return fail('version-conflict');
 const a=decode(privateDoc.data),b=decode(publicDoc.bracketView);
 if(!a?.meta||!b?.meta||a.id!==roomId||(b.id!=null&&b.id!==roomId)||(a.cloudCode!=null&&a.cloudCode!==room))return fail('room-conflict');
 if(a.meta.battleMode==='team'||b.meta.battleMode==='team'||(a.meta.formatType||'single')!=='single'||(b.meta.formatType||'single')!=='single'||
    a.meta.eventAuthority==='ticket'||b.meta.eventAuthority==='ticket'||has(privateDoc,'scoreStorage')||has(publicDoc,'scoreStorage'))return fail('unsupported-format');
 const revision=a.registrationRosterRevision??0;
 if(!nonnegative(revision)||revision!==(b.registrationRosterRevision??0))return fail('roster-version-conflict');
 const qr=privateDoc.qrCheckinRevision??a.qrCheckinRevision??0,mirrorQr=publicDoc.qrCheckinRevision??b.qrCheckinRevision??0;
 if(!nonnegative(qr)||qr!==mirrorQr||(a.qrCheckinRevision!=null&&a.qrCheckinRevision!==qr)||(b.qrCheckinRevision!=null&&b.qrCheckinRevision!==qr))return fail('checkin-version-conflict');
 const left=rosterKey(a.players),right=rosterKey(b.players);
 if(left===null||left!==right)return fail('roster-mirror-conflict');
 if(registrationVersion===3){
  // V3 confirmed participant projection can be behind the authoritative
  // ledger. Readback must include a separately supplied canonical formal revision.
  if(!nonnegative(formalRevision)||formalRevision!==privateDoc.registrationFormalRevision||formalRevision!==publicDoc.registrationFormalRevision)return fail('formal-version-conflict');
 }
 try{
  const rows=[...a.players.map(p=>({...p,status:'confirmed'})),...(a.waitlistPlayers||[]).map(p=>({...p,status:'waitlist'}))];
  const snapshot=rosterProjection({registrationVersion,revision,checkinRequired:a.meta.checkinRequired===true,players:rows});
  // A runtime shadow is not a complete online registration or V3 hold list.
  return {ok:true,snapshot,coverage:'runtime-confirmed-and-waitlist-shadow',
   formalRevision:registrationVersion===3?formalRevision:null,checkinRevision:qr};
 }catch{return fail('invalid-runtime-roster');}
}
function adaptStartedReadback(input,epoch){
 const adapted=adaptReadback(input);
 if(!adapted.ok)return adapted;
 const a=decode(input.privateDoc.data),b=decode(input.publicDoc.bracketView);
 if(!id(epoch)||!id(a.bracketDraw?.id)||!nonnegative(a.startedAt)||a.startedAt===0||a.startedAt!==b.startedAt||
    input.privateDoc.tournamentPhase!=='live'||input.publicDoc.tournamentPhase!=='live'||a.archiveStatus==='completed')return fail('start-unconfirmed');
 if(!Array.isArray(a.matches)||!Array.isArray(b.matches)||!a.matches.length||[...a.matches,...b.matches].some(m=>!m||typeof m!=='object'||Array.isArray(m))||signature(a)!==signature(b))return fail('pairing-mirror-conflict');
 if(b.bracketDraw?.id!=null&&b.bracketDraw.id!==a.bracketDraw.id)return fail('draw-version-conflict');
 if(a.matches.some(m=>!m.isBye&&(m.completed||Number(m.scoreA||0)!==0||Number(m.scoreB||0)!==0)))return fail('not-initial-handoff');
 const ids=a.matches.map(m=>m.id);
 if(ids.some(x=>!id(x))||new Set(ids).size!==ids.length)return fail('invalid-match-identities');
 const entrants=[...new Set(a.matches.flatMap(m=>[m.a?.playerId,m.b?.playerId,m.winnerId]).filter(Boolean))].sort();
 if(JSON.stringify(entrants)!==JSON.stringify(adapted.snapshot.eligible.map(p=>p.id).sort()))return fail('pairing-entrant-conflict');
 return {ok:true,roster:adapted.snapshot,coverage:adapted.coverage,
  handoff:{room:input.room,rosterRevision:adapted.snapshot.revision,checkinRevision:adapted.checkinRevision,formalRevision:adapted.formalRevision,drawVersion:a.bracketDraw.id,epoch,entrants:entrants.map(id=>({id})),matches:ids.map(id=>({id}))}};
}
module.exports={adaptReadback,adaptStartedReadback};
