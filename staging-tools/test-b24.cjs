const fs=require('fs'),assert=require('node:assert/strict'),vm=require('vm'),chrome=require('@sparticuz/chromium');
const source=fs.readFileSync(require('path').join(__dirname,'../staging-backend/pickup/index.js'),'utf8'),html=fs.readFileSync(require('path').join(__dirname,'../staging-member-shop/index.html'),'utf8'),staff=source.match(/const STAFF = '([^']+)'/)[1];
let handler,store=new Map();
const ref=path=>({path,collection:n=>ref(path+'/'+n),doc:n=>ref(path+'/'+n),get:async()=>({get:k=>store.get(path)?.[k],exists:store.has(path),data:()=>store.get(path)})});
const db={collection:ref,runTransaction:f=>f({get:r=>r.get(),set:(r,d)=>store.set(r.path,{...store.get(r.path),...d}),create:(r,d)=>{assert(!store.has(r.path));store.set(r.path,d)}})};
const imports={'firebase-admin/app':{initializeApp:x=>x},'firebase-admin/auth':{getAuth:app=>({verifyIdToken:t=>{if(t==='staff'&&app.projectId==='bxh-arena-staging')return {uid:staff};if(t==='buyer'&&app.projectId==='bxh-arena')return {uid:'player'};throw Error()}})},'firebase-admin/firestore':{getFirestore:()=>db},'@google-cloud/functions-framework':{http:(_,fn)=>handler=fn},'qrcode':{},'./advance-pickup.cjs':{}};
vm.runInNewContext(source+'\ncheckoutPoints=async()=>4;', {console,process:{env:{BXH_TEST_UID:'player'}},require:x=>imports[x]||require(x)});
async function api(role,body,operation='memberProfile',token=role){
 let status=200;
 const res={set(){},status(s){status=s;return this},sendStatus:s=>({status:s,json:{}}),json:json=>({status,json})};
 return handler({method:'POST',body,get:()=>token?'Bearer '+token:'',query:{flow:'pickup',role,operation}},res)
}
(async()=>{
 const auth={action:'readProfile'},save={action:'saveProfile',revision:0,patch:{realName:'測試'}};
 assert.equal((await api('buyer',auth,'memberProfile','')).status,401);
 assert.equal((await api('staff',auth,'memberProfile','buyer')).status,401);
 assert.equal((await api('staff',auth)).status,403);
 for(const patch of [{realName:' '},{birthDate:'2026-02-30'},{role:'admin'},{points:99},{phone:'0999999999'}])assert.equal((await api('buyer',{...save,patch})).status,400);
 const g=(await api('staff',{action:'posMember',phone:'0900000000'},'')).json.grant;
 assert(g);
 assert.equal((await api('staff',{...save,grant:g})).status,403);
 const session=[...store.values()][0]; session.expires=0;
 assert.equal((await api('staff',{...auth,grant:g})).status,410);
 console.log('PASS authentication, scope, consent, expiration and field allowlist');
 const browser=await require('playwright').chromium.launch({executablePath:await chrome.executablePath(),args:['--no-sandbox','--disable-gpu']});
 let errors=[];
 async function page(view,role='buyer'){
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(3500);p.on('pageerror',e=>{console.log(e.message);errors.push(e)});
  await p.route('**/*',async r=>{
   const url=new URL(r.request().url()),f=url.pathname,j=json=>r.fulfill({json}),js=body=>r.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body});
   if(f==='/')return r.fulfill({contentType:'text/html',body:html});
   if(f.endsWith('firebase-app.js'))return js('export const initializeApp=x=>x');
   if(f.endsWith('firebase-auth.js'))return js("export const getAuth=x=>({currentUser:{uid:'offline',getIdToken:async()=>'"+role+"'}}),onAuthStateChanged=(a,f)=>setTimeout(()=>f(a.currentUser),0),signInWithEmailAndPassword=()=>{},GoogleAuthProvider=class{},signInWithPopup=()=>{},signOut=()=>{}");
   if(f.endsWith('.json'))return j({projectId:role==='buyer'?'bxh-arena':'bxh-arena-staging'});
   if(f==='/api/member'){
    if(r.request().method()==='POST')return r.fulfill(await api(role,r.request().postDataJSON(),url.searchParams.get('operation')||''));
    if(url.searchParams.has('asset'))return j({pos:'P1',memberProfile:'B24'});
    return j({fixture:true,staffProfile:'B17',name:'店員',revision:0,purchases:[],orders:[],points:4,available:0,exchange:{receipts:[],remaining:5000}})
   }
   return r.abort()
  });await p.goto('https://test.invalid/?'+view);return p
 }
 try{
 const a=await page('view=arena-profile'),b=await page('view=member'),s=await page('pickup=staff','staff');
 const field=(p,k)=>p.locator('.sharedFields [name="'+k+'"]'),btn=p=>p.locator('.sharedProfile [type=submit]'),reload=p=>p.locator('.sharedProfile [type=button]'),msg=(p,t)=>p.locator('.sharedProfile p').filter({hasText:t}).waitFor();
 await field(b,'realName').fill('過期草稿');
 await field(a,'gameId').fill('小蒼龍');await btn(a).click();await msg(a,'已儲存');
 await btn(b).click();await msg(b,'其他入口已更新');b.on('dialog',d=>d.accept());await reload(b).click();await msg(b,'版本 1');
 assert.equal(await field(b,'gameId').inputValue(),'小蒼龍');
 await field(b,'realName').fill('測試一');await field(b,'phone').fill('0900001234');await btn(b).click();await msg(b,'版本 2');
 assert.equal((await api('staff',{action:'posMember',phone:'0900000000'},'')).status,404);
 await s.locator('#deskNav [data-tab=pos]').click();await s.fill('#posPhone','0900001234');await s.click('#posMember button:last-child');await s.click('#memberAssist summary');
 await field(s,'birthDate').fill('2000-01-02');assert.equal(await field(s,'realName').count(),0);
 await s.check('#memberAssist input[type=checkbox]');await btn(s).click();await msg(s,'已儲存');
 await reload(a).click();await msg(a,'版本 3');assert.equal(await field(a,'birthDate').inputValue(),'2000-01-02');assert.equal(await field(a,'realName').inputValue(),'測試一');
 for(const p of [a,b,s])assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal([...store.keys()].filter(k=>k.includes('/audit/')).length,3);
 assert.equal(errors.length,0);console.log('PASS 3 pages, stale conflict, exact lookup, staff blank only, reload and audit');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})