'use strict';

// Offline projection experiment only. Consumes synthetic, already-confirmed
// source events. It is not an authorization layer, a writer, or a Firebase API.
const clone=x=>structuredClone(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const uid=x=>typeof x==='string'&&x.length>0;
function uniqueRows(rows){
 if(!Array.isArray(rows)||rows.some(p=>!uid(p?.id))||new Set(rows.map(p=>p.id)).size!==rows.length)throw Error('invalid-identities');
 return rows;
}
function rosterProjection(snapshot){
 if(![1,2,3].includes(snapshot.registrationVersion)||!integer(snapshot.revision))throw Error('invalid-roster-version');
 const rows=uniqueRows(snapshot.players??snapshot.rows).map(p=>({id:p.id,name:String(p.name??''),status:p.status,checkedIn:p.checkedIn===true}));
 if(rows.some(p=>!['confirmed','waitlist','pending','cancelled'].includes(p.status)||!p.name))throw Error('invalid-roster');
 // Pending V3 holds and waitlist names are not effective entrants.
 const eligible=rows.filter(p=>p.status==='confirmed'&&(!snapshot.checkinRequired||p.checkedIn));
 return {registrationVersion:snapshot.registrationVersion,revision:snapshot.revision,checkinRequired:!!snapshot.checkinRequired,rows,eligible:eligible.map(({id,name})=>({id,name}))};
}
function createProjection(room){
 if(!uid(room))throw Error('invalid-room');
 let a=null,handoff=null,b=null;
 const listeners={A:new Set(),B:new Set()};
 const emit=(lane,value)=>{for(const callback of listeners[lane]){try{callback(clone(value));}catch{/* One viewer must not stop other listeners. */}}};
 const valid=e=>e?.room===room&&e.confirmed===true;
 return {
  subscribe(lane,callback){if(!listeners[lane]||typeof callback!=='function')throw Error('invalid-lane');listeners[lane].add(callback);return ()=>listeners[lane].delete(callback);},
  roster(e){
   if(!valid(e)||handoff)return false;
   const next=rosterProjection(e.snapshot);
   if(a&&(next.revision<=a.revision||next.registrationVersion!==a.registrationVersion))return false;
   a=next;emit('A',{kind:'snapshot',...a});return true;
  },
  participant(e){
   if(!valid(e)||!a||handoff||e.revision!==a.revision+1||e.registrationVersion!==a.registrationVersion)return false;
   const row=e.row;
   if(!uid(row?.id))return false;
   const rows=a.rows.filter(p=>p.id!==row.id).concat(row);
   const next=rosterProjection({registrationVersion:a.registrationVersion,revision:e.revision,checkinRequired:a.checkinRequired,players:rows});
   a=next;emit('A',{kind:'participant',revision:a.revision,row:a.rows.find(p=>p.id===row.id)});return true;
  },
  start(e){
   if(!valid(e)||!a||handoff||e.rosterRevision!==a.revision||!uid(e.drawVersion)||!uid(e.epoch))return false;
   const ids=uniqueRows(e.entrants).map(p=>p.id).sort();
   const matchIds=uniqueRows(e.matches).map(m=>m.id).sort();
   if(!matchIds.length)return false;
   if(JSON.stringify(ids)!==JSON.stringify(a.eligible.map(p=>p.id).sort()))return false;
   // Source supplies an already-confirmed start and pairing; this lab never
   // generates a start receipt, grants access, or invokes a write.
   handoff={room,registrationVersion:a.registrationVersion,rosterRevision:a.revision,drawVersion:e.drawVersion,epoch:e.epoch,entrantIds:ids,matchIds};
   b={handoff:clone(handoff),scores:{}};emit('B',{kind:'start',handoff:clone(handoff)});return true;
  },
  score(e){
   if(!valid(e)||!handoff||e.epoch!==handoff.epoch||e.drawVersion!==handoff.drawVersion||!handoff.matchIds.includes(e.matchId)||!integer(e.revision)||!integer(e.scoreA)||!integer(e.scoreB))return false;
   const old=Object.hasOwn(b.scores,e.matchId)?b.scores[e.matchId]:null;if(old&&e.revision<=old.revision)return false;
   // Use a map-safe copy; arbitrary identifiers remain literal keys.
   b={handoff:b.handoff,scores:{...b.scores,[e.matchId]:{revision:e.revision,scoreA:e.scoreA,scoreB:e.scoreB}}};
   emit('B',{kind:'score',epoch:handoff.epoch,drawVersion:handoff.drawVersion,matchId:e.matchId,score:b.scores[e.matchId]});return true;
  },
  view:()=>clone({A:a,handoff,B:b})
 };
}
module.exports={rosterProjection,createProjection};
