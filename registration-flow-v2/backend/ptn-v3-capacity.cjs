'use strict';
// Candidate-only V3 expansion planning. Keep in step with V3 hold-core ledger invariants.
const int=v=>Number.isSafeInteger(v)&&v>=0;
function valid(l){
 if(!l||!['capacity','occupiedCount','pendingReviewCount','confirmedCount','sequence','revision','formalRevision','waitlistCapacity','waitlistCount'].every(k=>int(l[k]))||!l.capacity||l.occupiedCount!==l.pendingReviewCount+l.confirmedCount||l.occupiedCount>l.capacity||l.waitlistCount>l.waitlistCapacity||l.sequence<l.occupiedCount+l.waitlistCount||l.formalRevision>l.revision)throw Error('registration-state-conflict');
}
function expansionCount(l,capacity){valid(l);if(!int(capacity)||capacity<=l.capacity||capacity>192)throw Error('invalid-expansion-capacity');return Math.min(l.waitlistCount,capacity-l.occupiedCount);}
function expandLedger(l,capacity,waiting,now){
 const n=expansionCount(l,capacity);
 if(!Array.isArray(waiting)||waiting.length!==n||waiting.some((h,i)=>!h||h.status!=='waitlist'||!int(h.sequence)||h.sequence<1||h.sequence>l.sequence||(i>0&&waiting[i-1].sequence>=h.sequence)||typeof h.uid!=='string'||!h.uid||typeof h.attemptId!=='string'||!h.attemptId)||new Set(waiting.map(h=>h.uid)).size!==n)throw Error('registration-state-conflict');
 const next={...l,capacity,occupiedCount:l.occupiedCount+n,pendingReviewCount:l.pendingReviewCount+n,waitlistCount:l.waitlistCount-n,revision:l.revision+1+n};valid(next);
 return {ledger:next,holds:waiting.map(h=>({...h,status:'pending_review',updatedAt:now})),summary:{capacity,occupiedCount:next.occupiedCount,pendingReviewCount:next.pendingReviewCount,confirmedCount:next.confirmedCount,availableCount:capacity-next.occupiedCount,waitlistCount:next.waitlistCount,waitlistCapacity:next.waitlistCapacity,registrationSummaryRevision:next.revision}};
}
module.exports={expansionCount,expandLedger};
