// Navigation only. Tournament access and cleanup stay in the original watch actions.
window.BXHWatchReturn=(()=>{
  'use strict';
  const key='bxhWatchV15';
  const tabs=['live','bracket','ladder'];
  let selection=null, active=null, cancel=()=>{}, goingBack=false, replay=null;
  const owner=()=>currentRole==='guest'?'guest':currentRole==='player'&&currentAuthUid()?'player:'+currentAuthUid():null;
  const screen=()=>appPhase==='guest-lobby'?'guest-lobby':appPhase==='player-center'?
    (playerActiveTab==='registered'?'player-registered':playerActiveTab==='home'?'player-center':null):null;
  function choose(scope){selection={owner:owner(),scope};}
  function schedule(rows,highlights={}){
    const kids=rows.filter(r=>r.familyPlayerId),self=rows.filter(r=>!r.familyPlayerId);
    if(!kids.length||!self.length)return {html:'',rows};
    const child=selection?.owner===owner()&&selection.scope==='kids';
    const badge=(id,on)=>{
      const matches=highlights[id]||[];
      if(on||!matches.length)return '';
      const text=matches.length>1?matches.length+' 場':({soon:'下一場',called:'準備上場',playing:'比賽中'})[matches[0]];
      return text?'<span class="arena-next">'+text+'</span>':'';
    };
    const button=(id,label,on)=>'<button type="button" class="btn '+(on?'btn-primary':'btn-ghost')+'" style="flex:1 1 0;min-height:44px" data-action="schedule-scope" data-scope="'+id+'" aria-pressed="'+on+'">'+label+badge(id,on)+'</button>';
    return {html:'<div class="btn-row" role="group" aria-label="參賽者" style="display:flex;margin:10px 0">'+button('self','本人',!child)+button('kids','兒童',child)+'</div>',rows:child?kids:self};
  }
  const card=b=>b.closest('.my-schedule-card')?.dataset.queueKey||'';
  const kind=b=>b.closest('.queue-dashboard')?'queue':b.closest('.my-schedule-card')?'schedule':'lobby';
  function top(b){
    let y=b.getBoundingClientRect().top;
    for(let n=b;n;n=n.parentElement){
      const transform=getComputedStyle(n).transform;
      if(transform!=='none'&&window.DOMMatrix)y-=new DOMMatrix(transform).m42;
    }
    return y;
  }
  function capture(b){
    if(!owner()||!screen()||!b.closest?.('.my-schedule-card,[data-lobby-code]'))return null;
    return {id:Date.now()+':'+Math.random(),owner:owner(),source:screen(),code:b.dataset.code,
      card:card(b),kind:kind(b),view:b.dataset.view,y:top(b),
      scope:document.querySelector('[data-action="schedule-scope"][aria-pressed="true"]')?.dataset.scope,
      sections:{...lobbySectionExpanded},
      folds:[...document.querySelectorAll('details[data-lobby-code]')].map(d=>[d.dataset.lobbyCode,d.open])};
  }
  function write(method,a){
    try{history[method]({...history.state,[key]:a},'');return true;}catch{return false;}
  }
  function joined(a){
    if(!a||a.owner!==owner()||a.source!==publicWatchReturnContext||a.code!==state.cloudCode)return;
    if(replay&&replay.id===history.state?.[key]?.id&&replay.code===a.code&&replay?.owner===a.owner){
      active=replay;replay=null;activeTab=active.tab;return;
    }
    replay=null;
    if(write('replaceState',a)&&write('pushState',{...a,tab:activeTab}))active=a;
  }
  function switched(tab){
    if(active&&publicWatchReturnContext&&tabs.includes(tab)&&history.state?.[key]?.id===active.id)
      write('replaceState',{...active,tab});
  }
  function back(){
    if(!active||active.owner!==owner()||active.code!==state.cloudCode||history.state?.[key]?.id!==active.id)return false;
    if(!goingBack){goingBack=true;history.back();}
    return true;
  }
  function settings(a){
    if(a.scope)choose(a.scope);
    for(const k of Object.keys(lobbySectionExpanded)){
      if(typeof a.sections[k]==='boolean'||a.sections[k]===null)lobbySectionExpanded[k]=a.sections[k];
    }
  }
  function locate(a,forward=false){
    cancel();
    const folds=new Map(a.folds);
    const events=['pointerdown','wheel','keydown','touchstart'];
    let frame,timer,settled;
    const checks=[];
    const observer=new MutationObserver(()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(place);});
    function stop(){
      checks.forEach(clearTimeout);observer.disconnect();cancelAnimationFrame(frame);clearTimeout(timer);clearTimeout(settled);
      for(const t of events)document.removeEventListener(t,stop,true);
    }
    function place(){
      if(a.owner!==owner()||a.source!==screen())return stop();
      for(const d of document.querySelectorAll('details[data-lobby-code]')){
        if(folds.has(d.dataset.lobbyCode))d.open=folds.get(d.dataset.lobbyCode);
      }
      const b=[...document.querySelectorAll('[data-action="switch-to-player-watch"]')].find(n=>
        n.dataset.code===a.code&&card(n)===a.card&&kind(n)===a.kind&&n.dataset.view===a.view);
      if(!b||!b.getClientRects().length)return;
      if(forward){stop();replay=a;b.click();return;}
      let p=b.parentElement;
      while(p&&p!==document.body&&!(p.scrollHeight>p.clientHeight&&/auto|scroll/.test(getComputedStyle(p).overflowY)))p=p.parentElement;
      const root=p&&p!==document.body?p:document.scrollingElement;
      root.scrollTop+=b.getBoundingClientRect().top-a.y;
      if(document.activeElement!==b)b.focus({preventScroll:true});
      if(!settled){
        // Late lobby layout and sticky bars can move a card without a DOM mutation.
        for(const ms of [100,320,600,1000])checks.push(setTimeout(place,ms));
        settled=setTimeout(stop,1500);
      }
    }
    cancel=stop;
    for(const t of events)document.addEventListener(t,stop,{capture:true,passive:true});
    observer.observe(document.body,{childList:true,subtree:true});
    timer=setTimeout(stop,10000);frame=requestAnimationFrame(place);
  }
  window.addEventListener('popstate',e=>{
    goingBack=false;cancel();replay=null;
    const a=e.state?.[key];
    if(!a||a.owner!==owner())return;
    if(!a.tab&&active?.id===a.id&&appPhase==='app'&&publicWatchReturnContext===a.source&&state.cloudCode===a.code){
      active=null;settings(a);
      handleAction('back-from-public-watch',document.querySelector('[data-action="back-from-public-watch"]'));
      locate(a);
    }else if(tabs.includes(a.tab)&&screen()===a.source&&!publicWatchReturnContext){
      settings(a);render();locate(a,true);
    }
  });
  function resume(){
    const a=history.state?.[key];
    if(!a||a.owner!==owner()||!tabs.includes(a.tab)||!Array.isArray(a.folds))return false;
    if(currentRole==='guest'){
      if(state.cloudCode!==a.code||a.source!=='guest-lobby')return false;
      active=a;publicWatchReturnContext=a.source;activeTab=a.tab;return true;
    }
    if(!['player-center','player-registered'].includes(a.source))return false;
    settings(a);appPhase='player-center';playerActiveTab=a.source==='player-registered'?'registered':'home';
    locate(a,true);return true;
  }
  return {schedule,choose,capture,joined,switched,back,resume};
})();
