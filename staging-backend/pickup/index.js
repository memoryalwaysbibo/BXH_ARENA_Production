'use strict';
const functions = require('@google-cloud/functions-framework');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const { advancePickup } = require('./advance-pickup.cjs');
const { randomBytes,createHash }=require('node:crypto');
const QRCode=require('qrcode');

const digest=value=>createHash('sha256').update(value).digest('hex');
const PROJECT = 'bxh-arena-staging';
const STAFF = 'jPW0u3ymvIgJi6hZ1nsKmgRfEvt1';
const buyerAuth = getAuth(initializeApp({projectId:'bxh-arena'}));
const staging = initializeApp({projectId:PROJECT}, 'staging');
const staffAuth = getAuth(staging);
const db = getFirestore(staging);
const baseCatalog = [
 {
  "sku": "BX-09",
  "name": "戰鬥陀螺X通行證",
  "price": 295
 },
 {
  "sku": "BX-10",
  "name": "極限衝擊戰鬥盤（BX 版）",
  "price": 350
 },
 {
  "sku": "BX-18",
  "name": "X旋風發射器",
  "price": 495
 },
 {
  "sku": "BX-20",
  "name": "蒼龍利刃改造組",
  "price": 295
 },
 {
  "sku": "BX-23",
  "name": "鳳凰飛翼 豪華組",
  "price": 350
 },
 {
  "sku": "BX-25",
  "name": "戰鬥陀螺X專業收納包",
  "price": 495
 },
 {
  "sku": "BX-28",
  "name": "旋風發射器 白",
  "price": 295
 },
 {
  "sku": "BX-33",
  "name": "咆戰猛虎",
  "price": 350
 },
 {
  "sku": "BX-34",
  "name": "蒼穹龍騎士",
  "price": 495
 },
 {
  "sku": "BX-35",
  "name": "隨機強化組 Vol.04",
  "price": 295
 },
 {
  "sku": "BX-51",
  "name": "旋風發射器 黑綠",
  "price": 350
 },
 {
  "sku": "BX-52",
  "name": "輝耀龍騎士",
  "price": 495
 },
 {
  "sku": "BX-56",
  "name": "左迴發射器",
  "price": 295
 },
 {
  "sku": "BX-57",
  "name": "3V3對戰收納盒（新色）",
  "price": 350
 },
 {
  "sku": "CX-00",
  "name": "新世紀福音戰士改造組",
  "price": 495
 },
 {
  "sku": "CX-05",
  "name": "隨機強化組 Vol.6",
  "price": 295
 },
 {
  "sku": "CX-07",
  "name": "天馬爆擊",
  "price": 350
 },
 {
  "sku": "CX-08",
  "name": "隨機強化組 Vol.7",
  "price": 495
 },
 {
  "sku": "CX-11",
  "name": "帝王威能",
  "price": 295
 },
 {
  "sku": "CX-13",
  "name": "龍王閃擊",
  "price": 350
 },
 {
  "sku": "CX-15",
  "name": "邪神狂怒",
  "price": 495
 },
 {
  "sku": "CX-16",
  "name": "極限衝擊對戰組C",
  "price": 295
 },
 {
  "sku": "CX-17",
  "name": "隨機強化組 Vol.10",
  "price": 350
 },
 {
  "sku": "CX-18",
  "name": "腕龍鞭打 隨機強化組",
  "price": 495
 },
 {
  "sku": "CX-19",
  "name": "鯊魚裂甲",
  "price": 295
 },
 {
  "sku": "UX-01",
  "name": "蒼龍爆刃",
  "price": 350
 },
 {
  "sku": "UX-03",
  "name": "魔導神杖",
  "price": 495
 },
 {
  "sku": "UX-04",
  "name": "極限衝擊戰鬥盤（UX 版）",
  "price": 295
 },
 {
  "sku": "UX-06",
  "name": "雄獅巔峰",
  "price": 350
 },
 {
  "sku": "UX-08",
  "name": "霜輝銀狼",
  "price": 495
 },
 {
  "sku": "UX-09",
  "name": "武士皇劍 豪華組",
  "price": 295
 },
 {
  "sku": "UX-10",
  "name": "騎士圓甲改造組",
  "price": 350
 },
 {
  "sku": "UX-11",
  "name": "衝擊龍神 豪華組",
  "price": 495
 },
 {
  "sku": "UX-13",
  "name": "魔像奇岩",
  "price": 295
 },
 {
  "sku": "UX-15",
  "name": "鮫鯊狂鱗改造組",
  "price": 350
 },
 {
  "sku": "UX-16",
  "name": "時鐘幻象 隨機強化組",
  "price": 495
 },
 {
  "sku": "UX-17",
  "name": "隕星龍騎士 3-70J",
  "price": 295
 },
 {
  "sku": "UX-18",
  "name": "古屍詛咒",
  "price": 350
 },
 {
  "sku": "UX-19",
  "name": "子彈獅鷲H",
  "price": 495
 },
 {
  "sku": "UX-20",
  "name": "榮耀武神LF",
  "price": 295
 },
 {
  "sku": "UX-21",
  "name": "惡魔冥界改造組",
  "price": 350
 }
];

const openingStock = sku => sku==='BX-10'?20:0;
const stockRef = sku => db.collection('bxhTestStock').doc(sku);
const orders = db.collection('bxhTestOrders');
// v1.4 batch accounting from Sites source f39d102f, used for physical movements.
function incoming(p,qty,date,lot,cost=null){let x=p.lots.find(l=>l.date===date&&l.lot===lot&&l.cost===cost);if(x)x.qty+=qty;else p.lots.push({date,lot,qty,cost});p.stock+=qty}
function outgoing(p,qty){if(p.stock<qty)throw Error('庫存不足');let n=qty,total=0,known=true,used=[];p.lots.sort((a,b)=>a.date.localeCompare(b.date));for(let l of p.lots){let t=Math.min(n,l.qty);if(t){used.push({date:l.date,lot:l.lot,qty:t,cost:l.cost??null});if(l.cost==null)known=false;else total+=t*l.cost}l.qty-=t;n-=t;if(n===0)break}if(n!==0)throw Error('批次庫存不一致');p.lots=p.lots.filter(l=>l.qty>0);p.stock-=qty;return {cost:known?round(total):null,used}}
function round(n){return Math.round((n+Number.EPSILON)*100)/100}

function profileInput(body){
 const bad=()=>{throw Error('invalid-argument')};
 if(!body||typeof body!=='object'||Array.isArray(body)||!Number.isSafeInteger(body.revision)||body.revision<0||Object.keys(body).some(k=>!['revision','name','birthday','phone','address'].includes(k)))bad();
 function field(key,max){
  const v=body[key];
  if(typeof v!=='string'||v.length>max||/[\x00-\x1f\x7f]/.test(v))bad();
  return v.trim()
 }
 const name=field('name',50),birthday=field('birthday',10),phone=field('phone',32),address=field('address',200);
 if(!name)bad();
 if(birthday){
  const d=new Date(birthday),today=new Date(Date.now()+28800000).toISOString().slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(birthday)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==birthday||birthday>today||birthday<'1900-01-01')bad()
 }
 if(phone&&(!/^\+?[0-9() .-]+$/.test(phone)||!/^\d{6,15}$/.test(phone.replace(/\D/g,''))))bad();
 return {name,birthday,phone,address}
}
async function ownStaffProfile(req,res,token){
 const mode=req.query.staffProfile;
 if(!['self','label'].includes(mode)||(mode==='label'&&req.method!=='GET'))return res.sendStatus(400);
 const ref=db.collection('bxhTestStaffProfiles').doc(token.uid);
 if(req.method==='GET'){
  const snap=await ref.get();
  const name=snap.get('name')||token.name||operatorInfo(token.uid).split(' · ').at(-1);
  if(mode==='label')return res.json({staffProfile:'B17',name});
  return res.json({staffProfile:'B17',name,birthday:snap.get('birthday')||'',phone:snap.get('phone')||'',address:snap.get('address')||'',revision:snap.get('revision')??0})
 }
 const fields=profileInput(req.body);
 const result=await db.runTransaction(async tx=>{
  const snap=await tx.get(ref),revision=snap.get('revision')??0;
  if(revision!==req.body.revision){
   if(revision===req.body.revision+1&&Object.keys(fields).every(k=>snap.get(k)===fields[k]))return revision;
   return null
  }
  tx.set(ref,{...fields,revision:revision+1,updatedAt:new Date(),updatedBy:token.uid});
  return revision+1
 });
 if(result===null)return res.status(409).json({error:'profile-stale'});
 return res.json({staffProfile:'B17',...fields,revision:result})
}
function operatorInfo(id){
 if(!id)return '未記錄';
 return id===STAFF?'S001 · 測試店員':'舊帳號 · '+digest(id).slice(0,10)
}
function reportRange(day,period){
 if(typeof day!=='string'||!/^20\d\d-\d\d-\d\d$/.test(day)||!['day','week','month'].includes(period))throw Error('invalid-argument');
 const d=new Date(day);
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==day)throw Error('invalid-argument');
 if(period==='week')d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
 if(period==='month')d.setUTCDate(1);
 const from=d.toISOString().slice(0,10),start=new Date(+d-28800000);
 if(period==='month')d.setUTCMonth(d.getUTCMonth()+1);else d.setUTCDate(d.getUTCDate()+(period==='week'?7:1));
 return {from,to:new Date(+d-86400000).toISOString().slice(0,10),start,end:new Date(+d-28800000)}
}
function rollup(entries){
 const total={paid:0,bills:0,inQty:0,outQty:0,cost:0,unknown:0,delta:0};
 for(const e of entries){
  if(e.kind==='收款'){total.paid+=e.cents;total.bills++}
  if(e.kind==='入庫'){total.inQty+=e.qty;if(e.cents===null)total.unknown+=e.qty;else total.cost+=e.cents}
  if(e.kind==='出庫')total.outQty+=e.qty;
  if(e.kind==='盤點')total.delta+=e.qty
 }
 return total
}
async function staffReport(day,period,productsBySku){
 const {from,to,start,end}=reportRange(day,period);
 const range=(ref,f)=>ref.where(f,'>=',start).where(f,'<',end);
 return db.runTransaction(async tx=>{
  const [paid,...stocks]=await Promise.all([tx.get(range(orders,'paidAt')), ...Array.from(productsBySku.keys(),sku=>tx.get(range(stockRef(sku).collection('movements'),'at')))]);
  const entries=[];
  for(const doc of paid.docs){
   const o=doc.data();
   if(o.buyerUid!==process.env.BXH_TEST_UID||o.phase!=='done')continue;
   if(!Number.isFinite(o.paidAmount))throw Error('failed-precondition');
   entries.push({kind:'收款',at:o.paidAt.toMillis(),staff:operatorInfo(o.receivedBy||o.updatedBy),ref:doc.id,detail:(doc.id.startsWith('POS-')?'現場':'取件')+' · '+o.method,cents:Math.round(o.paidAmount*100)})
  }
  for(const stock of stocks)for(const doc of stock.docs){
   const m=doc.data(),incoming=m.type==='入庫',count=m.type==='盤點';
   if(!incoming&&!count&&!['現場銷售','交件出庫'].includes(m.type))continue;
   entries.push({kind:incoming?'入庫':count?'盤點':'出庫',at:m.at.toMillis(),staff:operatorInfo(m.actorUid),ref:m.orderId||m.lot||doc.id,detail:m.sku+' · '+m.type,qty:count?m.delta:m.qty,cents:incoming&&Number.isFinite(m.cost)?Math.round(m.cost*100)*m.qty:null})
  }
  entries.sort((a,b)=>b.at-a.at);
  return {from,to,entries,total:rollup(entries),byStaff:Array.from(new Set(entries.map(e=>e.staff)),staff=>({staff,...rollup(entries.filter(e=>e.staff===staff))}))}
 },{readOnly:true})
}
async function lastReceiptCost(tx,stock){
 const doc=await tx.get(stock);
 if(doc.get('lastReceiptCost')!=null)return doc.get('lastReceiptCost');
 // Older receipts, including lots already sold through. Use posting order, not backdated lot dates.
 const rows=await tx.get(stock.collection('movements').where('type','==','入庫').select('at','cost'));
 let last=null,time=-Infinity;
 for(const row of rows.docs){
  const cost=row.get('cost'),stamp=row.get('at')?.toMillis?.()??0;
  if(Number.isFinite(cost)&&cost>=0&&stamp>=time){time=stamp;last=cost}
 }
 if(last!==null)return last;
 const lots=doc.get('lots')||[];
 return lots.filter(l=>Number.isFinite(l.cost)&&l.cost>=0).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.cost??null
}
function stockBoardSummary(selected,selectedState,docs,ordersList,catalog){
 const bySku=new Map(docs.map(d=>[d.id,d]));
 const held=new Map();
 for(const order of ordersList){
  if(!['cashHeld','cashReady'].includes(order.get('phase')))continue;
  for(const item of order.get('items'))held.set(item.sku,(held.get(item.sku)||0)+item.qty)
 }
 return catalog.map(({sku})=>{
  const doc=bySku.get(sku);
  const available=sku===selected?selectedState.available:doc?doc.get('available'):openingStock(sku);
  const onHand=sku===selected?selectedState.stock:doc?.get('onHand')??(available+(held.get(sku)||0));
  if(!Number.isSafeInteger(available)||!Number.isSafeInteger(onHand)||onHand<available||available<0)throw Error('failed-precondition');
  return {sku,onHand,available}
 })
}
async function warehouseState(tx,sku){
 const stock=stockRef(sku),initialStock=openingStock(sku);
 const doc=await tx.get(stock);
 const available=doc.exists?doc.get('available'):initialStock;
 if(doc.exists && Array.isArray(doc.get('lots')))return {stock:doc.get('onHand'),lots:doc.get('lots'),available};
 if(!doc.exists && sku!=='BX-10')return {stock:0,lots:[],available:0};
 const open=await tx.get(orders.where('buyerUid','==',process.env.BXH_TEST_UID));
 const reserved=open.docs.filter(d=>['cashHeld','cashReady'].includes(d.get('phase'))).reduce((n,d)=>n+d.get('items').filter(i=>i.sku===sku).reduce((v,i)=>v+i.qty,0),0);
 const onHand=available+reserved;
 return {stock:onHand,available,lots:onHand?[{date:'0001-01-01',lot:'測試期初',qty:onHand,cost:null}]:[]}
}
function countVersion(w){return digest(JSON.stringify([w.stock,w.available,w.lots.map(l=>[l.date,l.lot,l.qty,l.cost??null])]))}
function persistWarehouse(tx,w,stock){
 tx.set(stock,{onHand:w.stock,lots:w.lots,available:w.available},{merge:true})
}
const profile = {fixture:true,points:4,purchases:[{orderId:'TEST-001',paidCents:40250,earnedPoints:4}]};

const pickupRewardId = 'CART-e64209e8-0a0e-4fd8-ad62-0b1911a89240';
const initialActivity = 5000;
function exchangeAccount(uid) {
 return db.collection('bxhTestMembers').doc(uid).collection('simulation').doc('activityExchangeV1');
}
async function exchange(uid, amount, key) {
 if (!Number.isSafeInteger(amount) || amount < 50 || amount > initialActivity || amount % 50 ||
     typeof key !== 'string' || !/^[a-f0-9-]{36}$/i.test(key)) throw Error('invalid-argument');
 const account = exchangeAccount(uid), receipt = account.collection('receipts').doc(key);
 await db.runTransaction(async tx => {
  const [balance, prior] = await tx.getAll(account,receipt);
  if (prior.exists) {
   if (prior.get('spent') !== amount) throw Error('conflict');
   return;
  }
  const remaining = balance.exists ? balance.get('remaining') : initialActivity;
  if (remaining < amount) throw Error('insufficient-activity');
  const earned = amount / 50;
  tx.set(account,{remaining:remaining-amount, credited:(balance.exists?balance.get('credited'):0)+earned});
  tx.create(receipt,{spent:amount,earned,at:new Date()});
 });
}
function spendingRef(uid){return db.collection('bxhTestMembers').doc(uid).collection('simulation').doc('checkoutRedemptions')}
function ledger(uid) {
 return db.collection('bxhTestMembers').doc(uid).collection('rewardLedger');
}
function creditCash(tx, reward, orderId, paidAmount) {
 const paidCents = Math.round(paidAmount * 100);
 if (!Number.isSafeInteger(paidCents) || paidCents < 0) throw Error('invalid-amount');
 tx.create(reward,{orderId,paidCents,earnedPoints:Math.floor(paidCents/10000),creditedAt:new Date()});
}
function earnedTotal(snapshot) {
 return snapshot.docs.reduce((sum,doc)=>sum+doc.get('earnedPoints'),0);
}
function availablePoints(rewards,exchange,spending){
 return profile.points+earnedTotal(rewards)+(exchange.get('credited')||0)-(spending.get('spent')||0)
}
async function checkoutPoints(uid){
 return availablePoints(...await Promise.all([ledger(uid).get(),exchangeAccount(uid).get(),spendingRef(uid).get()]))
}
function matchesDiscountedPickup(o,uid){
 return o.buyerUid===uid && o.method==='現金' && o.phase==='done' && o.paidAt && o.deliveredAt &&
  o.grossAmount===350 && o.redeemedPoints===10 && o.amount===340 && o.paidAmount===340
}
async function reconcilePickup(uid){
 const marker=db.collection('bxhTestMembers').doc(uid).collection('migrations').doc('firstDiscountedPickup340');
 await db.runTransaction(async tx=>{
  const flag=await tx.get(marker);
  if(flag.exists)return;
  const [owned,credited]=await Promise.all([tx.get(orders.where('buyerUid','==',uid)),tx.get(ledger(uid))]);
  const recorded=new Set(credited.docs.map(d=>d.id));
  const eligible=owned.docs.filter(d=>matchesDiscountedPickup(d.data(),uid)&&!recorded.has(d.id));
  const legacy=owned.docs.find(d=>d.id===pickupRewardId && d.get('method')==='現金' && d.get('phase')==='done' && d.get('paidAt') && d.get('deliveredAt') && d.get('paidAmount')===350);
  const target=eligible.length===1?eligible[0]:null;
  let verified=false;
  if(target){
   const [payment,redemption]=await tx.getAll(target.ref.collection('events').doc('done'),spendingRef(uid).collection('receipts').doc(target.id));
   verified=payment.get('amount')===340 && payment.get('method')==='現金' && payment.get('phase')==='done' && redemption.get('points')===10 && redemption.get('orderId')===target.id;
  }
  if(legacy&&!recorded.has(legacy.id))creditCash(tx,ledger(uid).doc(legacy.id),legacy.id,350);
  if(verified){
   creditCash(tx,ledger(uid).doc(target.id),target.id,340);
   tx.create(marker,{orderId:target.id,at:new Date()})
  }
 })
}
async function memberProfile(uid) {
 await reconcilePickup(uid);
 const rewards=await ledger(uid).get();
 const rewardEntries=rewards.docs.map(d=>({orderId:d.id,paidCents:d.get('paidCents'),earnedPoints:d.get('earnedPoints')}));
 const account = exchangeAccount(uid);
 const [balance, receipts] = await Promise.all([account.get(),account.collection('receipts').orderBy('at','desc').limit(20).get()]);
 const credited = balance.exists ? balance.get('credited') : 0;
 const spent=(await spendingRef(uid).get()).get('spent')||0;
 return { ...profile, points:profile.points+earnedTotal(rewards)+credited-spent,rewardEntries,
  exchange:{remaining:balance.exists?balance.get('remaining'):initialActivity,receipts:receipts.docs.map(d=>({spent:d.get('spent'),earned:d.get('earned')}))} };
}

async function bindingState(tx,sku,stockDoc){
 const value=stockDoc.get('barcode');
 const links=await tx.get(db.collection('bxhTestProductBarcodes').where('sku','==',sku).limit(2));
 if((value===undefined||value===null||value==='')&&links.empty)return {state:'unbound'};
 if(typeof value!=='string'||!value||links.size!==1||links.docs[0].id!==digest(value)||links.docs[0].get('barcode')!==value)return {state:'mismatch'};
 return {state:'bound',barcode:value}
}
const extraCatalog=db.collection('bxhTestCatalog').doc('staffProducts');
function staffCatalog(snap){
 const extra=snap.get('items')||[];
 return baseCatalog.concat(extra).sort((a,b)=>a.sku.localeCompare(b.sku,'en',{numeric:true}))
}
async function createProduct(body,uid){
 const {sku,name,price,barcode='',description='',key}=body||{};
 const valid=(v,n)=>typeof v==='string'&&v===v.trim()&&v.length<=n&&!/[\x00-\x1f\x7f]/.test(v);
 if(!valid(sku,24)||!/^(BX|UX|CX)-[0-9]{2,4}(?:-[A-Z0-9]+)*$/.test(sku)||!valid(name,80)||!name||
    !Number.isFinite(price)||price<=0||price>10000000||round(price)!==price||
    !valid(description,300)||!valid(barcode,160)||barcode.startsWith('BXH1:')||(barcode&&body.confirmBinding!==true)||
    !valid(key,36)||!(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)))throw Error('invalid-argument');
 const item={sku,name,price,description},stock=stockRef(sku),log=db.collection('bxhTestProductCreates').doc(key);
 const links=db.collection('bxhTestProductBarcodes'),mapping=barcode?links.doc(digest(barcode)):null;
 const signature=digest(JSON.stringify([sku,name,price,description,barcode]));
 await db.runTransaction(async tx=>{
  const [event,inventory,index]=await tx.getAll(log,stock,extraCatalog);
  if(event.exists){
   if(event.get('signature')!==signature||event.get('actorUid')!==uid)throw Error('conflict');
   return
  }
  if(inventory.exists||staffCatalog(index).some(p=>p.sku===sku))throw Error('sku-exists');
  const prior=await tx.get(links.where('sku','==',sku).limit(1));
  if(!prior.empty||(mapping&&(await tx.get(mapping)).exists))throw Error('barcode-conflict');
  const at=new Date();
  tx.set(extraCatalog,{items:[...(index.get('items')||[]),item]},{merge:true});
  tx.create(stock,{onHand:0,available:0,lots:[],...(mapping?{barcode}:{})});
  if(mapping)tx.create(mapping,{sku,barcode,actorUid:uid,at});
  tx.create(log,{...item,barcode,signature,actorUid:uid,at})
 });
 return {sku,key}
}
// B24: isolated test profile keyed by the verified ARENA player, never by an input UID.
const profileFields={realName:50,gameId:32,phone:10,birthDate:10,gender:6,region:32,address:160};
function testProfileRef(uid){
 return db.collection('bxhTestMembers').doc(uid).collection('simulation').doc('arenaProfileV1')
}
function testProfile(snap){
 const data=snap.data()||{};
 const fields=Object.fromEntries(Object.keys(profileFields).map(k=>[k,data[k]||'']));
 fields.phone=fields.phone||'0900000000';
 return {fields,revision:data.revision||0}
}
function profileSummary(fields){
 return {name:fields.gameId||fields.realName||'測試會員 01',masked:'09•• ••• '+fields.phone.slice(-3)}
}
function profilePatch(patch){
 const bad=()=>{throw Error('invalid-argument')};
 if(!patch||typeof patch!=='object'||Array.isArray(patch)||!Object.keys(patch).length)bad();
 const out={};
 for(const [k,v] of Object.entries(patch)){
  if(!Object.hasOwn(profileFields,k)||typeof v!=='string'||!v.trim()||v.length>profileFields[k]||/[\x00-\x1f\x7f]/.test(v))bad();
  const value=v.trim();
  if(k==='phone'&&!/^090000\d{4}$/.test(value))bad();
  if(k==='gender'&&!['female','male','other'].includes(value))bad();
  if(k==='birthDate'&&(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<'1900-01-01'||value>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date())||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value))bad();
  out[k]=value
 }
 return out
}
async function sharedMember(req,res,actor,staff){
 const buyer=process.env.BXH_TEST_UID;
 if(!buyer||req.method!=='POST')return res.sendStatus(403);
 const b=req.body||{}, write=b.action==='saveProfile';
 if(!['readProfile','saveProfile'].includes(b.action)||Object.keys(b).some(k=>!['action','grant','revision','patch','consent','view'].includes(k)))return res.sendStatus(400);
 if(staff&&(!/^[a-f0-9]{48}$/.test(b.grant||'')||typeof b.grant!=='string'))return res.sendStatus(403);
 if(!staff&&actor!==buyer)return res.sendStatus(403);
 const changes=write?profilePatch(b.patch):{};
 const ref=testProfileRef(buyer);
 const result=await db.runTransaction(async tx=>{
  if(staff){
   const g=await tx.get(db.collection('bxhTestPosSessions').doc(digest(b.grant)));
   if(!g.exists||g.get('staff')!==actor||g.get('buyer')!==buyer||g.get('orderId')||!(g.get('expires')>Date.now()))throw Error('invalid-code')
  }
  const {fields,revision}=testProfile(await tx.get(ref));
  let version=revision;
  if(write){
   if(b.revision!==revision)throw Error('conflict');
   if(staff&&(b.consent!==true||Object.keys(changes).some(k=>fields[k]||k==='phone')))throw Error('permission-denied');
   const patch={...changes},at=new Date();
   if(patch.realName)Object.assign(patch,{realNameVerified:false,realNameVerifiedAt:null,realNameVerifiedBy:null,profileCompleted:true});
   if(patch.gameId)patch.nickname=patch.gameId;
   if(patch.gameId||patch.realName)patch.displayName=patch.gameId||fields.gameId||patch.realName;
   if(patch.phone)patch.phoneVerified=false;
   version++;
   tx.set(ref,{...patch,revision:version,updatedAt:at.getTime()},{merge:true});
   tx.create(ref.collection('audit').doc(String(version)),{actor,at,fields:Object.keys(changes),role:staff?'staff':'player',source:staff?'pos':b.view==='arena'?'arena-preview':'shop',consent:staff});
   Object.assign(fields,changes)
  }
  const missing=Object.keys(fields).filter(k=>!fields[k]);
  return {profile:'B24',revision:version,missing,...profileSummary(fields),fields:staff?Object.fromEntries(missing.map(k=>[k,''])):fields}
 });
 return res.json(result)
}

functions.http('member', async (req,res)=>{
 res.set('Cache-Control','private, no-store');
 if(req.method==='GET'&&req.query.asset==='scanner')return res.type('application/javascript').sendFile(require.resolve('jsqr'));
 if(req.method==='GET'&&req.query.asset==='product-scanner')return res.type('application/javascript').sendFile(require('node:path').join(__dirname,'product-scanner.js'));
 if(req.method==='GET'&&req.query.asset==='barcode-version')return res.json({version:'barcode-2',validation:'B4',pos:'P1',cards:'D1',binding:'B12',autoLot:'B13',receiptCost:'B14',reports:'B15',staffProfile:'B17',stockBoard:'B18',memberProfile:'B24',createProduct:'B19'});
 const cloud=req.query.flow==='pickup';
 const conversion=req.query.flow==='exchange';
 const staff=cloud && req.query.role==='staff';
 if(req.method!=='GET' && !((cloud||conversion) && req.method==='POST'))return res.sendStatus(405);
 const uid=staff?STAFF:process.env.BXH_TEST_UID;
 if(!uid)return res.sendStatus(503);
 const bearer=/^Bearer (\S+)$/.exec(req.get('Authorization')||'');
 if(!bearer)return res.sendStatus(401);
 let token;
 try{token=await (staff?staffAuth:buyerAuth).verifyIdToken(bearer[1])}catch{return res.sendStatus(401)}
 if(token.uid!==uid)return res.sendStatus(403);
 try{
  if(cloud&&req.query.operation==='memberProfile')return await sharedMember(req,res,token.uid,staff);
  if(req.query.staffProfile!==undefined){
   if(!staff)return res.sendStatus(403);
   return await ownStaffProfile(req,res,token)
  }
  if(conversion && req.method==='POST')await exchange(uid,req.body?.amount,req.body?.key);
  if(!cloud)return res.json(await memberProfile(uid));
  if(req.query.operation==='createProduct'){
   if(!staff||req.method!=='POST')return res.sendStatus(403);
   return res.json(await createProduct(req.body,token.uid))
  }
  const catalog=staff?staffCatalog(await extraCatalog.get()):baseCatalog;
  const productsBySku=new Map(catalog.map(p=>[p.sku,p]));
  if(req.query.report!==undefined){
   if(!staff||req.method!=='GET')return res.sendStatus(403);
   return res.json(await staffReport(req.query.day,req.query.report,productsBySku))
  }
  if(req.method==='GET'&&req.query.productCard!==undefined){
   if(!staff)return res.sendStatus(403);
   const sku=req.query.productCard;
   if(!productsBySku.has(sku))return res.sendStatus(404);
   const card=await db.collection('bxhTestProductCardsD1').doc(sku).get();
   if(!card.exists||card.get('sku')!==sku)return res.sendStatus(404);
   const {type,date,description,note,sha256,png}=card.data();
   if(!Buffer.isBuffer(png)||digest(png)!==sha256)return res.sendStatus(503);
   return res.json({sku,type,date,description,note,sha256,png:png.toString('base64')})
  }
  if(req.method==='GET' && staff && req.query.lookupHash!==undefined){
   const hash=req.query.lookupHash;
   if(typeof hash!=='string'||!/^[0-9a-f]{64}$/.test(hash))return res.status(400).json({error:'invalid-hash'});
   const binding=await db.collection('bxhTestProductBarcodes').doc(hash).get();
   return res.json({lookupHash:hash,sku:binding.exists?binding.get('sku'):null})
  }
  const bindingRequest=req.query.operation==='linkProduct';
  if(bindingRequest&&(!staff||req.method!=='POST'))return res.sendStatus(403);
  const action=bindingRequest?'bindBarcode':req.body?.action;
  const code=bindingRequest?req.body?.productCode:req.body?.barcode;
  if(code!==undefined&&(typeof code!=='string'||!code.length||code.length>160||code!==code.trim()||Array.from(code).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127)||code.startsWith('BXH1:')))return res.status(400).json({error:'invalid-barcode'});
  const mapping=code?db.collection('bxhTestProductBarcodes').doc(digest(code)):null;
  if(action==='lookupBarcode'&&staff){
   if(!mapping)return res.status(400).json({error:'missing-barcode'});
   const known=await mapping.get();
   return res.json({sku:known.exists?known.get('sku'):null})
  }
  if(staff&&req.method==='POST'&&['posMember','posQuote','posSale'].includes(action)){
   const buyer=process.env.BXH_TEST_UID;
   if(!buyer)return res.sendStatus(503);
   const desk=db.collection('bxhTestPosSessions');
   if(action==='posMember'){
    const {phone,qr}=req.body;
    const mobile=typeof phone==='string'&&/^090000\d{4}$/.test(phone)&&qr===undefined;
    if(!mobile&&(phone!==undefined||typeof qr!=='string'||!/^BXH1:[0-9a-f]{48}$/.test(qr)))return res.status(404).json({error:'unknown-member'});
    const grant=randomBytes(24).toString('hex'),expires=Date.now()+900000;
    const points=await checkoutPoints(buyer);
    const summary=await db.runTransaction(async tx=>{
     const {fields}=testProfile(await tx.get(testProfileRef(buyer)));
     if(mobile&&fields.phone!==phone)throw Error('not-found');
     if(!mobile){
      const ref=db.collection('bxhPickupCodes').doc(buyer),c=await tx.get(ref);
      if(!c.exists||c.get('hash')!==digest(qr.slice(5))||!(c.get('expires')>Date.now()))throw Error('invalid-code');
      tx.delete(ref)
     }
     tx.create(desk.doc(digest(grant)),{buyer,staff:uid,expires,via:mobile?'phone':'qr'})
     return profileSummary(fields)
    });
    return res.json({grant,expires,points,...summary})
   }
   const {grant,lines,totalCents}=req.body;
   if(typeof grant!=='string'||!/^[0-9a-f]{48}$/.test(grant)||!Array.isArray(lines)||!lines.length||lines.length>catalog.length||!Number.isSafeInteger(totalCents))throw Error('invalid-argument');
   const unique=new Set();let cents=0;
   const items=lines.map(line=>{
    const p=productsBySku.get(line?.sku);
    if(!p||unique.has(p.sku)||!Number.isSafeInteger(line.qty)||line.qty<1||line.qty>10000||typeof line.hash!=='string'||!/^[0-9a-f]{64}$/.test(line.hash))throw Error('invalid-argument');
    unique.add(p.sku);
    const subtotal=Math.round(p.price*100)*line.qty;
    cents+=subtotal;
    return {sku:p.sku,name:p.name,unit:p.price,qty:line.qty,subtotal:subtotal/100}
   });
   if(cents!==totalCents||cents<=0)throw Error('price-changed');
   const amount=cents/100,key=digest(grant),id='POS-'+key.slice(0,24),ref=orders.doc(id),ticket=desk.doc(key);
   const signature=digest(JSON.stringify(lines.map(i=>[i.sku,i.qty,i.hash,totalCents])));
   const result=await db.runTransaction(async tx=>{
    const [g,old]=await tx.getAll(ticket,ref);
    if(!g.exists||g.get('staff')!==uid||g.get('buyer')!==buyer)throw Error('invalid-code');
    if(old.exists){
     if(g.get('signature')!==signature||old.get('buyerUid')!==buyer)throw Error('conflict');
     if(action==='posQuote')throw Error('conflict');
     return {id,amount:old.get('paidAmount'),earned:Math.floor(cents/10000)}
    }
    if(g.get('signature')||!(g.get('expires')>Date.now()))throw Error('invalid-code');
    const changes=[];
    for(const {sku,qty,hash} of lines){
     const mapping=await tx.get(db.collection('bxhTestProductBarcodes').doc(hash));
     if(mapping.get('sku')!==sku)throw Error('barcode-conflict');
     const w=await warehouseState(tx,sku);
     if(!Number.isSafeInteger(w.available)||!Number.isSafeInteger(w.stock)||w.stock<w.available||qty>w.available)throw Error('insufficient-stock');
     const fifo=outgoing(w,qty);w.available-=qty;changes.push({sku,qty,w,fifo})
    }
    const now=new Date();
    if(action==='posQuote')return {amount,valid:true};
    for(const {sku,qty,w,fifo} of changes){
     const stock=stockRef(sku);
     persistWarehouse(tx,w,stock);
     tx.create(stock.collection('movements').doc(id),{type:'現場銷售',sku,qty,orderId:id,actorUid:uid,at:now,...fifo})
    }
    tx.update(ticket,{signature,orderId:id});
    tx.create(ref,{id,buyerUid:buyer,time:now.toISOString(),method:'現金',phase:'done',pickupLabel:'已完成 · 現場結帳',grossAmount:amount,amount,paidAmount:amount,paidAt:now,deliveredAt:now,receivedBy:uid,updatedBy:uid,redeemedPoints:0,items});
    tx.create(ref.collection('events').doc('done'),{actorUid:uid,at:now,phase:'done',method:'現金',amount});
    creditCash(tx,ledger(buyer).doc(id),id,amount);
    return {id,amount,earned:Math.floor(cents/10000)}
   });
   return res.json(result)
  }
  const sku=bindingRequest?req.body?.productId:(req.body?.sku??req.query.sku??'BX-10');
  const product=productsBySku.get(sku);
  if(!product)return res.status(400).json({error:'unknown-sku'});
  const stock=stockRef(sku),initialStock=openingStock(sku),price=product.price;
  if(req.method==='GET'){
   const query=orders.where('buyerUid','==',process.env.BXH_TEST_UID);
   const board=staff&&req.query.withBoard==='1';
   const [list,stockDoc,warehouse,counts]=staff?await db.runTransaction(tx=>Promise.all([
    tx.get(query),null,warehouseState(tx,sku),
    board?tx.get(db.collection('bxhTestStock').select('onHand','available')):null
   ]),{readOnly:true}):await Promise.all([query.get(),stock.get(),null,null]);
   const stockBoard=board?stockBoardSummary(sku,warehouse,counts.docs,list.docs,catalog):undefined;
   const rows=list.docs.map(doc=>{const {receivedBy,updatedBy,...order}=doc.data();return order}).sort((a,b)=>b.time.localeCompare(a.time));

   if(staff&&req.query.withCost==='1')warehouse.lastReceiptCost=await db.runTransaction(tx=>lastReceiptCost(tx,stock));
   if(staff&&req.query.withBinding==='1'){
    try{warehouse.binding=await db.runTransaction(async tx=>bindingState(tx,sku,await tx.get(stock)))}
    catch{warehouse.binding={state:'unavailable'}}
   }
   return res.json({stockBoard,operator:staff?operatorInfo(token.uid):null,catalog,sku,warehouse,orders:rows,available:staff?warehouse.available:stockDoc.exists?stockDoc.get('available'):initialStock,unit:price,points:staff?null:await checkoutPoints(uid)});
  }
  if(staff&&req.method==='POST'&&action==='replaceBarcode'){
   const {previous,key,confirmChange}=req.body;
   if(!mapping||!productsBySku.has(req.body.sku)||typeof previous!=='string'||!previous||previous.length>160||previous===code||confirmChange!==true||typeof key!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key))throw Error('invalid-argument');
   const old=db.collection('bxhTestProductBarcodes').doc(digest(previous));
   const log=stock.collection('barcodeChanges').doc(key);
   await db.runTransaction(async tx=>{
    const [item,target,event]=await tx.getAll(stock,mapping,log);
    if(event.exists){
     if(event.get('previous')!==previous||event.get('barcode')!==code||event.get('actorUid')!==uid||item.get('barcode')!==code)throw Error('barcode-stale');
     return
    }
    const current=await bindingState(tx,sku,item);
    if(current.state!=='bound'||current.barcode!==previous)throw Error('barcode-stale');
    if(target.exists)throw Error('barcode-conflict');
    const at=new Date();
    tx.delete(old);
    tx.create(mapping,{sku,barcode:code,actorUid:uid,at});
    tx.update(stock,{barcode:code});
    tx.create(log,{sku,previous,barcode:code,actorUid:uid,at})
   });
   return res.json({sku,barcode:code})
  }
  if(staff&&action==='bindBarcode'){
   if(!mapping)return res.status(400).json({error:'missing-barcode'});
   if(req.body.confirmBinding!==true)return res.status(400).json({error:'missing-confirmation'});
   await db.runTransaction(async tx=>{
    const [binding,item]=await tx.getAll(mapping,stock);
    if((binding.exists&&binding.get('sku')!==sku)||(item.get('barcode')&&item.get('barcode')!==code))throw Error('barcode-conflict');
    if(binding.exists&&item.get('barcode')===code)return;
    if(!item.exists){const w=await warehouseState(tx,sku);persistWarehouse(tx,w,stock)}
    if(!binding.exists)tx.create(mapping,{sku,barcode:code,actorUid:uid,at:new Date()});
    tx.set(stock,{barcode:code},{merge:true})
   });
   return res.json({sku,barcode:code})
  }
  if(staff&&action==='countBase'){
   const w=await db.runTransaction(tx=>warehouseState(tx,sku));
   return res.json({sku,before:w.stock,reserved:w.stock-w.available,version:countVersion(w)})
  }
  if(staff&&action==='applyCount'){
   const {key,lines}=req.body;
   if(typeof key!=='string'||!/^[a-f0-9-]{36}$/i.test(key)||!Array.isArray(lines)||lines.length<1||lines.length>catalog.length)return res.sendStatus(400);
   const seen=new Set();
   for(const l of lines){
    if(!l||!productsBySku.has(l.sku)||seen.has(l.sku)||!Number.isSafeInteger(l.count)||l.count<0||l.count>1000000||typeof l.version!=='string'||!/^[0-9a-f]{64}$/.test(l.version))return res.sendStatus(400);
    seen.add(l.sku)
   }
   const signature=digest(JSON.stringify(lines.map(l=>[l.sku,l.count,l.version]))),receipt=db.collection('bxhTestStocktakes').doc(key);
   await db.runTransaction(async tx=>{
    const prior=await tx.get(receipt);
    if(prior.exists){if(prior.get('signature')!==signature)throw Error('conflict');return}
    const states=await Promise.all(lines.map(l=>warehouseState(tx,l.sku)));
    const now=new Date(),date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(now),results=[];
    for(const [i,l] of lines.entries()){
     const w=states[i],before=w.stock,delta=l.count-before;
     if(countVersion(w)!==l.version)throw Error('stale-count');
     if(l.count<w.stock-w.available)throw Error('reserved-count');
     const movement={type:'盤點',sku:l.sku,before,count:l.count,delta,actorUid:uid,at:now};
     if(delta>0)incoming(w,delta,date,'盤點調整',null);
     if(delta<0)Object.assign(movement,outgoing(w,-delta));
     if(delta){w.available+=delta;persistWarehouse(tx,w,stockRef(l.sku))}
     tx.create(stockRef(l.sku).collection('movements').doc('count-'+key),movement);
     results.push({sku:l.sku,before,count:l.count,delta})
    }
    tx.create(receipt,{signature,results,actorUid:uid,at:now})
   });
   return res.json({key})
  }
  if(action==='receive'&&staff){
   const {key,qty,date,cost}=req.body;
   if(!productsBySku.has(req.body.sku)||typeof key!=='string'||!/^[a-f0-9-]{36}$/i.test(key)||!Number.isSafeInteger(qty)||qty<1||qty>10000||
     typeof date!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||
     !(cost===null||(Number.isFinite(cost)&&cost>=0&&cost<=1e7)))return res.sendStatus(400);
   const receipt=stock.collection('movements').doc(key);
   const day=date.replaceAll('-',''),counters=db.collection('bxhTestReceiptCounters');
   const counter=counters.doc(day),operation=db.collection('bxhTestReceiptIds').doc(key);
   const lot=await db.runTransaction(async tx=>{
    const [prev,used]=await tx.getAll(receipt,operation);
    if(prev.exists){
     if(prev.get('type')!=='入庫'||prev.get('actorUid')!==uid||prev.get('qty')!==qty||prev.get('date')!==date||prev.get('cost')!==cost||(prev.get('barcode')||null)!==(code||null)||
       (used.exists?used.get('sku')!==sku||req.body.autoLot!==true||req.body.lot!==undefined:req.body.lot!==prev.get('lot')))throw Error('conflict');
     return prev.get('lot')
    }
    if(used.exists)throw Error('conflict');
    if(req.body.autoLot!==true||req.body.lot!==undefined)throw Error('invalid-argument');
    const base=await lastReceiptCost(tx,stock);
    if(req.body.baseCost!==base)throw Error('stale-cost');
    if((base!==null&&cost===null)||(cost!==null&&round(cost)!==cost))throw Error('invalid-argument');
    let binding;
    if(mapping){
     const pair=await tx.getAll(mapping,stock);binding=pair[0];
     const previous=pair[1].get('barcode');
     if((previous&&previous!==code)||(binding.exists&&binding.get('sku')!==sku)||(!binding.exists&&req.body.confirmBinding!==true))throw Error('barcode-conflict')
    }
    const w=await warehouseState(tx,sku);
    const current=await tx.get(counter);
    let last=current.get('last')??0;
    if(!current.exists){
     const baseline=counters.doc('legacy'),initial=await tx.get(baseline);
     let high=initial.get('high')||{};
     if(!initial.exists){
      // One-time high-water marks include sold-out manual receipts.
      const track=value=>{
       const match=/^([0-9]{8})-([0-9]{3,})$/.exec(String(value||''));
       if(match&&Number.isSafeInteger(Number(match[2])))high[match[1]]=Math.max(high[match[1]]||0,Number(match[2]))
      };
      const stocks=await tx.get(db.collection('bxhTestStock').select('lots'));
      await Promise.all(stocks.docs.map(async doc=>{
       for(const batch of doc.get('lots')||[])track(batch.lot);
       const history=await tx.get(doc.ref.collection('movements').where('type','==','入庫').select('lot'));
       history.docs.forEach(d=>track(d.get('lot')))
      }));
      tx.create(baseline,{high,at:new Date()})
     }
     last=high[day]||0
    }
    if(!Number.isSafeInteger(last)||last<0||!Number.isSafeInteger(last+1))throw Error('failed-precondition');
    const lot=day+'-'+String(last+1).padStart(3,'0'),at=new Date();
    tx.set(counter,{last:last+1,at});
    tx.create(operation,{sku,lot,at,actorUid:uid});
    if(mapping){
     if(!binding.exists)tx.create(mapping,{sku,barcode:code,actorUid:uid,at});
     tx.set(stock,{barcode:code},{merge:true})
    }
    if(cost!==null)tx.set(stock,{lastReceiptCost:cost},{merge:true});
    incoming(w,qty,date,lot,cost);w.available+=qty;persistWarehouse(tx,w,stock);
    tx.create(receipt,{barcode:code||null,type:'入庫',sku,qty,date,lot,cost,actorUid:uid,at});
    return lot
   });
   return res.json({sku,key,lot})
  }
  if(action==='issue'&&!staff){
   const secret=randomBytes(24).toString('hex'),expires=Date.now()+120000;
   const image=await QRCode.toDataURL('BXH1:'+secret,{width:260,margin:4});
   await db.collection('bxhPickupCodes').doc(uid).set({hash:digest(secret),expires});
   return res.json({image,expires})
  }
  if(action==='scan'&&staff){
   const raw=req.body.code;
   if(typeof raw!=='string'||!/^BXH1:[0-9a-f]{48}$/.test(raw))return res.status(422).json({error:'invalid-code'});
   const buyer=process.env.BXH_TEST_UID,codeRef=db.collection('bxhPickupCodes').doc(buyer);
   const grant=randomBytes(24).toString('hex'),grantRef=db.collection('bxhPickupDesk').doc(uid);
   const ready=await db.runTransaction(async tx=>{
    const c=await tx.get(codeRef);
    if(!c.exists||c.get('hash')!==digest(raw.slice(5))||c.get('expires')<=Date.now())throw Error('invalid-code');
    const found=await tx.get(orders.where('buyerUid','==',buyer));
    tx.delete(codeRef);tx.set(grantRef,{hash:digest(grant),buyer,expires:Date.now()+300000});
    return found.docs.map(d=>d.data()).filter(o=>o.phase==='cashReady'&&o.method==='現金')
   });
   return res.json({grant,orders:ready})
  }
  if(action==='handover'&&staff){
   const {grant,id}=req.body;
   if(typeof grant!=='string'||!/^[0-9a-f]{48}$/.test(grant)||typeof id!=='string'||!/^CART-[0-9a-f-]{36}$/i.test(id))return res.sendStatus(400);
   const ref=orders.doc(id),desk=db.collection('bxhPickupDesk').doc(uid);
   await db.runTransaction(async tx=>{
    const [g,o]=await tx.getAll(desk,ref);
    if(!g.exists||g.get('hash')!==digest(grant)||g.get('expires')<=Date.now()||!o.exists||g.get('buyer')!==o.get('buyerUid'))throw Error('invalid-code');
    if(o.get('phase')==='done')return;
    if(o.get('phase')!=='cashReady'||o.get('method')!=='現金')throw Error('failed-precondition');
    const reward=ledger(o.get('buyerUid')).doc(id);
    const prior=await tx.get(reward);
    const sku=o.get('items')[0]?.sku;
    if(!productsBySku.has(sku)||o.get('items').some(i=>i.sku!==sku))throw Error('invalid-item');
    const stock=stockRef(sku);
    const w=await warehouseState(tx,sku);
    const qty=o.get('items').filter(i=>i.sku===sku).reduce((n,i)=>n+i.qty,0);
    if(!qty||qty>w.stock-w.available)throw Error('failed-precondition');
    const fifo=outgoing(w,qty);persistWarehouse(tx,w,stock);
    tx.create(stock.collection('movements').doc(id),{type:'交件出庫',sku,qty,orderId:id,actorUid:uid,at:new Date(),...fifo});
    if(!prior.exists)creditCash(tx,reward,id,o.get('amount'));
    const now=new Date();tx.update(ref,{phase:'done',pickupLabel:'已完成',paidAmount:o.get('amount'),paidAt:now,deliveredAt:now,receivedBy:uid,updatedBy:uid,updatedAt:now});
    tx.create(ref.collection('events').doc('done'),{actorUid:uid,at:now,phase:'done',method:'現金',amount:o.get('amount')})
   });
   return res.json({id})
  }
  if(action)return res.sendStatus(403);
  const {id,qty,phase}=req.body||{};
  if(!/^CART-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id||''))return res.sendStatus(400);
  if(staff){await advancePickup({db,verifiedToken:token,orderId:id,next:phase});return res.json({id})}
  if(phase||!Number.isInteger(qty)||qty<1||qty>20)return res.sendStatus(400);
  const redeem=req.body.redeem??0;
  if(!Number.isSafeInteger(redeem)||redeem<0||redeem>qty*price)return res.sendStatus(400);
  const ref=orders.doc(id);
  await db.runTransaction(async tx=>{
   const [existing,inventory]=await tx.getAll(ref,stock);
   if(existing.exists){
    if(existing.get('buyerUid')!==uid || existing.get('items')[0].sku!==sku || existing.get('items')[0].qty!==qty || (existing.get('redeemedPoints')||0)!==redeem)throw Error('conflict');
    return
   }
   if((inventory.exists?inventory.get('available'):initialStock)<qty)throw Error('insufficient-stock');
   if(redeem){
    const wallet=spendingRef(uid);
    const snapshots=[await tx.get(ledger(uid)),...await tx.getAll(exchangeAccount(uid),wallet)];
    if(availablePoints(...snapshots)<redeem)throw Error('insufficient-points');
    tx.set(wallet,{spent:(snapshots[2].get('spent')||0)+redeem});
    tx.create(wallet.collection('receipts').doc(id),{orderId:id,points:redeem,discount:redeem,at:new Date()})
   }
   if(!inventory.exists)tx.create(stock,{available:initialStock});
   tx.create(ref,{id,buyerUid:uid,time:new Date().toISOString(),method:'現金',phase:'cashWait',pickupLabel:'待店家確認',grossAmount:qty*price,redeemedPoints:redeem,amount:qty*price-redeem,items:[{sku,name:product.name,qty,unit:price,subtotal:price*qty}]})
  });
  return res.json({id})
 }catch(e){
  const code={'sku-exists':409,'stale-cost':409,'barcode-stale':409,'price-changed':409,'stale-count':409,'reserved-count':409,'barcode-conflict':409,'insufficient-points':409,'insufficient-activity':409,'invalid-code':410,'conflict':409,'insufficient-stock':409,'failed-precondition':409,'permission-denied':403,'invalid-argument':400,'not-found':404}[e.message]||500;
  if(code===500)console.error('pickup service failure',e.code||'internal');
  return res.status(code).json({error:code===500?'service-unavailable':e.message})
 }
});
