'use strict';
// Exact-room S2 pilot: existing identity-bound migration service, no direct score writes.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const {createBucketMigrationOperator,checkEnvironment}=require('../referee-seats/functions/bucket-migration-operator.cjs');
const {readSecure}=require('../scripts/bucket-migration-operator.cjs');
const PROJECT='bxh-arena',CODE='BXH-49K6XB',SCHEMA='bxh-court-buckets-v2';
const EXPECTED={'BXH-SCR2AA':'field-20261115-v1','BXH-SCR4AA':'field-20261115-v1'};
const same=(a,b)=>JSON.stringify(Object.entries(a||{}).sort())===JSON.stringify(Object.entries(b||{}).sort());
function need(value,reason){if(!value)throw Error(reason);}
function validateRoom(room,pub){
 const s=JSON.parse(room.data),m=s.meta||{},players=s.players||[],matches=s.matches||[];
 need(room.eventAuthority==='official'&&m.eventAuthority==='official'&&m.ladderMode==='general'&&m.formatType==='single'&&m.stations===6&&['standard',undefined].includes(m.scoringMode)&&['individual',undefined].includes(m.battleMode)&&['standard',undefined].includes(m.playMode),'pilot-room-format');
 need(s.cloudCode===CODE&&s.startedAt&&players.length===32&&matches.length===31&&room.refereeSeatsV1?.version===1&&typeof pub.bracketView==='string','pilot-room-not-ready');
 need(players.every(p=>p.source==='test'&&/^T\d{3}$/.test(p.testPlayerKey||'')&&!['familyPlayerId','registrationUid','accountUid','playerUid','uid'].some(k=>p[k])&&p.accountLinked!==true),'pilot-roster-not-synthetic');
 need(!matches.some(m=>m.scoreA||m.scoreB||m.log?.length)&&!Object.hasOwn(room,'scoreStorage')&&!Object.hasOwn(room,'bucketMigration'),'pilot-room-not-pristine');
}
function validateConfig(c){
 need(c.enabled===true&&c.productionEnabled===true&&c.privateReadsEnabled===true&&c.automaticPublicProjectionEnabled===true,'pilot-release-not-ready');
 need(c.perCourtStorageEnabled!==true&&c.skipPublicProjectionAsyncEnabled!==true&&c.migrationEnabled!==true&&same(c.productionRooms,EXPECTED)&&Object.keys(c.migrationRooms||{}).length===0,'pilot-config-drift');
}
function makeConfig(c,epoch){validateConfig(c);return {...c,perCourtStorageEnabled:true,migrationEnabled:true,activationStorageSchema:SCHEMA,productionRooms:{...c.productionRooms,[CODE]:epoch},migrationRooms:{[CODE]:epoch}};}
function closeConfig(c,original,epoch,activated){
 need(c.perCourtStorageEnabled===true&&c.migrationEnabled===true&&c.activationStorageSchema===SCHEMA&&c.skipPublicProjectionAsyncEnabled!==true&&same(c.productionRooms,{...EXPECTED,[CODE]:epoch})&&same(c.migrationRooms,{[CODE]:epoch}),'pilot-config-drift');
 const out={...c};for(const key of ['migrationEnabled','activationStorageSchema','migrationRooms',...(activated?[]:['perCourtStorageEnabled','productionRooms'])]){if(Object.hasOwn(original,key))out[key]=original[key];else delete out[key];}return out;
}
async function verifyLiveCompatibility(){
 const token=execFileSync('gcloud',['auth','print-access-token','--quiet'],{encoding:'utf8'}).trim();
 const get=async(url,authorized=false)=>{const r=await fetch(url,{headers:authorized?{Authorization:'Bearer '+token}:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(30000)});need(r.ok,'pilot-live-check-failed');return r;};
 const base='https://firebaserules.googleapis.com/v1/',release=await (await get(base+'projects/bxh-arena/releases/cloud.firestore',true)).json();
 need(release.rulesetName?.startsWith('projects/bxh-arena/rulesets/'),'pilot-rules-project');
 const files=(await (await get(base+release.rulesetName,true)).json()).source?.files;
 need(files?.length===1&&crypto.createHash('sha256').update(files[0].content).digest('hex')==='f966d435e008b52f4fee20fdcaa94455f96eac6785c17039559e3bfc9170af27','pilot-rules-drift');
 const asset=Buffer.from(await (await get('https://arena.bxh.com.tw/modules/scoring/four-court-browser.js?s2pilot='+Date.now())).arrayBuffer());
 need(crypto.createHash('sha256').update(asset).digest('hex')==='b16c06fdf38c9c9cf77534cfde08d75d9ece8c6963f72e5165e7e54d68eb1d73','pilot-frontend-drift');
}
async function run(tokenFile,apply){
 const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore'),{getAuth}=require('firebase-admin/auth');
 const env={...process.env,GCLOUD_PROJECT:PROJECT,GOOGLE_CLOUD_PROJECT:PROJECT,BXH_BUCKET_PROJECT_ID:PROJECT,BXH_BUCKET_RUNTIME_ENABLED:'true',BXH_BUCKET_MIGRATION_ENABLED:'true'};
 checkEnvironment(PROJECT,'production',env);
 const token=readSecure(tokenFile,16384).trim(),app=initializeApp({projectId:PROJECT},'s2-six-court-pilot');
 const db=getFirestore(app),auth=getAuth(app);let journal,original,epoch,configured=false,commitAttempted=false;
 const root=db.doc('tournaments/'+CODE),pub=db.doc('publicTournaments/'+CODE),cfg=db.doc('systemConfig/fourCourtScoreBuckets');
 try{
  const claims=await auth.verifyIdToken(token,true);need(claims.uid&&claims.sub===claims.uid&&claims.aud===PROJECT&&claims.iss==='https://securetoken.google.com/'+PROJECT,'pilot-operator-identity');
  const user=db.doc('users/'+claims.uid),actor=(await user.get()).data();need(actor?.active===true&&actor.isTestAccount!==true&&actor.role==='super_admin','pilot-operator-required');
  await verifyLiveCompatibility();
  const [r,p,c]=await db.getAll(root,pub,cfg);validateRoom(r.data(),p.data());validateConfig(c.data());
  if(!apply)return {room:CODE,identityVerified:true,ready:true,productionWrites:0};
  epoch='s2-pilot-20261129-'+crypto.randomUUID();original=c.data();
  const dir=fs.mkdtempSync(path.join(os.homedir(),'BXH816_S2_pilot_'));fs.chmodSync(dir,0o700);journal=path.join(dir,'journal.json');
  const save=(status,extra={})=>fs.writeFileSync(journal,JSON.stringify({room:CODE,epoch,status,original,...extra},null,2)+'\n',{mode:0o600});
  save('prepared');
  await db.runTransaction(async tx=>{const [a,b,d,u]=await tx.getAll(root,pub,cfg,user);validateRoom(a.data(),b.data());validateConfig(d.data());need(JSON.stringify(d.data())===JSON.stringify(original),'pilot-config-drift');const profile=u.data();need(profile?.active===true&&profile.isTestAccount!==true&&profile.role==='super_admin','pilot-operator-required');tx.set(cfg,makeConfig(d.data(),epoch));});configured=true;save('configured');
  const op=createBucketMigrationOperator({db,auth,projectId:PROJECT,runtime:'production',env});
  const review=await op.preflight({token,action:'activate',code:CODE,epoch});need(review.plan.version===2&&review.plan.storageSchema===SCHEMA&&review.plan.courts===6&&review.plan.buckets===6,'pilot-review-scope');
  save('commit-pending',{review});commitAttempted=true;
  const result=await op.commit({token,review,expectedDigest:review.reviewDigest});need(result.ok&&result.code===CODE&&result.epoch===epoch&&result.buckets===6,'pilot-commit-scope');save('activated',{review,result});
  await db.runTransaction(async tx=>{const [r,c]=await tx.getAll(root,cfg);const m=r.data()?.scoreStorage;need(m?.schema===SCHEMA&&m.epoch===epoch&&m.bucketCount===6,'pilot-verification-failed');tx.set(cfg,closeConfig(c.data(),original,epoch,true));});configured=false;save('complete',{review,result});
  const live=(await root.get()).data().scoreStorage;const liveConfig=(await cfg.get()).data();need(live.schema===SCHEMA&&live.bucketCount===6&&live.epoch===epoch&&liveConfig.migrationEnabled!==true&&liveConfig.skipPublicProjectionAsyncEnabled!==true&&same(liveConfig.productionRooms,{...EXPECTED,[CODE]:epoch}),'pilot-verification-failed');
  return {room:CODE,schema:live.schema,courts:live.courtCount,buckets:live.bucketCount,epoch,migrationClosed:true,asyncPASS:false,existingS1AllowlistPreserved:true,journal};
 }catch(e){
  if(configured&&!commitAttempted){try{await db.runTransaction(async tx=>{const [r,c]=await tx.getAll(root,cfg);need(!Object.hasOwn(r.data(),'scoreStorage'),'pilot-rollback-not-safe');tx.set(cfg,closeConfig(c.data(),original,epoch,false));});configured=false;fs.writeFileSync(journal,JSON.stringify({room:CODE,epoch,status:'preflight-failed-config-restored',original},null,2)+'\n',{mode:0o600});}catch{}}
  if(configured)console.error('Pilot configuration may be active; inspect the local journal and room state before retrying. Journal:',journal);throw e;}finally{await deleteApp(app);}
}
if(require.main===module){const args=process.argv.slice(2);if(args.length<1||args.length>2||args[1]&&args[1]!=='--apply'){console.error('Usage: node operator/BXH816_pilot_activate.cjs PRIVATE_ID_TOKEN_FILE [--apply]');process.exitCode=1;}else run(args[0],args[1]==='--apply').then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error('Pilot stopped:',/^[a-z][a-z0-9-]+$/.test(e.message)?e.message:'inspect local output');process.exitCode=1;});}
module.exports={validateRoom,validateConfig,makeConfig,closeConfig};
