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
const sku = 'BX-10';
const price = 350;
const initialStock = 20;
const stock = db.collection('bxhTestStock').doc(sku);
const orders = db.collection('bxhTestOrders');
// v1.4 batch accounting from Sites source f39d102f, used for physical movements.
function incoming(p,qty,date,lot,cost=null){let x=p.lots.find(l=>l.date===date&&l.lot===lot&&l.cost===cost);if(x)x.qty+=qty;else p.lots.push({date,lot,qty,cost});p.stock+=qty}
function outgoing(p,qty){if(p.stock<qty)throw Error('庫存不足');let n=qty,total=0,known=true,used=[];p.lots.sort((a,b)=>a.date.localeCompare(b.date));for(let l of p.lots){let t=Math.min(n,l.qty);if(t){used.push({date:l.date,lot:l.lot,qty:t,cost:l.cost??null});if(l.cost==null)known=false;else total+=t*l.cost}l.qty-=t;n-=t;if(n===0)break}if(n!==0)throw Error('批次庫存不一致');p.lots=p.lots.filter(l=>l.qty>0);p.stock-=qty;return {cost:known?round(total):null,used}}
function round(n){return Math.round((n+Number.EPSILON)*100)/100}

async function warehouseState(tx){
 const doc=await tx.get(stock);
 const available=doc.exists?doc.get('available'):initialStock;
 if(doc.exists && Array.isArray(doc.get('lots')))return {stock:doc.get('onHand'),lots:doc.get('lots'),available};
 const open=await tx.get(orders.where('buyerUid','==',process.env.BXH_TEST_UID));
 const reserved=open.docs.filter(d=>['cashHeld','cashReady'].includes(d.get('phase'))).reduce((n,d)=>n+d.get('items').filter(i=>i.sku===sku).reduce((v,i)=>v+i.qty,0),0);
 const onHand=available+reserved;
 return {stock:onHand,available,lots:onHand?[{date:'0001-01-01',lot:'測試期初',qty:onHand,cost:null}]:[]}
}
function persistWarehouse(tx,w){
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

functions.http('member', async (req,res)=>{
 res.set('Cache-Control','private, no-store');
 if(req.method==='GET'&&req.query.asset==='scanner')return res.type('application/javascript').sendFile(require.resolve('jsqr'));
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
  if(conversion && req.method==='POST')await exchange(uid,req.body?.amount,req.body?.key);
  if(!cloud)return res.json(await memberProfile(uid));
  if(req.method==='GET'){
   const query=orders.where('buyerUid','==',process.env.BXH_TEST_UID);
   const [list,stockDoc]=await Promise.all([query.get(),stock.get()]);
   const rows=list.docs.map(doc=>doc.data()).sort((a,b)=>b.time.localeCompare(a.time));
   const warehouse=staff?await db.runTransaction(tx=>warehouseState(tx)):null;
   return res.json({warehouse,orders:rows,available:stockDoc.exists?stockDoc.get('available'):initialStock,unit:price,points:staff?null:await checkoutPoints(uid)});
  }
  const action=req.body?.action;
  if(action==='receive'&&staff){
   const {key,qty,date,lot,cost}=req.body;
   if(typeof key!=='string'||!/^[a-f0-9-]{36}$/i.test(key)||!Number.isSafeInteger(qty)||qty<1||qty>10000||
     typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||
     typeof lot!=='string'||!lot.trim()||lot.length>80||!(cost===null||(Number.isFinite(cost)&&cost>=0&&cost<=1e7)))return res.sendStatus(400);
   const receipt=stock.collection('movements').doc(key);
   await db.runTransaction(async tx=>{
    const prev=await tx.get(receipt);if(prev.exists){if(prev.get('qty')!==qty||prev.get('lot')!==lot||prev.get('date')!==date||prev.get('cost')!==cost)throw Error('conflict');return}
    const w=await warehouseState(tx);incoming(w,qty,date,lot,cost);w.available+=qty;persistWarehouse(tx,w);
    tx.create(receipt,{type:'入庫',sku,qty,date,lot,cost,actorUid:uid,at:new Date()})
   });return res.json({sku,key})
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
    const w=await warehouseState(tx);
    const qty=o.get('items').filter(i=>i.sku===sku).reduce((n,i)=>n+i.qty,0);
    if(!qty||qty>w.stock-w.available)throw Error('failed-precondition');
    const fifo=outgoing(w,qty);persistWarehouse(tx,w);
    tx.create(stock.collection('movements').doc(id),{type:'交件出庫',sku,qty,orderId:id,actorUid:uid,at:new Date(),...fifo});
    if(!prior.exists)creditCash(tx,reward,id,o.get('amount'));
    const now=new Date();tx.update(ref,{phase:'done',pickupLabel:'已完成',paidAmount:o.get('amount'),paidAt:now,deliveredAt:now,updatedBy:uid,updatedAt:now});
    tx.create(ref.collection('events').doc('done'),{actorUid:uid,at:now,phase:'done',method:'現金',amount:o.get('amount')})
   });
   return res.json({id})
  }
  if(action)return res.sendStatus(403);
  const {id,qty,phase}=req.body||{};
  if(!/^CART-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id||''))return res.sendStatus(400);
  if(staff){await advancePickup({db,verifiedToken:token,orderId:id,next:phase});return res.json({id})}
  if(phase||!Number.isInteger(qty)||qty<1||qty>initialStock)return res.sendStatus(400);
  const redeem=req.body.redeem??0;
  if(!Number.isSafeInteger(redeem)||redeem<0||redeem>qty*price)return res.sendStatus(400);
  const ref=orders.doc(id);
  await db.runTransaction(async tx=>{
   const [existing,inventory]=await tx.getAll(ref,stock);
   if(existing.exists){
    if(existing.get('buyerUid')!==uid || existing.get('items')[0].qty!==qty || (existing.get('redeemedPoints')||0)!==redeem)throw Error('conflict');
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
   tx.create(ref,{id,buyerUid:uid,time:new Date().toISOString(),method:'現金',phase:'cashWait',pickupLabel:'待店家確認',grossAmount:qty*price,redeemedPoints:redeem,amount:qty*price-redeem,items:[{sku,name:'極限衝擊戰鬥盤（測試）',qty,unit:price,subtotal:price*qty}]})
  });
  return res.json({id})
 }catch(e){
  const code={'insufficient-points':409,'insufficient-activity':409,'invalid-code':410,'conflict':409,'insufficient-stock':409,'failed-precondition':409,'permission-denied':403,'invalid-argument':400,'not-found':404}[e.message]||500;
  if(code===500)console.error('pickup service failure',e.code||'internal');
  return res.status(code).json({error:code===500?'service-unavailable':e.message})
 }
});
