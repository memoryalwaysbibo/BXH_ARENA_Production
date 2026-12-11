'use strict';
const functions = require('@google-cloud/functions-framework');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const { advancePickup } = require('./advance-pickup.cjs');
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
const profile = {fixture:true,points:4,purchases:[{orderId:'TEST-001',paidCents:40250,earnedPoints:4}]};

functions.http('member', async (req,res)=>{
 res.set('Cache-Control','private, no-store');
 const cloud=req.query.flow==='pickup';
 const staff=cloud && req.query.role==='staff';
 if(req.method!=='GET' && !(cloud && req.method==='POST'))return res.sendStatus(405);
 const uid=staff?STAFF:process.env.BXH_TEST_UID;
 if(!uid)return res.sendStatus(503);
 const bearer=/^Bearer (\S+)$/.exec(req.get('Authorization')||'');
 if(!bearer)return res.sendStatus(401);
 let token;
 try{token=await (staff?staffAuth:buyerAuth).verifyIdToken(bearer[1])}catch{return res.sendStatus(401)}
 if(token.uid!==uid)return res.sendStatus(403);
 if(!cloud)return res.json(profile);
 try{
  if(req.method==='GET'){
   const query=orders.where('buyerUid','==',process.env.BXH_TEST_UID);
   const [list,stockDoc]=await Promise.all([query.get(),stock.get()]);
   const rows=list.docs.map(doc=>doc.data()).sort((a,b)=>b.time.localeCompare(a.time));
   return res.json({orders:rows,available:stockDoc.exists?stockDoc.get('available'):initialStock,unit:price});
  }
  const {id,qty,phase}=req.body||{};
  if(!/^CART-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id||''))return res.sendStatus(400);
  if(staff){await advancePickup({db,verifiedToken:token,orderId:id,next:phase});return res.json({id})}
  if(phase||!Number.isInteger(qty)||qty<1||qty>initialStock)return res.sendStatus(400);
  const ref=orders.doc(id);
  await db.runTransaction(async tx=>{
   const [existing,inventory]=await tx.getAll(ref,stock);
   if(existing.exists){
    if(existing.get('buyerUid')!==uid || existing.get('items')[0].qty!==qty)throw Error('conflict');
    return
   }
   if((inventory.exists?inventory.get('available'):initialStock)<qty)throw Error('insufficient-stock');
   if(!inventory.exists)tx.create(stock,{available:initialStock});
   tx.create(ref,{id,buyerUid:uid,time:new Date().toISOString(),method:'現金',phase:'cashWait',pickupLabel:'待店家確認',amount:qty*price,items:[{sku,name:'極限衝擊戰鬥盤（測試）',qty,unit:price,subtotal:price*qty}]})
  });
  return res.json({id})
 }catch(e){
  const code={'conflict':409,'insufficient-stock':409,'failed-precondition':409,'permission-denied':403,'invalid-argument':400,'not-found':404}[e.message]||500;
  if(code===500)console.error('pickup service failure',e.code||'internal');
  return res.status(code).json({error:code===500?'service-unavailable':e.message})
 }
});
