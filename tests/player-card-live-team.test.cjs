const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

test('live membership wins over daily honor on repaint, leave and account switch',async()=>{
 let uid='a';
 const storage=new Map();
 const window={BXHTeamAdminPreview:{visible:()=>true},cloudSync:{readPlayerHonorC:async()=>{throw Error();}}};
 const cell={innerHTML:''};
 const card={dataset:{honorUid:'a'},querySelector:()=>cell,querySelectorAll:()=>[]};
 const document={hidden:true,addEventListener(){},querySelector:s=>s==='.hunter-card'?card:s==='[data-card-team]'?cell:null};
 const scope={window,document,currentAuthUid:()=>uid,esc:String,clearTimeout,
  ROLE_ICON_PLAYER:'',localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../modules/main-app/player-card.js'),'utf8'),scope);
 const api=window.BXHPlayerCard;
 const cache=team=>api.local('honor-C1',{at:Date.now(),team,rank:null,grade:null,title:null});
 const render=()=>api.html({},'');
 cache(null);
 assert.match(render(),/未加入/);
 api.hydrate();
 let finishEmblem;
 const pending=api.updateTeam('a',{id:'new',name:'新戰隊',preset:null},()=>new Promise(r=>{finishEmblem=r;}));
 assert.match(cell.innerHTML,/新戰隊/);
 assert.match(render(),/新戰隊/);
 assert.equal(api.local('honor-C1').team.name,'新戰隊');
 await new Promise(setImmediate);
 finishEmblem(null);
 await pending;
 uid='b';
 cache({id:'old',name:'舊戰隊'});
 assert.match(render(),/舊戰隊/);
 assert.doesNotMatch(render(),/新戰隊/);
 card.dataset.honorUid='b';api.hydrate();
 await api.updateTeam('b',null);
 assert.match(cell.innerHTML,/未加入/);
 assert.doesNotMatch(render(),/舊戰隊/);
 assert.equal(api.local('honor-C1').team,null);
});

test('teamRead waits for App Check and discards a session switch during verification',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../modules/cloud/cloud-runtime.js'),'utf8');
 const start=source.indexOf('  async function callEngagementFunction(');
 const end=source.indexOf('\n  }',start);
 assert.ok(start>=0&&end>start);
 const requests=[];
 let finish;
 const ctx=vm.createContext({
  firebaseUser:{uid:'a'},engagementSessionEpoch:1,authReady:true,authHandle:{currentUser:{uid:'a'}},
  functionsHandle:{},ENGAGEMENT_CALL_TIMEOUT_MS:30000,tryInitFirebase:async()=>true,withTimeout:p=>p,
  ensureHunterClashAppCheck:()=>new Promise(resolve=>{finish=resolve;}),
  fnx:{httpsCallable:(_service,name)=>async data=>{requests.push([name,data.action]);return {data:{team:null}};}}
 });
 vm.runInContext(source.slice(start,end+4),ctx);
 const mine=()=>ctx.callEngagementFunction('teamRead',{action:'mine'});
 const first=mine();
 await new Promise(setImmediate);
 assert.deepEqual(requests,[]);
 finish();await first;
 assert.deepEqual(requests,[['teamRead','mine']]);
 const second=mine();
 await new Promise(setImmediate);
 ctx.engagementSessionEpoch++;
 finish();await assert.rejects(second,/stale-session/);
 assert.equal(requests.length,1);
});
