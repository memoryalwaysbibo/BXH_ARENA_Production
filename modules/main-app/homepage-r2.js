/* Official R2 homepage reader. Release switch requires an independently reviewed change. */
(function(root){
'use strict';
const ENABLED=true;
// Owner-approved finite pilot. Default outside this window is OFF, including cached clients.
const TRANSPORT_ENABLED=true;
// Independent candidate; never change the active v1 cohort without release approval.
const FIRST_LOAD_TRANSPORT_ENABLED=false;
const TRANSPORT_START_MS=Date.parse("2026-12-06T04:00:00.000Z");
const TRANSPORT_END_MS=Date.parse("2026-12-13T04:00:00.000Z");
// Proposed V2 window; the flag stays OFF until separately authorized.
const FIRST_LOAD_START_MS=Date.parse("2026-12-14T04:00:00.000Z");
const FIRST_LOAD_END_MS=Date.parse("2026-12-21T04:00:00.000Z");
function cohortWindowActive(schema,now=Date.now(),v2Enabled=FIRST_LOAD_TRANSPORT_ENABLED){
 if(!Number.isFinite(now))return false;
 if(schema===1)return TRANSPORT_ENABLED&&now>=TRANSPORT_START_MS&&now<TRANSPORT_END_MS;
 if(schema===2)return v2Enabled===true&&now>=FIRST_LOAD_START_MS&&now<FIRST_LOAD_END_MS;
 return false;
}
function transportWindowActive(now=Date.now()){
 return cohortWindowActive(1,now)||cohortWindowActive(2,now);
}
function canSubmitMeasurement(event,now=Date.now()){
 return (event?.schema===1&&event.cohort==="r2-browser-v1"||event?.schema===2&&event.cohort==="r2-browser-first-load-v2")&&cohortWindowActive(event.schema,now);
}
const validVersion=v=>Number.isSafeInteger(v)&&v>=0;
const validID=id=>typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id);
const validCards=cards=>Array.isArray(cards)&&cards.length<=20&&cards.every(c=>c&&validID(c.id)&&typeof c.name==='string'&&c.visibility==='public')&&new Set(cards.map(c=>c.id)).size===cards.length;
// Fixed, page-memory-only counters; no identifiers, persistence or transport.
function createSampledTransport({enabled=false,random=()=>Math.random(),send=()=>{}}={}){
 let considered=false;
 return Object.freeze({submit(event){
  if(!enabled||considered)return;considered=true;
  try{const draw=random();if(!Number.isFinite(draw)||draw<0||draw>=0.1)return;
   // One sampled attempt per page document, no retry and no blocking UI.
   Promise.resolve().then(()=>send(event)).catch(()=>{});
  }catch{}
 }});
}
function createMeasurement(now=()=>root.performance.now(),onCompleted=()=>{},onFirstLoad=()=>{}){
 const bounds=[100,250,500,1000,2000,5000,10000,30000];
 const histogram=()=>({count:0,buckets:Array(bounds.length+1).fill(0)});
 const data={attempts:0,automaticBeforeDom:0,automaticAfterDom:0,confirmed:histogram(),domReady:histogram(),terminal:{watch:0,read:0,unavailable:0,connect:0,full_list:0,filter:0,leave:0}};
 let active=null;
 function firstLoad(reason){const event={schema:2,cohort:"r2-browser-first-load-v2",terminal:reason,confirmed:active.confirmed,domReady:active.rendered,confirmedBucket:active.confirmedBucket,domBucket:active.domBucket};try{onFirstLoad(Object.freeze(event));}catch{}}
 function clock(){try{return now();}catch{return NaN;}}
 function sample(target,start){const value=clock()-start;if(!Number.isFinite(value)||value<0)return null;const i=bounds.findIndex(x=>value<x),bucket=i<0?bounds.length:i;target.buckets[bucket]++;target.count++;return bucket;}
 return Object.freeze({
  start(){if(active)return;active={at:clock(),confirmed:false,rendered:false,confirmedBucket:null,domBucket:null};data.attempts++;},
  confirmed(){if(!active||active.confirmed)return;active.confirmed=true;active.confirmedBucket=sample(data.confirmed,active.at);},
  rendered(){if(!active||!active.confirmed||active.rendered)return;active.rendered=true;active.domBucket=sample(data.domReady,active.at);if(active.confirmedBucket!==null&&active.domBucket!==null&&active.domBucket<active.confirmedBucket)active.domBucket=null;firstLoad("ready");},
  finish(reason){if(!active||!Object.hasOwn(data.terminal,reason))return;data.terminal[reason]++;if(["watch","read","unavailable","connect"].includes(reason))data[active.rendered?"automaticAfterDom":"automaticBeforeDom"]++;if(!active.rendered)firstLoad(reason);const event={schema:1,cohort:"r2-browser-v1",terminal:reason,confirmed:active.confirmed,domReady:active.rendered,confirmedBucket:active.confirmedBucket,domBucket:active.domBucket};active=null;try{onCompleted(Object.freeze(event));}catch{}},
  snapshot(){const t=data.terminal,automatic=t.watch+t.read+t.unavailable+t.connect,completed=Object.values(t).reduce((a,b)=>a+b,0);return {schema:1,attempts:data.attempts,active:active?1:0,completed,automaticFallbacks:automatic,automaticBeforeDom:data.automaticBeforeDom,automaticAfterDom:data.automaticAfterDom,automaticFallbackPercentOfCompleted:completed?Math.round(automatic/completed*10000)/100:null,terminal:{...t},boundsMs:[...bounds],confirmed:{count:data.confirmed.count,buckets:[...data.confirmed.buckets]},domReady:{count:data.domReady.count,buckets:[...data.domReady.buckets]}};}
 });
}
const transport=createSampledTransport({enabled:TRANSPORT_ENABLED||FIRST_LOAD_TRANSPORT_ENABLED,send:event=>{
 if(canSubmitMeasurement(event))return root.cloudSync?.submitHomepageR2BrowserMeasurement?.(event);
}});
function submitWithinCohort(event){if(canSubmitMeasurement(event))transport.submit(event);}
const measurement=createMeasurement(undefined,submitWithinCohort,submitWithinCohort);
function create({watch,read,notify,fallback,retryMs=2000}){
 let active=false,epoch=0,seq=0,state=null,observed=null,unsubscribe=null,timer=null,confirmed=false,privacyPending=false,attempts=0;
 const cancel=()=>{if(timer!==null)clearTimeout(timer);timer=null;};
 const publish=(cards,server)=>notify({cards,server,version:server?state?.version??null:null});
 function stop(){active=false;epoch++;seq++;cancel();const end=unsubscribe;unsubscribe=null;end?.();state=null;observed=null;confirmed=false;privacyPending=false;attempts=0;}
 function fail(reason){if(!active)return;stop();fallback(reason);}
 function schedule(){cancel();if(active&&confirmed)timer=setTimeout(()=>refresh(),Math.min(30000,retryMs*2**Math.min(attempts++,4)));}
 async function refresh(){
  if(!active||!confirmed)return;
  cancel();const e=epoch,t=++seq,known=state?.version??null,minimum=observed;
  const live=()=>active&&e===epoch&&t===seq&&confirmed;
  try{
   const r=await read({mode:'page',knownVersion:known});if(!live())return;
   if(r?.kind==='pending'){privacyPending=true;state=null;publish([],false);schedule();return;}
   if(!validVersion(r?.version)||r.version<minimum){state=null;publish([],false);schedule();return;}
   let cards;
   if(r.kind==='unchanged'&&state?.version===r.version)cards=state.cards;
   else if(r.kind==='first'&&validCards(r.cards))cards=r.cards;
   else if(r.kind==='delta'&&state&&r.from===state.version&&validCards(r.upsert)&&Array.isArray(r.remove)&&r.remove.every(validID)&&Array.isArray(r.order)){
    const map=new Map(state.cards.map(c=>[c.id,c]));for(const id of r.remove)map.delete(id);for(const c of r.upsert)map.set(c.id,c);
    cards=r.order.map(id=>map.get(id));if(cards.length!==map.size||!validCards(cards))cards=null;
   }
   if(!cards){state=null;publish([],false);schedule();return;}
   state={version:r.version,cards};privacyPending=false;attempts=0;observed=Math.max(observed,r.version);publish(cards,true);
  }catch{if(live()){if(privacyPending){state=null;publish([],false);schedule();}else fail("read");}}
 }
 function signal(s){
  if(!active)return;
  if(s?.fromCache!==false||s?.hasPendingWrites!==false||!validVersion(s.version)){
   confirmed=false;seq++;cancel();state=null;publish([],false);return;
  }
  const reconnect=!confirmed;confirmed=true;
  if(observed!==null&&s.version<observed)return;
  // A withdrawal reset or missed versions cannot leave the prior cards visible.
  const changed=observed!==s.version;observed=s.version;
  if(state&&s.version!==state.version&&s.previous!==state.version){state=null;publish([],false);}
  if(reconnect||changed||!state)void refresh();
 }
 return {start(){if(active)return;active=true;epoch++;try{const off=watch(signal,()=>fail("watch"));if(active)unsubscribe=off;else off?.();}catch{fail("watch");}},stop,refresh,invalidate(){if(!active)return;state=null;publish([],false);void refresh();}};
}
function toLobbyItem(card){
 if(!card||!validID(card.id))throw Error('invalid R2 card');
 const {id,title,...fields}=card;const raw={...fields,code:id,name:fields.name||title,__r2Summary:true};
 if(typeof raw.startAt==='number'&&Number.isFinite(raw.startAt)){
  const when=new Date(raw.startAt+8*3600000).toISOString().slice(0,16).split('T');raw.eventDate=when[0];raw.startAt=when[1];
 }
 return raw;
}
const api=Object.freeze({enabled:ENABLED,create,toLobbyItem,createMeasurement,measurement,createSampledTransport,transportWindowActive,cohortWindowActive,canSubmitMeasurement,get transportEnabled(){return transportWindowActive();}});
if(typeof module==='object'&&module.exports)module.exports=api;else root.BXHHomepageR2=api;
})(typeof window==='undefined'?globalThis:window);
