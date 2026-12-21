const {test}=require('node:test'),assert=require('node:assert/strict');const {create}=require('./team-attention.js');
test('pending reminders survive reads and errors until authoritative resolution, throttle duplicates',async()=>{let calls=0,now=0,r={team:{role:'captain',hasPendingApplications:true}};const c=create({identity:()=> 'c',clock:()=>now,read:async()=>{calls++;if(r instanceof Error)throw r;return r;},onChange(){}});await c.refresh();assert.equal(c.pending(),true);await c.refresh();assert.equal(calls,1);r=Error();await c.refresh(true);assert.equal(c.pending(),true);r={team:{role:'deputy',hasPendingApplications:false}};await c.refresh(true);assert.equal(c.pending(),false);});
test('logout and account switch discard in-flight results and never expose reminders to normal members',async()=>{let uid='captain',resolve;const changes=[],c=create({identity:()=>uid,read:()=>new Promise(r=>resolve=r),onChange:v=>changes.push(v)});const p=c.refresh();uid='other';c.sync();resolve({team:{role:'captain',hasPendingApplications:true}});await p;assert.equal(c.pending(),false);const q=c.refresh();resolve({team:{role:'member',hasPendingApplications:true}});await q;assert.equal(c.pending(),false);uid=null;c.sync();await c.refresh();assert.equal(c.pending(),false);});
test('team preview uses only the latest membership response and does not delay notifications',async()=>{
 let uid='a',finish;
 const events=[],reply={team:{role:'captain',hasPendingApplications:true}};
 const c=create({identity:()=>uid,read:()=>new Promise(resolve=>finish=resolve),
  onChange:value=>events.push(value),onTeam:id=>{events.push(id);return new Promise(()=>{})}});
 const stale=c.refresh();uid='b';c.sync();uid='a';c.sync();
 finish(reply);await stale;
 assert.deepEqual(events,[false,false,false]);
 const latest=c.refresh();finish(reply);await latest;
 assert.deepEqual(events.slice(-2),[true,'a']);
});

test('a transient membership failure gets one retry without another page load',async()=>{
 let calls=0;
 const changes=[],delays=[];
 const c=create({identity:()=> 'a',onChange:()=>{},onTeam:(uid,t)=>changes.push(t.name),
  read:async()=>{if(++calls===1)throw Object.assign(Error(),{code:'functions/unavailable'});return {team:{name:'BXH'}};},
  delay:async ms=>{delays.push(ms);}});
 await c.refresh();
 assert.deepEqual(delays,[3000]);
 assert.deepEqual(changes,['BXH']);
 assert.equal(calls,2);
});

test('retry respects visibility, identity, permanent failures and the one-retry limit',async()=>{
 for(const scenario of ['hidden','switch','permanent','repeated']){
  let calls=0,uid='a';
  const c=create({identity:()=>uid,visible:()=>scenario!=='hidden',onChange:()=>{},
   read:async()=>{calls++;throw Object.assign(Error(),{code:scenario==='permanent'?'functions/permission-denied':'functions/deadline-exceeded'});},
   delay:async()=>{if(scenario==='switch')uid='b';}});
  await c.refresh();
  assert.equal(calls,scenario==='repeated'?2:1,scenario);
 }
});
