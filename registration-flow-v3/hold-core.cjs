'use strict';
const {createHash} = require('node:crypto');
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const active = row => ['pending_review','confirmed','waitlist'].includes(row?.status);
function validateLedger(l) {
  for (const key of ['capacity','occupiedCount','pendingReviewCount','confirmedCount','sequence','revision'])
    if (!Number.isSafeInteger(l?.[key]) || l[key] < 0) throw Error('registration-state-conflict');
  if (l.formalRevision!==undefined&&(!Number.isSafeInteger(l.formalRevision)||l.formalRevision<0||l.formalRevision>l.revision)) throw Error('registration-state-conflict');
  const wc=l.waitlistCount??0,cap=l.waitlistCapacity??0;
  if(![wc,cap].every(v=>Number.isSafeInteger(v)&&v>=0)||wc>cap||l.sequence<l.occupiedCount+wc)throw Error('registration-state-conflict');
  if (!l.capacity || l.occupiedCount !== l.pendingReviewCount + l.confirmedCount ||
      l.occupiedCount > l.capacity || l.sequence < l.occupiedCount) throw Error('registration-state-conflict');
}
function applyHold(ledger, previous, {action, uid, operationId, expectedAttemptId, now}) {
  validateLedger(ledger);
  const next = {...ledger};
  let hold;
  if (action === 'join') {
    if (active(previous)) throw Error('already-registered');
    const waiting=next.occupiedCount>=next.capacity||(next.waitlistCount??0)>0;
    if(waiting&&(next.waitlistCount??0)>=(next.waitlistCapacity??0))throw Error('full');
    next.sequence++;
    if(waiting)next.waitlistCount=(next.waitlistCount??0)+1;
    else{next.pendingReviewCount++;next.occupiedCount++;}
    hold = {uid, sequence:next.sequence, submittedAt:now, updatedAt:now,
      status:waiting?'waitlist':'pending_review', attemptId:hash([uid,operationId])};
  } else {
    if (!previous || previous.attemptId !== expectedAttemptId) throw Error('registration-attempt-changed');
    if (action === 'approve' || action === 'reject') {
      if (previous.status !== 'pending_review') throw Error('not-pending-review');
      next.pendingReviewCount--;
      if (action === 'approve') next.confirmedCount++;
      else next.occupiedCount--;
      hold = {...previous, status:action === 'approve' ? 'confirmed':'rejected',updatedAt:now};
    } else if (action === 'cancel') {
      if (!active(previous)) throw Error('not-active-registration');
      if(previous.status==='waitlist')next.waitlistCount--;
      else{
       if (previous.status === 'confirmed') next.confirmedCount--;
       else next.pendingReviewCount--;
       next.occupiedCount--;
      }
      hold = {...previous,status:'cancelled',updatedAt:now};
    } else throw Error('invalid-operation');
  }
  if (next.confirmedCount!==ledger.confirmedCount) next.formalRevision=(ledger.formalRevision||0)+1;
  next.revision++;
  validateLedger(next);
  return {ledger:next,hold};
}
function promoteHold(ledger,hold,now){
 validateLedger(ledger);
 if(hold?.status!=='waitlist'||ledger.occupiedCount>=ledger.capacity||!ledger.waitlistCount)throw Error('registration-state-conflict');
 const next={...ledger,waitlistCount:ledger.waitlistCount-1,occupiedCount:ledger.occupiedCount+1,pendingReviewCount:ledger.pendingReviewCount+1,revision:ledger.revision+1};
 validateLedger(next);
 return {ledger:next,hold:{...hold,status:'pending_review',updatedAt:now}};
}
function summary(l) {
  validateLedger(l);
  return {capacity:l.capacity,occupiedCount:l.occupiedCount,pendingReviewCount:l.pendingReviewCount,
    confirmedCount:l.confirmedCount,availableCount:l.capacity-l.occupiedCount,...(l.waitlistCapacity?{waitlistCapacity:l.waitlistCapacity,waitlistCount:l.waitlistCount??0}: {})};
}
module.exports = {promoteHold,applyHold,validateLedger,summary};
