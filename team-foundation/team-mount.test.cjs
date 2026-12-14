'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {mount}=require('./team-mount.js');
test('lobby preserves command rejection and retries failed reads without stale actions',async()=>{
 const realUI=require('./team-ui.js'),controllers=require('./team-controller.js');
 let last,render,panel,title,markup,click;
 const ui={...realUI,lobby:s=>(last=s,realUI.lobby(s))};
 function element(tag){
  return {tag,style:{},dataset:{},textContent:'',children:[],
   setAttribute(k,v){this[k]=v;},append(child){this.children.push(child);},
   closest(selector){return selector==='[data-team-action]'?this:null;}};
 }
 const container={...element('root'),ownerDocument:{createElement:element},
  addEventListener(k,fn){if(k==='click')click=fn;},removeEventListener(){},
  contains(el){return el===view||all().includes(el);},replaceChildren(){this.children=[];},
  querySelectorAll(){return [];},
  querySelector(s){if(s==='[data-member-title]')return title;
   if(s==='.bxh-team-ui:last-of-type')return panel;return null;},
  set innerHTML(html){
   markup=html;this.replaceChildren();panel=title=null;
   if(html.includes('<section class="bxh-team-ui">')){panel=element('section');this.append(panel);}
   if(html.includes('data-member-title')){
    title=element('h2');title.parentElement=panel;title.nextElementSibling=element('p');
    panel.append(title);panel.append(title.nextElementSibling);
   }
  }};
 const all=(node=container)=>node.children.flatMap(child=>[child,...all(child)]);
 const alerts=()=>all().filter(n=>n.role==='alert').length+(markup.match(/role="alert"/g)||[]).length;
 const team={id:'t',name:'青隊',memberCount:1,capacity:20,strength:80};
 const lists=[],members=[];
 const unexpected=()=>{throw Error('unexpected operation');};
 const api={command:unexpected,mine:unexpected,applications:unexpected,history:unexpected,
  async list(q){lists.push({...q});if([1,4].includes(lists.length))throw Error('temporary');
   return lists.length===5?{items:[],total:0}:{items:[team],total:1};},
  async members({teamId}){members.push(teamId);if(members.length===1)throw Error('temporary');
   return {...team,members:[{name:'青甲',role:'captain'}]};}};
 let view;
 const {controller,destroy}=mount({container,ui,api,controllers:{createTeamController(options){
  render=options.onChange;return controllers.createTeamController(options);
 }}});
 async function retry(action){
  const buttons=all().filter(n=>n.dataset.teamAction===action);
  assert.equal(buttons.length,1);assert.equal(buttons[0].disabled,false);
  await click({target:buttons[0]});
 }
 try{
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(lists.length,1);assert.equal(alerts(),1);assert.ok(last.error);
  assert.doesNotMatch(markup,/class="team-lobby-count"/);assert.equal(panel.children.length,1);
  await retry('retry-list');assert.deepEqual(lists,[{},{}]);assert.equal(alerts(),0);
  assert.match(markup,/青隊/);assert.equal(last.items.length,1);assert.equal(last.query,'');
  render({...controller.snapshot(),error:'戰隊已滿員。'});
  assert.equal(last.error,null);assert.equal(last.items.length,1);assert.match(markup,/青隊/);
  assert.equal(alerts(),1);assert.ok(all().some(n=>n.role==='alert'&&n.textContent==='戰隊已滿員。'));
  await controller.search({query:'BXH',mode:'review'});
  assert.equal(last.query,'BXH');assert.equal(last.mode,'review');
  await controller.search({query:'NEW'});
  assert.equal(last.error,'資料暫時無法載入，請重試。');assert.equal(alerts(),1);
  assert.doesNotMatch(markup,/class="team-lobby-count"|data-team-action="view"|青隊/);
  const note=panel.children.find(n=>n.tag==='section');
  assert.ok(note);assert.match(note.children[0].textContent,/未更新.*唯讀.*BXH/);
  assert.doesNotMatch(note.children[0].textContent,/NEW/);
  assert.deepEqual(all(note).filter(n=>n.tag==='li').map(n=>n.textContent),['青隊']);
  for(const n of [note,...all(note)]){
   assert.ok(['section','p','ul','li'].includes(n.tag));assert.equal(n.dataset.teamAction,undefined);
  }
  await retry('retry-list');assert.equal(lists.length,5);assert.deepEqual(lists[4],{query:'NEW'});
  assert.match(markup,/共 0 支戰隊/);assert.equal(alerts(),0);assert.equal(panel.children.length,0);
  await controller.search({});assert.match(markup,/data-team-action="view" data-team-id="t"/);
  view=element('button');view.dataset={teamAction:'view',teamId:'t'};
  await click({target:view});assert.deepEqual(members,['t']);assert.equal(alerts(),1);
  assert.match(title.textContent,/青隊/);assert.doesNotMatch(markup,/青甲/);
  await retry('retry-members');assert.deepEqual(members,['t','t']);assert.equal(lists.length,6);
  assert.equal(alerts(),0);assert.match(markup,/青甲/);assert.match(markup,/青隊/);
 }finally{destroy();}
});
test('frame form converts the selection and refuses unrecognized values',async()=>{
 let submit,payload,choice='7',prevented=0;
 const controller={search:async()=>{},dispose(){},snapshot:()=>({team:{id:'t'}}),operate:async(...args)=>{payload=args;}};
 const container={innerHTML:'',addEventListener:(event,fn)=>{if(event==='submit')submit=fn;},removeEventListener(){},replaceChildren(){},contains:()=>true,querySelectorAll:()=>[],ownerDocument:{createElement:()=>({setAttribute(){}})},append(){}};
 const original=global.FormData;global.FormData=class{get(){return choice;}};
 try{
  mount({container,ui:{css:'',tabs:()=>'',lobby:()=>''},controllers:{createTeamController:()=>controller},api:{}});
  const form={dataset:{teamForm:'frame'},closest:()=>form};const event={target:form,preventDefault:()=>prevented++};
  await submit(event);assert.deepEqual(payload,['frame','t',{frame:7}]);choice='';await submit(event);assert.equal(payload[2].frame,null);
  payload=null;choice='9';await submit(event);assert.equal(payload,null);assert.equal(prevented,3);
 }finally{global.FormData=original;}
});
test('captain image preview revokes old URLs and ignores results after unmount',async()=>{
 let change,resolveNext,created=0;const revoked=[],img={hidden:true},status={};let prepare=async()=>({});
 const oldEmblem=global.BXHTeamEmblem,oldCreate=global.URL.createObjectURL,oldRevoke=global.URL.revokeObjectURL;
 global.BXHTeamEmblem={prepare:file=>prepare(file)};global.URL.createObjectURL=()=>`blob:test${++created}`;global.URL.revokeObjectURL=url=>revoked.push(url);
 const controller={search:async()=>{},dispose(){},snapshot:()=>({team:{role:'captain'}})};
 const container={addEventListener:(name,fn)=>{if(name==='change')change=fn;},removeEventListener(){},replaceChildren(){},contains:()=>true,querySelector:s=>s.includes('preview')?img:status};
 try{
  const mounted=mount({container,ui:{},controllers:{createTeamController:()=>controller},api:{}});const input={hasAttribute:()=>true,files:[{type:'image/png'}]};
  await change({target:input});assert.equal(img.hidden,false);assert.equal(img.src,'blob:test1');assert.match(status.textContent,/尚未儲存/);
  prepare=()=>new Promise(resolve=>{resolveNext=resolve;});const pending=change({target:input});assert.deepEqual(revoked,['blob:test1']);mounted.destroy();resolveNext({});await pending;assert.equal(created,1);
 }finally{global.BXHTeamEmblem=oldEmblem;global.URL.createObjectURL=oldCreate;global.URL.revokeObjectURL=oldRevoke;}
});
test('captain uploads only the prepared preview through controller',async()=>{
 let change,click,operation;const img={hidden:true},status={},button={disabled:true,dataset:{teamAction:'emblem-upload'}};button.closest=()=>button;
 const oldEmblem=global.BXHTeamEmblem,oldCreate=global.URL.createObjectURL,oldRevoke=global.URL.revokeObjectURL;
 global.BXHTeamEmblem={prepare:async()=>new Blob(['abc'],{type:'image/webp'})};global.URL.createObjectURL=()=> 'blob:test';global.URL.revokeObjectURL=()=>{};
 const controller={search:async()=>{},dispose(){},snapshot:()=>({team:{id:'t',role:'captain'}}),operate:async(...args)=>(operation=args,{ok:true})};
 const container={addEventListener:(name,fn)=>{if(name==='change')change=fn;if(name==='click')click=fn;},removeEventListener(){},replaceChildren(){},contains:()=>true,querySelector:s=>s.includes('preview')?img:s.includes('status')?status:button};
 try{
  const mounted=mount({container,ui:{},controllers:{createTeamController:()=>controller},api:{}});const input={hasAttribute:()=>true,files:[{type:'image/png'}]};await change({target:input});assert.equal(button.disabled,false);
  await click({target:button});assert.deepEqual(operation,['emblem','t',{base64:'YWJj'}]);assert.match(status.textContent,/已儲存/);mounted.destroy();
 }finally{global.BXHTeamEmblem=oldEmblem;global.URL.createObjectURL=oldCreate;global.URL.revokeObjectURL=oldRevoke;}
});
test('image refresh of the same team preserves the captain preview',async()=>{
 let change,render,revoked=0;const img={},status={},button={disabled:true},team={id:'t',role:'captain'};
 const oldEmblem=global.BXHTeamEmblem,oldCreate=global.URL.createObjectURL,oldRevoke=global.URL.revokeObjectURL;
 global.BXHTeamEmblem={prepare:async()=>new Blob(['abc'])};global.URL.createObjectURL=()=> 'blob:preview';global.URL.revokeObjectURL=()=>revoked++;
 const controller={search:async()=>{},dispose(){},snapshot:()=>({team})};
 const container={innerHTML:'',addEventListener:(name,fn)=>{if(name==='change')change=fn;},removeEventListener(){},replaceChildren(){},contains:()=>true,querySelectorAll:()=>[],querySelector:s=>s.includes('preview')?img:s.includes('status')?status:button};
 try{
  const mounted=mount({container,ui:{css:'',tabs:()=>'',myTeam:()=>''},controllers:{createTeamController:({onChange})=>(render=onChange,controller)},api:{}});
  await change({target:{hasAttribute:()=>true,files:[{}]}});render({screen:'mine',team,loaded:true,loading:false,busy:false});assert.equal(img.src,'blob:preview');assert.equal(button.disabled,false);assert.equal(revoked,0);mounted.destroy();assert.equal(revoked,1);
 }finally{global.BXHTeamEmblem=oldEmblem;global.URL.createObjectURL=oldCreate;global.URL.revokeObjectURL=oldRevoke;}
});
test('creation with a custom image prepares it before create and uploads to the new team',async()=>{
 let submit,team=null;const calls=[],oldForm=global.FormData,oldEmblem=global.BXHTeamEmblem;
 global.FormData=class{get(name){return {name:'新戰隊',presetId:'bolt',presetColor:'#11AA22',customEmblem:{size:3}}[name];}};global.BXHTeamEmblem={prepare:async()=>new Blob(['abc'],{type:'image/webp'})};
 const controller={search:async()=>{},dispose(){},snapshot:()=>({team,screen:team?'mine':'create'}),operate:async(action,id,extra)=>{calls.push({action,id,extra});if(action==='create')team={id,role:'captain'};return {ok:true};}};
 const container={contains:()=>true,addEventListener:(name,fn)=>{if(name==='submit')submit=fn;},removeEventListener(){},replaceChildren(){}};
 try{mount({container,ui:{},controllers:{createTeamController:()=>controller},api:{}});const form={dataset:{teamForm:'create'},closest:()=>form};await submit({target:form,preventDefault(){}});assert.equal(calls.length,2);assert.equal(calls[0].action,'create');assert.deepEqual(calls[0].extra.preset,{id:'bolt',color:'#11AA22'});assert.equal(calls[1].action,'emblem');assert.equal(calls[1].id,calls[0].id);assert.equal(calls[1].extra.base64,'YWJj');}
 finally{global.FormData=oldForm;global.BXHTeamEmblem=oldEmblem;}
});
