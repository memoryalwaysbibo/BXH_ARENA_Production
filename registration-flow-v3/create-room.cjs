'use strict';
const {randomBytes,randomUUID,createHash}=require('node:crypto');
const {summary}=require('./hold-core.cjs');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const active=u=>u?.active===true&&!u.deleted&&u.isTestAccount!==true&&u.role==='super_admin'&&!['deleted','disabled','frozen'].includes(u.accountStatus);
function normalizeVenue(value,location){
 if(value==null)return null;
 if(typeof value!=='object'||Array.isArray(value))throw Error('invalid-room-settings');
 const {name='',address='',googleMapsUrl='',navigationEnabled=false}=value;
 if(![name,address,googleMapsUrl].every(x=>typeof x==='string')||typeof navigationEnabled!=='boolean'||
 name.length>160||address.length>160||googleMapsUrl.length>2048)throw Error('invalid-room-settings');
 const n=name.trim(),a=address.trim(),legacyText=[n,a].filter(Boolean).join('｜');
 if(legacyText!==location)throw Error('invalid-room-settings');
 let url='';
 if(googleMapsUrl){
  if(/[\s\u0000-\u001f\u007f\\]/.test(googleMapsUrl)||/%(?:00|0a|0d)/i.test(googleMapsUrl))throw Error('invalid-room-settings');
  let u;try{u=new URL(googleMapsUrl);}catch{throw Error('invalid-room-settings');}
  const host=u.hostname.toLowerCase(),mapsPath=/^\/maps(?:\/|$)/.test(u.pathname);
  if(u.protocol!=='https:'||u.username||u.password||u.port||!(
   (host==='maps.app.goo.gl'&&/^\/[A-Za-z0-9_-]+\/?$/.test(u.pathname))||
   (host==='maps.google.com'&&(u.pathname==='/'||mapsPath))||
   (['www.google.com','google.com','www.google.com.tw','google.com.tw'].includes(host)&&mapsPath)))throw Error('invalid-room-settings');
  url=u.href;
 }
 return {name:n,address:a,googleMapsUrl:url,navigationEnabled:navigationEnabled&&!!(a||url),legacyText};
}
function normalize(d){
 const text=(v,max)=>typeof v==='string'&&v.trim()&&v.trim().length<=max?v.trim():null;
 const name=text(d.name,80),location=text(d.location,160);
 const {capacity,stations,registrationOpenAt,registrationCloseAt,cancellationDeadline,eventDate}=d;
 const startAt=d.startAt??"",registrationVisibility=d.registrationVisibility??"public";
 if(!name||!location||!/^\d{4}-\d{2}-\d{2}$/.test(eventDate||'')||typeof startAt!=='string'||(startAt!==''&&(!/^\d{2}:\d{2}$/.test(startAt)||!Number.isFinite(Date.parse(eventDate+'T'+startAt+'+08:00'))))||!Number.isFinite(Date.parse(eventDate+'T00:00+08:00'))||!['public','private'].includes(registrationVisibility)||!Number.isSafeInteger(capacity)||capacity<1||capacity>192||
 !Number.isSafeInteger(stations)||stations<1||stations>12||
 ![registrationOpenAt,registrationCloseAt,cancellationDeadline].every(x=>Number.isSafeInteger(x)&&x>0)||
 registrationOpenAt>=registrationCloseAt)throw Error('invalid-room-settings');
 const ladderMode=d.ladderMode??'general',formatType=d.formatType??'single',battleMode=d.battleMode??'individual',
 playMode=d.playMode??'standard',bronzeMatch=d.bronzeMatch??(ladderMode==='ranked'&&formatType==='single');
 if(!['general','ranked'].includes(ladderMode)||!['single','double','roundrobin'].includes(formatType)||
 !['individual','team'].includes(battleMode)||!['standard','enchantment'].includes(playMode)||typeof bronzeMatch!=='boolean'||
 (playMode==='enchantment'&&(battleMode!=='individual'||formatType!=='single'||ladderMode!=='general'||bronzeMatch))||
 (bronzeMatch&&formatType!=='single')||(ladderMode==='ranked'&&formatType==='single'&&!bronzeMatch))throw Error('invalid-room-settings');
 const teamSize=battleMode==='team'?d.teamSize:3;
 if(!Number.isSafeInteger(teamSize)||teamSize<3||teamSize>192||capacity*teamSize>192&&battleMode==='team')throw Error('invalid-room-settings');
 const waitlistCapacity=d.waitlistCapacity??0;
 if(!Number.isSafeInteger(waitlistCapacity)||waitlistCapacity<0||waitlistCapacity>192)throw Error('invalid-room-settings');
 const participantNameMode=d.participantNameMode??'realName';
 if(!['realName','gameId'].includes(participantNameMode)||(ladderMode==='ranked'&&participantNameMode!=='realName'))throw Error('invalid-room-settings');
 const registrationFee=d.registrationFee??null,eventDescription=d.eventDescription??'',registrationNotes=d.registrationNotes??'',
 checkin=d.checkin??'',checkinRequired=d.checkinRequired??true,checkinLeadMinutes=d.checkinLeadMinutes??60;
 if((registrationFee!==null&&(!Number.isSafeInteger(registrationFee)||registrationFee<0))||
 ![eventDescription,registrationNotes].every(x=>typeof x==='string'&&x.length<=10000)||
 typeof checkin!=='string'||(checkin!==''&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(checkin))||
 typeof checkinRequired!=='boolean'||![30,60].includes(checkinLeadMinutes))throw Error('invalid-room-settings');
 const venue=normalizeVenue(d.venue,location);
 return {name,location,capacity,stations,registrationOpenAt,registrationCloseAt,cancellationDeadline,eventDate,startAt,
 registrationFee,eventDescription,registrationNotes,checkin,checkinRequired,checkinLeadMinutes,ladderMode,formatType,battleMode,playMode,bronzeMatch,participantNameMode,venue,teamSize,waitlistCapacity,registrationVisibility};
}
function documents({input,code,owner,roomId,now}){
 const ledger={capacity:input.capacity,occupiedCount:0,pendingReviewCount:0,confirmedCount:0,sequence:0,revision:0,...(input.waitlistCapacity?{waitlistCapacity:input.waitlistCapacity,waitlistCount:0}:{})};
 const settings={registrationFee:input.registrationFee,eventDescription:input.eventDescription,registrationNotes:input.registrationNotes,checkin:input.checkin,checkinRequired:input.checkinRequired,checkinLeadMinutes:input.checkinLeadMinutes};
 const competition={participantNameMode:input.participantNameMode,ladderMode:input.ladderMode,formatType:input.formatType,battleMode:input.battleMode,playMode:input.playMode,enchantmentPilot:input.playMode==='enchantment',bronzeMatch:input.bronzeMatch,scoringMode:'standard',teamSize:input.teamSize};
 const common={...settings,...competition,fee:input.registrationFee,checkInAt:input.checkin,...summary(ledger),registrationFlowVersion:3,registrationSummaryRevision:0,
 name:input.name,location:input.location,eventDate:input.eventDate,startAt:input.startAt,eventAuthority:'official',tournamentPhase:'waiting',archiveStatus:'ongoing',visibility:'private',
 registrationVisibility:'private',publishedAt:null,registrationEnabled:false,registrationStatus:'draft',
 registrationOpenAt:input.registrationOpenAt,registrationCloseAt:input.registrationCloseAt,cancellationDeadline:input.cancellationDeadline,
 waitlistEnabled:input.waitlistCapacity>0,waitlistCapacity:input.waitlistCapacity,waitlistCount:0,createdAt:now,updatedAt:now};
 const meta={...settings,...competition,format:({single:'單淘汰賽',double:'雙敗制',roundrobin:'單循環賽'})[input.formatType],registrationFlowVersion:3,name:input.name,location:input.location,date:input.eventDate,startTime:input.startAt,stations:input.stations,eventAuthority:'official',registrationCapacity:input.capacity,waitlistEnabled:input.waitlistCapacity>0,waitlistCapacity:input.waitlistCapacity,registrationEnabled:false,
 registrationStatus:'draft',registrationOpenAt:input.registrationOpenAt,registrationCloseAt:input.registrationCloseAt,
 cancellationDeadline:input.cancellationDeadline,registrationVisibility:'private'};
 const state={...(input.venue?{eventInfo:{schemaVersion:2,venue:input.venue}}:{}),registrationFlowVersion:3,id:roomId,cloudCode:code,meta,archiveStatus:'ongoing',players:[],waitlistPlayers:[],matches:[],teams:[],
 bracketSize:0,registrationRosterRevision:0,updatedAt:now};
 return {ledger,privateRoom:{...common,registrationV3PublishVisibility:input.registrationVisibility??'public',ownerUid:owner,createdBy:owner,createdByRole:'super_admin',assignedStaffUids:[],
  data:JSON.stringify({...state,ownerUid:owner,createdBy:owner})},publicRoom:{...common,bracketView:JSON.stringify(state)}};
}
const battleModeDefault=input=>input.battleMode==='individual';
function createRoomHandler({db,clock=Date.now,newCode=()=> 'BXH-'+randomBytes(3).toString('hex').toUpperCase(),newId=randomUUID}){
 return async request=>{
  const uid=request.auth?.uid,d=request.data||{};
  if(typeof uid!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(uid))throw Error('auth-required');
  if(!request.app)throw Error('app-check-required');
  if(typeof d.operationId!=='string'||! /^[A-Za-z0-9_-]{8,100}$/.test(d.operationId))throw Error('invalid-operation');
  const input=normalize(d),fingerprint=hash(input),code=newCode(),roomId=newId();
  const {registrationVisibility,...visibilityInput}=input;
  const visibilityFingerprint=registrationVisibility==='public'?hash(visibilityInput):null;
  const {waitlistCapacity,...teamInput}=visibilityInput;
  const teamFingerprint=registrationVisibility==='public'&&waitlistCapacity===0?hash(teamInput):null;
  const {teamSize,...venueInput}=teamInput;
  const venueFingerprint=registrationVisibility==='public'&&waitlistCapacity===0&&battleModeDefault(venueInput)?hash(venueInput):null;
  const {venue,...nameInput}=venueInput;
  const nameFingerprint=registrationVisibility==='public'&&waitlistCapacity===0&&venue===null&&battleModeDefault(venueInput)?hash(nameInput):null;
  const {participantNameMode,...competitionInput}=nameInput;
  const defaultName=registrationVisibility==='public'&&waitlistCapacity===0&&battleModeDefault(venueInput)&&venue===null&&participantNameMode==='realName';
  const competitionFingerprint=defaultName?hash(competitionInput):null;
  const {ladderMode,formatType,battleMode,playMode,bronzeMatch,...previousInput}=competitionInput;
  const defaultCompetition=defaultName&&ladderMode==='general'&&formatType==='single'&&battleMode==='individual'&&playMode==='standard'&&!bronzeMatch;
  const previousFingerprint=defaultCompetition?hash(previousInput):null;
  const {registrationFee,eventDescription,registrationNotes,checkin,checkinRequired,checkinLeadMinutes,...legacyInput}=previousInput;
  const legacyFingerprint=defaultCompetition&&registrationFee===null&&!eventDescription&&!registrationNotes&&!checkin&&checkinRequired&&checkinLeadMinutes===60?hash(legacyInput):null;
  if(!/^BXH-[A-Z0-9]{6}$/.test(code))throw Error('invalid-code');
  const op=db.doc('registrationV3RoomCreateOperations/'+hash([uid,d.operationId]));
  return db.runTransaction(async tx=>{
   const [actor,prior]=await tx.getAll(db.doc('users/'+uid),op);
   if(!active(actor.data()))throw Error('super-admin-required');
   if(prior.exists){
    if(prior.data().fingerprint!==fingerprint&&prior.data().fingerprint!==legacyFingerprint&&prior.data().fingerprint!==previousFingerprint&&prior.data().fingerprint!==competitionFingerprint&&prior.data().fingerprint!==nameFingerprint&&prior.data().fingerprint!==venueFingerprint&&prior.data().fingerprint!==teamFingerprint&&prior.data().fingerprint!==visibilityFingerprint)throw Error('operation-conflict');
    return {...prior.data().result,replayed:true};
   }
   const room=db.doc('tournaments/'+code),pub=db.doc('publicTournaments/'+code),ledger=room.collection('registrationV3State').doc('ledger');
   const existing=await tx.getAll(room,pub,ledger);
   if(existing.some(s=>s.exists))throw Error('room-code-conflict');
   const now=clock();
   if(input.registrationCloseAt<=now)throw Error('invalid-room-settings');
   const docs=documents({input,code,owner:uid,roomId,now});
   const result={ok:true,code,roomId,registrationFlowVersion:3};
   tx.create(room,docs.privateRoom);tx.create(pub,docs.publicRoom);tx.create(ledger,docs.ledger);
   tx.create(op,{fingerprint,result,createdAt:now});
   return result;
  });
 };
}
module.exports={createRoomHandler,documents,normalize};
