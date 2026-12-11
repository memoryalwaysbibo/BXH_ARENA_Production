'use strict';

const {activeAccount,ownsEvent,effective}=require('./event-staff-core.cjs');
const PAGE_SIZE=5;
// Scope-wide search projects metadata only. Runtime data is read only for the
// individual rooms on the requested page, after authorization and pagination.
const FIELDS=Object.freeze(['name','eventDate','startAt','location','posterUrl','battleMode','teamSize',
 'formatType','ladderMode','testLadderEnabled','ladderPointsAwarded','tournamentPhase','archiveStatus',
 'registrationEnabled','registrationStatus','registrationOpenAt','registrationCloseAt','publishedAt',
 'eventCancelled','capacity','confirmedCount','registeredCount','waitlistEnabled','waitlistCapacity','waitlistCount',
 'updatedAt','createdBy','createdByName','eventAuthority','ownerUid','testMode','createdByRole',
 'partnerOrganizationCode','partnerContractOrderCode','systemClosed','deletionStatus']);
const tidy=(value,max=160)=>String(value??'').slice(0,max);
const norm=value=>String(value??'').normalize('NFKC').trim().toLocaleLowerCase('zh-TW');
function millis(value){
 if(value==null||value==='')return null;
 if(typeof value?.toMillis==='function')return value.toMillis();
 if(typeof value==='object'&&Number.isFinite(value.seconds))return value.seconds*1000;
 const number=Number(value);return Number.isFinite(number)?number:Number.isFinite(Date.parse(value))?Date.parse(value):null;
}
const count=value=>Number.isFinite(Number(value))?Math.max(0,Math.floor(Number(value))):0;
function registrationStatus(d,now){
 const raw=({upcoming:'scheduled',openingSoon:'scheduled',started:'closed'})[d.registrationStatus]||d.registrationStatus;
 if(d.eventCancelled===true||raw==='cancelled')return 'cancelled';
 if(d.systemClosed===true||d.archiveStatus==='completed'||['live','settling','done','cancelled'].includes(d.tournamentPhase))return 'closed';
 if(raw==='draft'||(!raw&&!d.publishedAt))return 'draft';
 if(d.registrationEnabled===false||raw==='closed')return 'closed';
 const close=millis(d.registrationCloseAt),open=millis(d.registrationOpenAt);
 if(close!==null&&now>=close)return 'closed';
 if(open!==null&&now<open)return 'scheduled';
 if(count(d.capacity)>0&&count(d.confirmedCount)>=count(d.capacity))return 'full';
 if(open!==null&&now>=open)return 'open';
 return ['open','full','scheduled'].includes(raw)?raw:'draft';
}
const bucket=status=>status==='scheduled'?'upcoming':['closed','cancelled'].includes(status)?'closed':status==='draft'?'draft':'open';
function project(code,d,now){
 const status=registrationStatus(d,now);
 return {code,name:tidy(d.name),eventDate:tidy(d.eventDate,32),startAt:tidy(d.startAt,32),location:tidy(d.location,240),
  posterUrl:typeof d.posterUrl==='string'&&d.posterUrl.length<=2048&&/^https?:\/\//.test(d.posterUrl)?d.posterUrl:'',
  battleMode:d.battleMode==='team'?'team':'individual',teamSize:Math.max(3,count(d.teamSize)),formatType:tidy(d.formatType,32),
  ladderMode:d.ladderMode==='ranked'?'ranked':'general',testLadderEnabled:d.testLadderEnabled===true,
  ladderPointsAwarded:d.ladderPointsAwarded===true,tournamentPhase:tidy(d.tournamentPhase||'waiting',32),archiveStatus:tidy(d.archiveStatus||'ongoing',32),
  registrationEnabled:d.registrationEnabled===true,registrationStatus:status,registrationBucket:bucket(status),
  capacity:count(d.capacity),confirmedCount:count(d.confirmedCount),registeredCount:count(d.registeredCount),
  waitlistEnabled:d.waitlistEnabled===true,waitlistCapacity:count(d.waitlistCapacity),waitlistCount:count(d.waitlistCount),
  updatedAt:millis(d.updatedAt)||0,createdBy:tidy(d.createdBy,128),createdByName:tidy(d.createdByName),
  eventAuthority:tidy(d.eventAuthority||'official',32),testMode:d.testMode===true,createdByRole:tidy(d.createdByRole,32)};
}
function roomPlayerCount(data){
 let runtime;
 try{runtime=typeof data==='string'?JSON.parse(data):data;}catch{return null;}
 if(!Array.isArray(runtime?.players))return null;
 return runtime.players.filter(player=>player&&typeof player==='object'&&!Array.isArray(player)).length;
}
function managementBucket(row){
 if(row.archiveStatus==='completed'||row.tournamentPhase==='done')return 'done';
 if(['live','settling'].includes(row.tournamentPhase))return 'live';
 return row.registrationBucket==='closed'?'registration_closed':row.registrationBucket;
}
function category(row){
 if(row.registrationStatus==='cancelled'||row.tournamentPhase==='cancelled')return 'cancelled';
 const key=managementBucket(row);
 return key==='upcoming'?'open':key;
}
function orderedCompare(pinCode){return (a,b)=>Number(b.code===pinCode)-Number(a.code===pinCode)
 ||Number(managementBucket(b)==='live')-Number(managementBucket(a)==='live')
 ||(a.eventDate===b.eventDate?a.code.localeCompare(b.code):a.eventDate<b.eventDate?1:-1);}
function compare(a,b){return orderedCompare(null)(a,b);}
const dateKey=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')&&Number.isFinite(Date.parse(value+'T00:00:00+08:00'))?value:null;
const taipeiDay=at=>new Date(at+8*3600000).toISOString().slice(0,10);
function startKey(row){
 if(Number.isFinite(row.startedAt)&&row.startedAt>0)return row.startedAt;
 const date=dateKey(row.eventDate),time=/^\d{2}:\d{2}(:\d{2})?$/.test(row.startAt||'')?row.startAt:'00:00';
 const at=date?Date.parse(date+'T'+time+'+08:00'):NaN;
 return Number.isFinite(at)?at:null;
}
function nullableCompare(a,b,descending=false){
 if(a===null||a===undefined)return b===null||b===undefined?0:1;
 if(b===null||b===undefined)return -1;
 return (a<b?-1:a>b?1:0)*(descending?-1:1);
}
const strokeOrder=new Intl.Collator('zh-TW-u-co-stroke',{numeric:true});
function layoutCompare(status,at,sort='default'){
 if(sort==='stroke')return (a,b)=>strokeOrder.compare(a.name,b.name)||a.code.localeCompare(b.code);
 if(sort==='date_asc'||sort==='date_desc')return (a,b)=>
  nullableCompare(dateKey(a.eventDate),dateKey(b.eventDate),sort==='date_desc')||a.code.localeCompare(b.code);
 const day=taipeiDay(at);
 const group=row=>{
  const k=managementBucket(row),date=dateKey(row.eventDate);
  if(k==='live')return 0;
  if(k==='done'||row.tournamentPhase==='cancelled'||row.registrationStatus==='cancelled')return 3;
  if(k==='draft'||!date)return 4;
  return date>=day?1:2;
 };
 return (a,b)=>{
  let v=0;
  if(status==='all'){
   const ga=group(a),gb=group(b);
   v=ga-gb;
   if(!v)v=ga===0?nullableCompare(startKey(a),startKey(b)):ga===4?nullableCompare(a.createdAt,b.createdAt,true):nullableCompare(dateKey(a.eventDate),dateKey(b.eventDate),ga===3);
  }else if(status==='live')v=nullableCompare(startKey(a),startKey(b));
  else if(status==='draft')v=nullableCompare(a.createdAt,b.createdAt,true);
  else if(status==='upcoming')v=nullableCompare(a.registrationOpenAt,b.registrationOpenAt);
  else v=nullableCompare(dateKey(a.eventDate),dateKey(b.eventDate),status==='done');
  return v||a.code.localeCompare(b.code);
 };
}
function options(data={}){
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('invalid-argument');
 const status=data.status||'open',kind=data.kind||'official',mode=data.mode||'admin';
 if(!['open','upcoming','closed','draft','all','live','done','registration_closed'].includes(status)||!['official','community'].includes(kind)
  ||!['admin','partner_organizer','event_staff'].includes(mode)||typeof(data.search??'')!=='string'||data.search?.length>120)throw Error('invalid-argument');
 if(data.cursor!=null&&(typeof data.cursor!=='string'||data.cursor.length>(data.viewVersion===8?8192:2000)))throw Error('invalid-cursor');
 if(data.pinCode!=null&&(typeof data.pinCode!=='string'||!/^BXH-[A-Z0-9]{6}$/.test(data.pinCode)))throw Error('invalid-argument');
 const version=data.viewVersion==null?null:data.viewVersion;
 if(version!==null&&version!==6&&version!==7&&version!==8)throw Error('invalid-argument');
 const roomType=data.roomType??(version>=6&&kind==='official'?'ranked':null);
 if(roomType!==null&&(version<6||kind!=='official'||!(['ranked','general'].includes(roomType)||version===8&&roomType==='partner')))throw Error('invalid-argument');
 const sort=data.sort??'default';
 if(!['default','stroke','date_asc','date_desc'].includes(sort)||(sort!=='default'&&version!==8))throw Error('invalid-argument');
 return {sort,status,kind,mode,viewVersion:version,roomType,pinCode:data.pinCode||null,search:norm(data.search||''),cursor:data.cursor||null};
}
function partnerGrant(profile,now){
 const g=profile.partnerOrganizer;
 if(!activeAccount(profile)||profile.role!=='player'||g?.status!=='active'||!String(g.organizationId||'').trim())throw Error('permission-denied');
 const start=millis(g.startsAtMs??g.startsAt),expiry=millis(g.expiresAtMs??g.expiresAt);
 if((g.scope==='contract'&&start===null)||(start!==null&&(start<0||start>now))||expiry===null||expiry<=now||expiry<=(start||0))throw Error('permission-denied');
 const order=g.orderCode||g.contractOrderCode||profile.partnerContractOrderCode||null;
 if(g.scope==='contract'&&!order)throw Error('permission-denied');
 return {...g,order};
}
function createSummaryHandler(db,{now=Date.now}={}){return async request=>{
 const uid=request.auth?.uid;if(!uid)throw Error('unauthenticated');
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(uid))throw Error('permission-denied');
 const opt=options(request.data),at=now();
 return db.runTransaction(async tx=>{
  const userSnap=await tx.get(db.doc('users/'+uid));
  if(!userSnap.exists)throw Error('permission-denied');
  const user=userSnap.data();
  if(user.active!==true||user.deleted===true||['deleted','disabled','frozen'].includes(user.accountStatus))throw Error('permission-denied');
  const tester=user.role==='tester'||user.isTestAccount===true;
  const admin=!tester&&['admin','super_admin'].includes(user.role);
  const staff=!tester&&user.role==='staff';
  let grant=null,scope='';let query=db.collection('tournaments');
  if(opt.mode==='partner_organizer'){
   grant=partnerGrant(user,at);scope='partner:'+grant.organizationId+':'+(grant.order||'');
   query=query.where('createdBy','==',uid).where('createdByRole','==','partner_organizer')
    .where('eventAuthority','==','official').where('partnerOrganizationCode','==',grant.organizationId)
    .where('partnerContractOrderCode','==',grant.order);
  }else if(opt.mode==='event_staff'){
   if(!activeAccount(user)||user.role!=='player')throw Error('permission-denied');
   scope='event_staff';query=query.where('eventStaffAssignments.'+uid+'.status','==','accepted');
  }else if(tester){scope='tester';query=query.where('createdBy','==',uid).where('eventAuthority','==','test');}
  else if(admin||staff)scope=user.role;
  else throw Error('permission-denied');
  if(opt.kind==='community'&&!(opt.mode==='admin'&&(admin||staff)))throw Error('permission-denied');
  const ownerProfile=grant?{...user,partnerOrganizer:{...user.partnerOrganizer,orderCode:grant.order}}:user;
  const baseFields=opt.viewVersion>=6?[...FIELDS,'startedAt']:FIELDS;
  const fields=opt.mode==='event_staff'?[...baseFields,'eventStaffAssignments.'+uid]:baseFields;
  const snapshot=await tx.get(query.select(...fields));
  let docs=snapshot.docs.map(doc=>({code:doc.id,data:doc.data(),createdAt:millis(doc.createTime)}));
  if(opt.mode==='event_staff'){
   const parents=new Map();
   for(const creator of [...new Set(docs.map(row=>row.data.createdBy).filter(Boolean))]){
    const parent=await tx.get(db.doc('users/'+creator));parents.set(creator,parent.exists?parent.data():null);
   }
   docs=docs.filter(row=>effective(row.data.eventStaffAssignments?.[uid],{...user,uid},parents.get(row.data.createdBy),row.data,at));
  }
  let rows=docs.filter(({data:d})=>d.deletionStatus!=='deleting'
   &&(opt.kind==='community'?d.eventAuthority==='community':d.eventAuthority!=='community')
   &&(!tester||(d.testMode===true&&d.createdBy===uid&&d.eventAuthority==='test'))
   &&(!grant||ownsEvent(ownerProfile,uid,d,at))).map(({code,data,createdAt})=>({...project(code,data,at),...(opt.viewVersion>=6?{createdAt,startedAt:millis(data.startedAt),registrationOpenAt:millis(data.registrationOpenAt)}:{})}));
  if(opt.viewVersion===8){
   // Ticket rooms store their scheduled start as epoch milliseconds.
   for(const row of rows){
    if(row.eventAuthority!=='ticket'||dateKey(row.eventDate)||!/^\d{13}$/.test(row.startAt))continue;
    const local=new Date(Number(row.startAt)+8*3600000).toISOString();
    row.eventDate=local.slice(0,10);row.startAt=local.slice(11,19);
   }
  }
  rows=rows.filter(row=>row.name.trim()||row.eventDate.trim()||row.location.trim()||row.registrationEnabled
   ||row.confirmedCount||row.waitlistCount||row.tournamentPhase!=='waiting');
  if(opt.roomType)rows=rows.filter(row=>{
   const partner=opt.viewVersion===8&&(row.eventAuthority==='ticket'||/^PTN-/.test(row.code));
   return (partner?'partner':row.ladderMode)===opt.roomType;
  });
  if(opt.search)rows=rows.filter(row=>[row.name,row.code,row.location].some(value=>norm(value).includes(opt.search)));
  const v6=opt.viewVersion>=6, grouped=opt.viewVersion>=7;
  const counts={all:0,open:0,upcoming:0,closed:0,draft:0,live:0,done:0,registration_closed:0};
  for(const row of rows){
   if(grouped){
    const key=category(row);
    if(key!=='draft')counts.all++;
    if(key!=='cancelled')counts[key]++;
   }else{
    counts.all++;counts[row.registrationBucket]++;
    const key=managementBucket(row);
    if(['live','done','registration_closed'].includes(key))counts[key]++;
   }
  }
  const scopeKey=JSON.stringify([uid,scope,opt.mode,opt.kind,opt.status,opt.search,opt.pinCode,...(v6?[opt.viewVersion,opt.roomType]:[]),...(opt.viewVersion===8?[opt.sort]:[])]);
  let cursor=null,sortAt=at;
  if(opt.cursor){
   try{cursor=JSON.parse(Buffer.from(opt.cursor,'base64url').toString('utf8'));}catch{throw Error('invalid-cursor');}
   if(cursor.scope!==scopeKey||typeof cursor.after?.code!=='string'||typeof cursor.after?.eventDate!=='string'
    ||!Number.isFinite(cursor.after?.updatedAt))throw Error('invalid-cursor');
   if(opt.viewVersion===8&&opt.sort==='stroke'&&typeof cursor.after.name!=='string')throw Error('invalid-cursor');
   if(v6){
    if(!Number.isFinite(cursor.sortAt)||cursor.sortAt<0||cursor.sortAt>at||typeof cursor.after.startAt!=='string'||!['createdAt','startedAt','registrationOpenAt'].every(k=>cursor.after[k]===null||Number.isFinite(cursor.after[k])))throw Error('invalid-cursor');
    sortAt=cursor.sortAt;
   }
  }
  // V6 only: sort the authorized filtered universe before slicing, not just a loaded page.
  // A settings-save focus pin is temporary; ordinary last-managed navigation no longer pins.
  const ordering=v6?layoutCompare(opt.status,sortAt,opt.sort):orderedCompare(opt.pinCode);
  const compareRows=v6&&opt.pinCode&&opt.sort==='default'?(a,b)=>Number(b.code===opt.pinCode)-Number(a.code===opt.pinCode)||ordering(a,b):ordering;
  rows=rows.filter(row=>grouped?(opt.status==='all'?category(row)!=='draft':category(row)===opt.status):opt.status==='all'||(['live','done','registration_closed'].includes(opt.status)?managementBucket(row)===opt.status:row.registrationBucket===opt.status)).sort(compareRows);
  if(cursor)rows=rows.filter(row=>compareRows(row,cursor.after)>0);
  const items=rows.slice(0,PAGE_SIZE),hasMore=rows.length>PAGE_SIZE,last=items.at(-1);
  const nextCursor=hasMore?Buffer.from(JSON.stringify({scope:scopeKey,...(v6?{sortAt}:{}),after:{...(opt.sort==='stroke'?{name:last.name}:{}),code:last.code,eventDate:last.eventDate,updatedAt:last.updatedAt,tournamentPhase:last.tournamentPhase,archiveStatus:last.archiveStatus,registrationBucket:last.registrationBucket,...(v6?{startAt:last.startAt,registrationStatus:last.registrationStatus,createdAt:last.createdAt,startedAt:last.startedAt,registrationOpenAt:last.registrationOpenAt}:{})}})).toString('base64url'):null;
  const individualRooms=items.filter(item=>item.battleMode==='individual');
  if(individualRooms.length){
   const refs=individualRooms.map(item=>db.doc('tournaments/'+item.code));
   const rosterSnapshots=await tx.getAll(...refs,{fieldMask:['data']});
   const roomsByCode=new Map(individualRooms.map(item=>[item.code,item]));
   for(const snapshot of rosterSnapshots){
    const occupied=roomPlayerCount(snapshot.data()?.data);
    if(occupied!==null)roomsByCode.get(snapshot.id).confirmedCount=occupied;
   }
  }
  return {ok:true,items,counts,hasMore,nextCursor,pageSize:PAGE_SIZE,asOf:at,...(v6?{viewVersion:opt.viewVersion,roomType:opt.roomType}:{}),...(opt.viewVersion===8?{sort:opt.sort}:{})};
 },{readOnly:true});
};}
module.exports={FIELDS,PAGE_SIZE,registrationStatus,project,compare,createSummaryHandler};
