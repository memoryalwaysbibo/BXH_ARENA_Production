'use strict';

// Diagnostic-only classification of synthetic, already-confirmed pre/post
// readbacks. Never authorizes a start, retries a transaction, or creates a
// receipt. Existing receipts do not bind an entire before/after vector.
const {adaptReadback,adaptStartedReadback}=require('./source-adapter.cjs');
const {signature}=require('../../modules/main-app/bracket-commit.js');
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const report=(classification,details={})=>({classification,...details,authority:'diagnostic-only'});
function inspectStart({before,after,receipt,route}={}){
 try{
  if(!['legacy','v2'].includes(route))return report('route-unavailable');
  if(!before||!after||before.room!==after.room||before.roomId!==after.roomId)return report('room-mismatch');
  if(![before.privateDoc,before.publicDoc].every(x=>x.tournamentPhase==='waiting'))return report('missing-prestart');
  const left=adaptReadback(before),right=adaptReadback(after);
  if(!left.ok||!right.ok)return report('source-unavailable');
  if(route==='v2'&&left.snapshot.registrationVersion!==2)return report('route-unavailable');
  if(left.snapshot.registrationVersion!==right.snapshot.registrationVersion)return report('registration-version-changed');
  const canonical=s=>s.rows.map(p=>[p.id,p.name,p.checkedIn,p.status]).sort((a,b)=>a[0].localeCompare(b[0]));
  if(!equal(canonical(left.snapshot),canonical(right.snapshot))||left.snapshot.checkinRequired!==right.snapshot.checkinRequired)return report('roster-content-changed');
  const a=JSON.parse(before.privateDoc.data),b=JSON.parse(after.privateDoc.data),mirror=JSON.parse(before.publicDoc.bracketView);
  const start=adaptStartedReadback(after,after.epoch);
  if(a.startedAt||!a.bracketDraw?.id||!start.ok||a.bracketDraw.id!==b.bracketDraw?.id||signature(a)!==signature(mirror)||signature(a)!==signature(b))return report('start-readback-unconfirmed');
  const waitlist=(input)=>{
   const k='onsiteWaitlistRuntimeRevision',x=JSON.parse(input.privateDoc.data),y=JSON.parse(input.publicDoc.bracketView);
   const v=input.privateDoc[k]??x[k]??0,w=input.publicDoc[k]??y[k]??0;
   if(!Number.isSafeInteger(v)||v<0||v!==w||[x[k],y[k]].some(z=>z!=null&&z!==v))throw Error('inconsistent-source');
   return v;
  };
  const changes={waitlist:waitlist(after)-waitlist(before),roster:right.snapshot.revision-left.snapshot.revision,qr:right.checkinRevision-left.checkinRevision,formal:(right.formalRevision??0)-(left.formalRevision??0)};
  if(Object.values(changes).some(x=>x<0))return report('version-regression',{changes});
  // This is only comparison of an observed acknowledgement with the source;
  // neither a boolean result nor this receipt proves the pre/post revision.
  const receiptEvidence=route==='v2'&&left.snapshot.registrationVersion===2&&receipt?.ok===true&&receipt.drawId===b.bracketDraw.id&&receipt.startedAt===b.startedAt;
  if(route==='v2'&&!receiptEvidence)return report('receipt-unconfirmed',{changes});
  if(changes.roster!==0||changes.formal!==0||changes.waitlist!==0)return report('roster-version-changed',{changes,receiptObserved:receiptEvidence});
  const managed=before.privateDoc.qrCheckinManaged===true&&before.publicDoc.qrCheckinManaged===true&&after.privateDoc.qrCheckinManaged===true&&after.publicDoc.qrCheckinManaged===true;
  if(changes.qr===1&&managed)return report('consistent-with-qr-fence',{changes,receiptObserved:receiptEvidence,versionBinding:'unavailable'});
  if(changes.qr===0)return report('unchanged-compared-versions',{changes,receiptObserved:receiptEvidence,versionBinding:'unavailable'});
  return report('unexplained-version-change',{changes,receiptObserved:receiptEvidence});
 }catch{return report('source-unavailable');}
}
module.exports={inspectStart};
