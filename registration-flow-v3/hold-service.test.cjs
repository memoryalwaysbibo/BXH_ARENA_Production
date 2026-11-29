'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHoldService}=require('./hold-service.cjs');
function fixture({capacity=1,version=3,count=2}={}){
 const code='BXH-ABC123',base='tournaments/'+code,ledger=base+'/registrationV3State/ledger';
 const data=new Map([[base,{registrationFlowVersion:version,tournamentPhase:'waiting',capacity}],
 [ledger,{capacity,occupiedCount:0,pendingReviewCount:0,confirmedCount:0,sequence:0,revision:0}],
 ['users/manager',{active:true,role:'admin'}]]);
 const ids=Array.from({length:count},(_,i)=>'player'+i);
 for(const uid of ids)data.set('users/'+uid,{active:true,realName:uid,phone:'private'});
 const snap=(path,store)=>({exists:store.has(path),data:()=>structuredClone(store.get(path))});
 const ref=path=>({path,collection:name=>ref(path+'/'+name),doc:name=>ref(path+'/'+name),
  where(key,op,value){return {...this,filter:[key,op,value]};},orderBy(key){return {...this,sortKey:key};},limit(n){return {...this,max:n};}});
 let tail=Promise.resolve();
 const db={doc:ref,runTransaction(fn){
  const result=tail.then(async()=>{
   const draft=structuredClone(data);
   const tx={getAll:async(...refs)=>refs.map(r=>snap(r.path,draft)),get:async q=>{
    const docs=[...draft.entries()].filter(([path,v])=>path.startsWith(q.path+'/')&&v[q.filter[0]]===q.filter[2]).sort((a,b)=>a[1][q.sortKey]-b[1][q.sortKey]).slice(0,q.max).map(([path])=>snap(path,draft));
    return {docs,size:docs.length};
   },
    set:(r,v)=>draft.set(r.path,structuredClone(v)),
    create:(r,v)=>{assert(!draft.has(r.path));draft.set(r.path,structuredClone(v));}};
   const value=await fn(tx);data.clear();for(const [k,v] of draft)data.set(k,v);return value;
  });
  tail=result.catch(()=>{});return result;
 }};
 const metrics=[];
 const service=()=>createHoldService({db,authorizeJoin:c=>c.uid===c.registrationId,
  authorizeReview:c=>c.user.role==='admin',authorizeCancel:c=>c.uid===c.registrationId,observe:m=>metrics.push(m)});
 let handler=service();
 const call=(actor,action,operationId,registrationId=actor,expectedAttemptId,extra={})=>handler({auth:{uid:actor},data:{code,action,operationId,registrationId,expectedAttemptId,...extra}});
 return {data,ledger,base,ids,metrics,call,restart:()=>{handler=service();}};
}
test('persistent hold, restart and receipt replay; A contains only approved data',async()=>{
 const f=fixture();
 const held=await f.call('player0','join','join-0001');
 const hold=f.data.get(f.base+'/registrationV3Holds/player0');
 assert.deepEqual(Object.keys(hold).sort(),['attemptId','sequence','status','submittedAt','uid','updatedAt']);
 assert.equal(f.data.has(f.base+'/registrations/player0'),false);
 assert.equal(f.metrics[0].reads,5);assert.equal(f.metrics[0].committedWrites,3);
 f.restart();
 assert.equal((await f.call('player0','join','join-0001')).replayed,true);
 assert.equal(f.metrics[1].committedWrites,0);
 await assert.rejects(f.call('player1','approve','approve-01','player0',held.attemptId),/permission-denied/);
 const approved=await f.call('manager','approve','approve-02','player0',held.attemptId);
 assert.equal(approved.summary.occupiedCount,1);
 assert.equal(f.data.get(f.base+'/registrations/player0').status,'confirmed');
 assert.equal(f.metrics.at(-1).reads,7);assert.equal(f.metrics.at(-1).committedWrites,4);
 await f.call('player0','cancel','cancel-001','player0',held.attemptId);
 assert.equal(f.data.get(f.ledger).occupiedCount,0);
 assert.equal(f.data.get(f.base+'/registrations/player0').status,'cancelled');
});
test('192 simulated concurrent callers, exact capacity and rejection recovery',async()=>{
 const f=fixture({capacity:192,count:193});
 const results=await Promise.allSettled(f.ids.map(uid=>f.call(uid,'join','join-'+uid)));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,192);
 assert.equal(results[192].reason.message,'full');
 assert.equal(f.data.get(f.ledger).occupiedCount,192);
 const attempts=results.slice(0,192).map(r=>r.value);
 assert.equal(new Set(attempts.map(x=>x.sequence)).size,192);
 await f.call('manager','reject','reject-001','player0',attempts[0].attemptId);
 assert.equal(f.data.get(f.ledger).occupiedCount,191);
 assert.equal((await f.call('player192','join','join-retry')).summary.occupiedCount,192);
 assert.equal(f.data.has(f.base+'/registrations/player0'),false);
});
test('legacy room is not changed',async()=>{
 for(const version of [1,2]){
  const f=fixture({version}),before=structuredClone(f.data);
  await assert.rejects(f.call('player0','join','join-0001'),/registration-v3-required/);
  assert.deepEqual(f.data,before);
 }
});
test('general game ID display is chosen only at approval; ranked and blank ID use real name',async()=>{
 for(const [ladderMode,gameId,expected] of [['general','Alias','Alias'],['general','  ','player0'],['ranked','Alias','player0']]){
  const f=fixture();
  Object.assign(f.data.get(f.base),{ladderMode,participantNameMode:'gameId'});
  f.data.get('users/player0').gameId=gameId;
  const held=await f.call('player0','join','join-0001');
  assert.deepEqual(Object.keys(f.data.get(f.base+'/registrationV3Holds/player0')).sort(),['attemptId','sequence','status','submittedAt','uid','updatedAt']);
  await f.call('manager','approve','approve-01','player0',held.attemptId);
  const row=f.data.get(f.base+'/registrations/player0');
  assert.equal(row.displayName,expected);assert.equal(row.publicName,expected);assert.equal(row.realName,'player0');
  assert.equal(f.metrics.at(-1).reads,7);assert.equal(f.metrics.at(-1).committedWrites,4);
 }
});
test('team capacity counts teams, stores roster only in private receipt and approves atomically',async()=>{
 const f=fixture({capacity:1,count:2});
 Object.assign(f.data.get(f.base),{battleMode:'team',teamSize:3});
 const first=await f.call('player0','join','join-team-01','player0',undefined,{teamName:'Alpha',members:['A','B','C']});
 assert.equal(first.summary.occupiedCount,1);
 const h=f.data.get(f.base+'/registrationV3Holds/player0');
 assert.deepEqual(Object.keys(h).sort(),['attemptId','sequence','status','submittedAt','uid','updatedAt']);
 assert.equal(f.data.has(f.base+'/registrations/player0'),false);
 assert.deepEqual(f.data.get(f.base+'/registrationV3Operations/'+h.attemptId).team,{teamName:'Alpha',members:['A','B','C']});
 await assert.rejects(f.call('player0','join','join-team-01','player0',undefined,{teamName:'Changed',members:['A','B','C']}),/operation-conflict/);
 await assert.rejects(f.call('player1','join','join-team-02','player1',undefined,{teamName:'Beta',members:['D','E','F']}),/full/);
 f.restart();
 await f.call('manager','approve','approve-team','player0',first.attemptId);
 const row=f.data.get(f.base+'/registrations/player0');
 assert.equal(row.registrationKind,'team');assert.equal(row.teamMembers.length,3);assert.equal(row.teamName,'Alpha');
 assert.equal(f.data.get(f.ledger).confirmedCount,1);
 await f.call('player0','cancel','cancel-team','player0',first.attemptId);
 assert.equal(f.data.get(f.ledger).occupiedCount,0);
 assert.equal((await f.call('player1','join','join-team-02','player1',undefined,{teamName:'Beta',members:['D','E','F']})).summary.occupiedCount,1);
});
test('team size mismatch rejects without consuming a seat',async()=>{
 const f=fixture();Object.assign(f.data.get(f.base),{battleMode:'team',teamSize:3});
 await assert.rejects(f.call('player0','join','join-team-01','player0',undefined,{teamName:'Alpha',members:['A','B']}),/team-size-mismatch/);
 assert.equal(f.data.get(f.ledger).occupiedCount,0);
});
test('64 three-person teams fill 192 player slots without oversubscription',async()=>{
 const f=fixture({capacity:64,count:65});Object.assign(f.data.get(f.base),{battleMode:'team',teamSize:3});
 const submit=uid=>f.call(uid,'join','join-'+uid,uid,undefined,{teamName:'Team '+uid,members:['A '+uid,'B '+uid,'C '+uid]});
 const results=await Promise.allSettled(f.ids.map(submit));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,64);
 assert.equal(results[64].reason.message,'full');
 assert.equal(f.data.get(f.ledger).occupiedCount,64);
 await f.call('manager','reject','reject-team','player0',results[0].value.attemptId);
 assert.equal((await submit('player64')).summary.occupiedCount,64);
});

test('waitlist FIFO promotion is atomic; promoted player still requires approval',async()=>{
 const f=fixture({capacity:1,count:4});Object.assign(f.data.get(f.ledger),{waitlistCapacity:2,waitlistCount:0});
 const [a,b,c]=await Promise.all(f.ids.slice(0,3).map(uid=>f.call(uid,'join','join-'+uid)));
 assert.equal(a.status,'pending_review');assert.equal(b.status,'waitlist');assert.equal(c.status,'waitlist');
 await assert.rejects(f.call('player3','join','join-full'),/full/);
 await assert.rejects(f.call('manager','approve','approve-wait','player1',b.attemptId),/not-pending-review/);
 await f.call('manager','reject','reject-first','player0',a.attemptId);
 const held=uid=>f.data.get(f.base+'/registrationV3Holds/'+uid);
 assert.equal(held('player1').status,'pending_review');assert.equal(held('player2').status,'waitlist');
 assert.equal(held('player1').attemptId,b.attemptId);
 assert.equal(f.data.has(f.base+'/registrations/player1'),false);
 assert.equal(f.data.get(f.ledger).occupiedCount,1);assert.equal(f.data.get(f.ledger).waitlistCount,1);
 await f.call('manager','approve','approve-next','player1',b.attemptId);
 await f.call('player1','cancel','cancel-next','player1',b.attemptId);
 assert.equal(held('player2').status,'pending_review');
 assert.equal(f.data.get(f.ledger).confirmedCount,0);
 assert.equal(f.data.get(f.ledger).waitlistCount,0);
});
test('cancel of waiting team frees only waiting capacity, not a held team slot',async()=>{
 const f=fixture({capacity:1,count:3});Object.assign(f.data.get(f.ledger),{waitlistCapacity:1,waitlistCount:0});
 Object.assign(f.data.get(f.base),{battleMode:'team',teamSize:3});
 const submit=uid=>f.call(uid,'join','join-'+uid,uid,undefined,{teamName:uid,members:['A','B','C']});
 const a=await submit('player0'),b=await submit('player1');
 assert.equal(b.status,'waitlist');
 await f.call('player1','cancel','cancel-wait','player1',b.attemptId);
 assert.equal(f.data.get(f.ledger).occupiedCount,1);
 const c=await submit('player2');assert.equal(c.status,'waitlist');
 await f.call('manager','reject','reject-team','player0',a.attemptId);
 await f.call('manager','approve','approve-promoted','player2',c.attemptId);
 assert.equal(f.data.get(f.base+'/registrations/player2').teamMembers.length,3);
});
