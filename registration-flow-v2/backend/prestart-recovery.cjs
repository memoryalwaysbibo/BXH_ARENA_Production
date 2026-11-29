'use strict';
// Independent, explicitly enabled candidate for discarding an unused draw.
// Never accepts client snapshots as writes; both originals are saved privately.
const {createHash}=require('node:crypto');
const {cancelSnapshot,signature,detailedRoomDifference}=require('../../modules/main-app/bracket-commit.js');
const digest=x=>createHash('sha256').update(x).digest('hex');
const fail=x=>{throw Error(x);};
const parse=s=>{try{return JSON.parse(s);}catch{fail('corrupt-state');}};
const validId=x=>typeof x==='string'&&x.length>0&&x.length<=128&&!x.includes('/');
const rows=s=>JSON.stringify(s.players.map(p=>[p.id,p.checkedIn===true]).sort((a,b)=>a[0].localeCompare(b[0])));
function checkSnapshot(s){
 if(!Array.isArray(s.players)||!Array.isArray(s.matches)||s.players.some(p=>!validId(p.id))||new Set(s.players.map(p=>p.id)).size!==s.players.length||s.matches.some(m=>!validId(m.id))||new Set(s.matches.map(m=>m.id)).size!==s.matches.length)fail('corrupt-state');
 if(s.startedAt||s.ladderPointsAwarded||s.ladderAwardedAt||s.completedAt||s.championId||s.runnerUpId||s.thirdId||s.fourthId||s.settlementPhase&&s.settlementPhase!=='idle'||s.matches.some(m=>m.scoreA||m.scoreB||m.log?.length||m.faultActions?.length||m.confirmedAt||m.confirmedBy||m.refereeSeatScoreRevision||(!m.isBye&&(m.completed||m.startedAt||m.completedAt||m.winnerId||m.loserId))||['in_progress','paused'].includes(m.status)))fail('bracket-started');
}
function createPrestartRecovery({db,enabled=async()=>false,clock=Date.now}){
 return async request=>{
  const uid=request.auth?.uid,d=request.data||{},code=d.code;
  if(!uid)fail('auth-required');
  if(!/^BXH-[A-Z0-9]{4,16}$/.test(code||'')||!validId(d.roomId)||!['preview','cancelUnusedDraw','verify'].includes(d.action))fail('invalid-operation');
  const apply=d.action==='cancelUnusedDraw',verify=d.action==='verify';
  if(verify&&!/^[-A-Za-z0-9]{16,80}$/.test(d.operationId||''))fail('invalid-operation');
  if(apply&&(!/^[a-f0-9]{64}$/.test(d.token||'')||!/^[-A-Za-z0-9]{16,80}$/.test(d.operationId||'')||typeof d.reason!=='string'||d.reason.trim().length<8||d.reason.length>500))fail('invalid-operation');
  const tr=db.doc('tournaments/'+code),pr=db.doc('publicTournaments/'+code),op=tr.collection('operationLog').doc('p0-recovery-'+digest(uid+':'+(d.operationId||'preview')));
  return db.runTransaction(async tx=>{
   const [a,b,u,o]=await tx.getAll(tr,pr,db.doc('users/'+uid),op);
   const user=u.data(),room=a.data(),pub=b.data();
   if(user?.active!==true||user.role!=='super_admin'||user.deleted||user.isTestAccount||['deleted','disabled','frozen'].includes(user.accountStatus))fail('permission-denied');
   if(!room||!pub)fail('room-missing');
   if(!await enabled(code,tx,d.roomId))fail('feature-unavailable');
   const s=parse(room.data),p=parse(pub.bracketView);
   if(s.id!==d.roomId)fail('room-changed');
   if([room,pub,s].some(x=>x.startedAt||x.systemClosed||x.eventCancelled||x.testMode||x.deletionStatus||x.ticketAccessV1||x.createdByRole==='partner_organizer'||x.partnerOrganizationCode||x.onsiteWaitlistServerOwned||x.registrationSelection||Object.hasOwn(x,'scoreStorage')||Object.hasOwn(x,'scoreBucketProjection')||['completed','archived'].includes(x.archiveStatus))||room.eventAuthority!=='official'||pub.eventAuthority!=='official'||room.tournamentPhase!=='waiting'||pub.tournamentPhase!=='waiting'||room.registrationFlowVersion===3||pub.registrationFlowVersion===3||s.archiveStatus!=='ongoing'||s.meta?.formatType!=='single'||s.meta?.battleMode!=='individual')fail('recovery-mode-not-supported');
   if(verify){
    if(!o.exists)fail('operation-not-found');
    const receipt=o.data().result;
    if(s.bracketDraw?.id!==receipt.drawId||digest(room.data)!==receipt.managementHash||digest(pub.bracketView)!==receipt.publicHash)fail('recovery-preview-stale');
    return {ok:true,verified:true,drawId:receipt.drawId,revision:receipt.revision};
   }
   const requestHash=digest(JSON.stringify([d.roomId,d.token,d.reason]));
   if(apply&&o.exists){if(o.data().requestHash!==requestHash)fail('operation-conflict');return {...o.data().result,replayed:true};}
   checkSnapshot(s);checkSnapshot(p);
   if(rows(s)!==rows(p)||room.confirmedCount!==pub.confirmedCount||room.qrCheckinRevision!==pub.qrCheckinRevision||s.registrationRosterRevision!==p.registrationRosterRevision||s.qrCheckinRevision!==p.qrCheckinRevision)fail('registration-roster-stale');
   const [regs,pending]=await Promise.all([tx.get(tr.collection('registrations').where('status','==','confirmed').limit(321)),tx.get(db.collection('_registrationQueueV2/'+code+'/_registrationQueueJobsV2').where('state','in',['queued','running','attention']).limit(1))]);
   const ids=s.players.map(p=>p.registrationId);
   if(!pending.empty||regs.size>320||regs.size!==room.confirmedCount||ids.length!==regs.size||new Set(ids).size!==ids.length||regs.docs.some(r=>!ids.includes(r.id)))fail('registration-roster-stale');
   // Reject any indicators of a live or locked court in either snapshot.
   const next=cancelSnapshot(s);
   if(p.bracketSize||p.matches.length)cancelSnapshot({...p,archiveStatus:'ongoing'});
   else if(Object.keys(p.forcedCourtExits||{}).length||p.courtRetirementPlan&&p.courtRetirementPlan.status!=='completed'||Object.values(p.courtAssignments||{}).some(c=>c.lockedAt||c.lockedBy||!['idle','pending','ready'].includes(c.status||'idle')))fail('court-dispatch-stale');
   const token=digest(JSON.stringify([room.data,pub.bracketView,room.updatedAt??null,pub.updatedAt??null,room.confirmedCount,room.qrCheckinRevision??null,regs.docs.map(r=>r.id).sort()]));
   if(!apply)return {ok:true,token,roomId:s.id,code,drawId:s.bracketDraw?.id??null,privateMatchCount:s.matches.length,publicMatchCount:p.matches.length,rosterRevision:s.registrationRosterRevision??null,qrRevision:s.qrCheckinRevision??null,eligible:s.players.filter(p=>!s.meta.checkinRequired||p.checkedIn===true).length,details:detailedRoomDifference(s,p),action:'cancelUnusedDraw'};
   if(token!==d.token)fail('recovery-preview-stale');
   const revision=Number(s.bracketDraw?.revision||0)+1,now=Math.max(clock(),Number(s.updatedAt||0)+1,Number(p.updatedAt||0)+1);
   if(!Number.isSafeInteger(revision)||revision<1||!Number.isSafeInteger(now))fail('invalid-version');
   next.bracketDraw={id:'recovery-'+digest(uid+':'+d.operationId),revision,actorUid:uid,at:now,cancelled:true};
   next.bracketDrawHistory=[...(s.bracketDrawHistory||[]),next.bracketDraw].slice(-20);next.updatedAt=now;
   const mirror={...p,bracketSize:0,drawnAt:null,matches:[],courtAssignments:{},currentMatchId:null,championId:null,runnerUpId:null,thirdId:null,fourthId:null,gfMatchId:null,gfResetMatchId:null,bronzeMatchId:null,rrRounds:0,rosterLocked:false,updatedAt:now};
   const data=JSON.stringify(next),bracketView=JSON.stringify(mirror);
   if(signature(next)!==signature(mirror)||[room.data,pub.bracketView,data,bracketView].some(x=>Buffer.byteLength(x)>900000))fail('recovery-snapshot-invalid');
   const result={ok:true,drawId:next.bracketDraw.id,revision,cancelled:true,updatedAt:now,managementHash:digest(data),publicHash:digest(bracketView)};
   // Backups are separate documents to stay within Firestore's document limit.
   tx.create(op.collection('privateBackups').doc('management'),{data:room.data});
   tx.create(op.collection('privateBackups').doc('public'),{data:pub.bracketView});
   tx.update(tr,{data,bracketSize:0,updatedAt:now});tx.update(pr,{bracketView,updatedAt:now});
   tx.create(op,{requestHash,result,actorUid:uid,actorName:user.realName||user.displayName||null,actorRole:user.role,reason:d.reason.trim(),at:now,beforeToken:token,beforeDrawId:s.bracketDraw?.id??null,beforeMatchCount:s.matches.length,afterMatchCount:0,rosterRevision:s.registrationRosterRevision??null});
   return result;
  });
 };
}
module.exports={createPrestartRecovery};
