'use strict';
const {createHash}=require('node:crypto');
const {applyHold,promoteHold,summary}=require('./hold-core.cjs');
const {sharedAdmission}=require('./admission.cjs');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const active=u=>u?.active===true&&!u.deleted&&!['deleted','disabled','frozen'].includes(u.accountStatus);
const id=/^[A-Za-z0-9_-]{1,128}$/;

function teamPayload(d,size){
 const name=typeof d.teamName==='string'?d.teamName.trim():'';
 const members=Array.isArray(d.members)?d.members.map(v=>typeof v==='string'?v.trim():''):[];
 if(!Number.isSafeInteger(size)||size<3||size>192||!name||name.length>40||members.length!==size||members.some(v=>!v||v.length>40))throw Error('team-size-mismatch');
 return {teamName:name,members};
}

// Persistent Firestore candidate. No new service or schedule is required.
// The per-room ledger provides a single serialization point for exact capacity.
function createHoldService({db,authorizeJoin,authorizeReview,authorizeCancel,clock=Date.now,observe=()=>{},admit=sharedAdmission}) {
 for(const fn of [authorizeJoin,authorizeReview,authorizeCancel]) if(typeof fn!=='function') throw Error('registration-authorizers-required');
 return async request=>{
  const actor=request.auth?.uid,d=request.data||{},uid=d.registrationId??actor;
  if(typeof actor!=='string'||!id.test(actor))throw Error('auth-required');
  if(typeof uid!=='string'||!id.test(uid)||typeof d.code!=='string'||!/^BXH-[A-Z0-9]{4,16}$/.test(d.code)||
     !['join','approve','reject','cancel'].includes(d.action)||typeof d.operationId!=='string'||!id.test(d.operationId)||d.operationId.length<8)
    throw Error('invalid-operation');
  if(d.action==='join'&&uid!==actor)throw Error('invalid-participant');
  const room=db.doc('tournaments/'+d.code), ledger=room.collection('registrationV3State').doc('ledger'),
   hold=room.collection('registrationV3Holds').doc(uid), receipt=room.collection('registrationV3Operations').doc(hash([actor,d.operationId])),
   row=room.collection('registrations').doc(uid), account=db.doc('users/'+actor);
  const fingerprintBase=[d.action,uid,d.expectedAttemptId??null];
  const hasTeam=d.teamName!==undefined||d.members!==undefined;
  const fingerprint=hash(hasTeam?[...fingerprintBase,d.teamName,d.members]:fingerprintBase);
  const begin=clock();let attempts=0,reads=0,writes=0,committedWrites=0;
  try {
   const result=await admit(d.code,()=>db.runTransaction(async tx=>{
    attempts++;let currentWrites=0;
    const get=async(...refs)=>{reads+=refs.length;return tx.getAll(...refs);};
    const [rs,ls,hs,os,us]=await get(room,ledger,hold,receipt,account);
    const t=rs.data(),l=ls.data(),previous=hs.data(),user=us.data();
    if(!active(user))throw Error('auth-required');
    if(t?.registrationFlowVersion!==3||!ls.exists)throw Error('registration-v3-required');
    if(os.exists){
     if(os.data().fingerprint!==fingerprint)throw Error('operation-conflict');
     committedWrites=0;return {...os.data().result,replayed:true};
    }
    if(t.tournamentPhase!=='waiting'||t.systemClosed||t.eventCancelled||t.capacity!==l.capacity)throw Error('registration-state-conflict');
    const now=clock(),context={tx:{getAll:get},uid:actor,user,room:t,registrationId:uid,previous,now,action:d.action,code:d.code};
    const authorize=d.action==='join'?authorizeJoin:d.action==='cancel'?authorizeCancel:authorizeReview;
    if(await authorize(context)!==true)throw Error('permission-denied');
    const isTeam=t.battleMode==='team';
    if(d.action==='join'&&isTeam!==hasTeam)throw Error('registration-mode-not-supported');
    if(d.action!=='join'&&hasTeam)throw Error('invalid-operation');
    const team=d.action==='join'&&isTeam?teamPayload(d,t.teamSize):null;
    let next=applyHold(l,previous,{action:d.action,uid,operationId:d.operationId,expectedAttemptId:d.expectedAttemptId,now});
    let formal=null;
    if(d.action==='approve'){
     const [participant,existing]=await get(db.doc('users/'+uid),row);
     if(!active(participant.data())||existing.data()?.status==='confirmed')throw Error('registration-state-conflict');
     const name=String(participant.data().realName||'').trim();
     if(!name)throw Error('registration-name-missing');
     const mode=t.ladderMode!=='ranked'&&t.participantNameMode==='gameId'?'gameId':'realName';
     const gameId=typeof participant.data().gameId==='string'?participant.data().gameId.trim():'';
     const displayName=mode==='gameId'&&gameId?gameId:name;
     formal={uid,registrationId:uid,displayName,realName:name,publicName:displayName,nameMode:mode,status:'confirmed',
      registrationFlowVersion:3,attemptId:next.hold.attemptId,createdAt:previous.submittedAt,reviewedAt:now,reviewedBy:actor};
     if(isTeam){
      const [submission]=await get(room.collection('registrationV3Operations').doc(previous.attemptId));
      const payload=submission.data()?.team;
      const accepted=teamPayload(payload||{},t.teamSize),teamId='team_'+uid;
      Object.assign(formal,{registrationKind:'team',teamId,teamName:accepted.teamName,displayName:accepted.teamName,publicName:accepted.teamName,
       captainUid:uid,captainName:name,captainDisplayName:name,teamMembers:accepted.members.map((member,i)=>({slot:i+1,name:member,playerId:teamId+'_m'+(i+1)}))});
     }
    }else if(d.action==='cancel'&&previous.status==='confirmed'){
     const [existing]=await get(row);
     if(existing.data()?.attemptId!==previous.attemptId||existing.data()?.status!=='confirmed')throw Error('registration-state-conflict');
     formal={...existing.data(),status:'cancelled',cancelledAt:now,cancelledBy:actor};
    }
    let promoted=null;
    if(next.ledger.occupiedCount<l.occupiedCount&&(next.ledger.waitlistCount??0)>0){
     const q=room.collection('registrationV3Holds').where('status','==','waitlist').orderBy('sequence').limit(1);
     const snapshot=await tx.get(q);reads+=snapshot.size;
     if(snapshot.docs.length!==1)throw Error('registration-state-conflict');
     const candidate=snapshot.docs[0].data();
     const promotion=promoteHold(next.ledger,candidate,now);
     promoted=promotion.hold;next={...next,ledger:promotion.ledger};
    }
    const result={ok:true,status:next.hold.status,attemptId:next.hold.attemptId,sequence:next.hold.sequence,summary:summary(next.ledger)};
    tx.set(hold,next.hold);tx.set(ledger,next.ledger);tx.create(receipt,{fingerprint,result,createdAt:now,...(team?{team}:{})});
    currentWrites+=3;
    if(promoted){tx.set(room.collection('registrationV3Holds').doc(promoted.uid),promoted);currentWrites++;}
    if(formal){tx.set(row,formal);currentWrites++;}
    writes+=currentWrites;committedWrites=currentWrites;
    return result;
   }));
   try{observe({action:d.action,attempts,reads,writesAttempted:writes,committedWrites,elapsedMs:clock()-begin,ok:true});}catch{}
   return result;
  }catch(error){
   try{observe({action:d.action,attempts,reads,writesAttempted:writes,committedWrites:0,elapsedMs:clock()-begin,ok:false});}catch{}
   throw error;
  }
 };
}
module.exports={createHoldService};
