'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createRosterRecovery}=require('./roster-recovery.cjs');
const {advance}=require('../../qr-checkin/backend/qr-checkin-fence.cjs');
function fixture(v=1){
 const room='DEMO-R',roomId='room-r',state={id:roomId,cloudCode:room,meta:{formatType:'single',checkinRequired:true},registrationRosterRevision:4,qrCheckinManaged:true,qrCheckinRevision:2,players:[{id:'a',name:'同名',checkedIn:true},{id:'b',name:'同名',checkedIn:false}],matches:[]};
 let formal=5,waitlist=1;
 const read=()=>{
  const tags=v===3?{registrationFlowVersion:3,registrationFormalRevision:formal}:v===2?{registrationQueueVersion:2}:{};
  const common={...tags,qrCheckinManaged:true,qrCheckinRevision:state.qrCheckinRevision,onsiteWaitlistRuntimeRevision:waitlist,tournamentPhase:state.startedAt?'live':'waiting'};
  const mirror=structuredClone(state);delete mirror.id;delete mirror.bracketDraw;
  return {room,roomId,...(v===3?{formalRevision:formal}:{}),privateDoc:{...common,data:JSON.stringify(state)},publicDoc:{...common,bracketView:JSON.stringify(mirror)}};
 };
 return {state,read,room,roomId,formal:()=>formal++,waitlist:()=>waitlist++,reader:createRosterRecovery({room,roomId})};
}
for(const v of [1,2,3])test('QR-only revision refresh and stale readback protection V'+v,()=>{
 const f=fixture(v),initial=f.read();assert.equal(f.reader.read(initial).decision,'initial');
 // Existing full-state fence advances QR revision independently and preserves
 // attendance. Synthetic confirmed QR source then changes one attendance row.
 advance(initial.privateDoc,f.state);f.state.players[1].checkedIn=true;
 const latest=f.read();assert.equal(f.reader.read(latest).decision,'advanced');
 assert.equal(f.reader.view().current.snapshot.eligible.length,2);
 assert.equal(f.reader.read(initial).reason,'stale-vector');assert.equal(f.reader.read(latest).decision,'duplicate');
 f.state.players[0].checkedIn=false;
 assert.equal(f.reader.read(f.read()).reason,'same-version-conflict');
 assert.equal(f.reader.view().current.snapshot.eligible.length,2);
});
test('formal and waitlist independent updates are tracked; inconsistent component rejected',()=>{
 const f=fixture(3);f.reader.read(f.read());f.formal();assert.equal(f.reader.read(f.read()).decision,'advanced');
 f.waitlist();assert.equal(f.reader.read(f.read()).decision,'advanced');
 const invalid=f.read();invalid.publicDoc.onsiteWaitlistRuntimeRevision--;
 assert.equal(f.reader.read(invalid).reason,'version-conflict');
});
test('handoff requires same reviewed vector after readback and freezes A',()=>{
 const f=fixture(3);f.state.players[1].checkedIn=true;f.reader.read(f.read());
 const draft=()=>Object.assign(f.state,{startedAt:100,drawnAt:90,bracketSize:2,bracketDraw:{id:'draw'},matches:[{id:'m',bracket:'SE',round:0,indexInRound:0,a:{playerId:'a'},b:{playerId:'b'}}]});
 f.formal();draft();assert.equal(f.reader.start(f.read(),'epoch').reason,'review-required');
 delete f.state.startedAt;assert.equal(f.reader.read(f.read()).decision,'advanced');draft();
 const handoff=f.reader.start(f.read(),'epoch');assert.equal(handoff.ok,true);assert.equal(handoff.handoff.sourceVector.formal,6);
 assert.equal(f.reader.read(f.read()).reason,'already-started');
 assert.equal(f.reader.start(f.read(),'another').ok,false);
});
test('version changes and crossed component vectors never replace previous state',()=>{
 const f=fixture(3);f.reader.read(f.read());f.state.qrCheckinRevision++;f.formal();f.reader.read(f.read());
 const input=f.read();input.formalRevision--;input.privateDoc.registrationFormalRevision--;input.publicDoc.registrationFormalRevision--;
 f.state.registrationRosterRevision++;input.privateDoc.data=JSON.stringify(f.state);input.publicDoc.bracketView=JSON.stringify(f.state);
 assert.equal(f.reader.read(input).reason,'stale-vector');
 const v2=fixture(2);assert.equal(f.reader.read(v2.read()).reason,'version-migration-required');
});
test('a start-related QR fence advance is not evidence of a roster edit or a start receipt',()=>{
 const f=fixture();f.state.players[1].checkedIn=true;
 const initial=f.read();assert.equal(f.reader.read(initial).ok,true);
 advance(initial.privateDoc,f.state);
 Object.assign(f.state,{startedAt:100,drawnAt:90,bracketSize:2,bracketDraw:{id:'draw'},matches:[{id:'m',bracket:'SE',round:0,indexInRound:0,a:{playerId:'a'},b:{playerId:'b'}}]});
 // Confirmed handoff needs a separate source contract binding pre/post
 // vectors. This offline candidate must not infer that from a QR increment.
 assert.equal(f.reader.start(f.read(),'epoch').reason,'review-required');
 assert.equal(f.reader.view().started,null);
});
