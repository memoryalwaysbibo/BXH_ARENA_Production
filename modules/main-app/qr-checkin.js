(function(){
  'use strict';
  let historyKey='',historyCache=new Map(),historyOpened=new Set();
  let ctx=null,boundKey='',modal=false,busy=false,settings=null,rows=[],message='',timer=null,scanStarted='',scanResult=null,scanBusy=false,scanPlayers=null;
  // Display-only preferences. Never refresh or submit attendance on a zoom action.
  const zoomKey='bxh.qr-checkin.zoom';
  const zoomOptions=[100,150,200];
  let zoom=100,fullDisplay=null;
  try{const saved=Number(window.localStorage.getItem(zoomKey));if(zoomOptions.includes(saved))zoom=saved;}catch{}
  function zoomControls(){return '<div data-qr-zoom-controls style="display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin:8px 0"><span style="align-self:center">QR 大小</span>'+zoomOptions.map(n=>'<button type="button" class="btn btn-ghost" data-qr-checkin="zoom-'+n+'" aria-pressed="'+(zoom===n)+'" style="min-height:44px;color:#111;border:1px solid #777;background:'+(zoom===n?'#dbeafe':'#fff')+'">'+n+'%</button>').join('')+'</div>';}
  function drawCode(id,fullscreen=false){
    const box=document.getElementById(id);if(!box||!modal||!settings?.enabled)return;
    const width=box.clientWidth;
    const maxSize=Math.floor(Math.min(width*.84,fullscreen?Math.max(80,window.innerHeight-180)*.84:Infinity));
    const size=Math.max(1,Math.min(fullscreen?Infinity:280*zoom/100,maxSize));
    box.style.paddingBlock=Math.ceil(size*.08)+'px';
    if(box.dataset.qrSize!==String(size)){delete box.dataset.url;box.dataset.qrSize=String(size);}
    ctx.qr(id,qrUrl(),size);
  }
  function drawDisplays(){
    if(!modal||!settings?.enabled){closeFullDisplay();return;}
    drawCode('qr-checkin-code');
    if(fullDisplay)drawCode('qr-checkin-full-code',true);
  }
  function setZoom(value){
    if(!zoomOptions.includes(value)||!modal||!settings?.enabled)return;
    zoom=value;try{window.localStorage.setItem(zoomKey,String(zoom));}catch{}
    for(const b of document.querySelectorAll('[data-qr-zoom-controls] button')){
      const active=b.dataset.qrCheckin==='zoom-'+zoom;b.setAttribute('aria-pressed',String(active));b.style.background=active?'#dbeafe':'#fff';
    }
    const manager=document.getElementById('qr-checkin-manager');
    if(manager)manager.style.maxWidth=(zoom===100?420:zoom===150?580:760)+'px';
    drawDisplays();
  }
  function closeFullDisplay(){
    if(!fullDisplay)return;
    const old=fullDisplay;fullDisplay=null;
    if(document.fullscreenElement&&old.contains(document.fullscreenElement))document.exitFullscreen?.().catch(()=>{});
    old.remove();
  }
  function openFullDisplay(){
    if(!modal||!settings?.enabled||fullDisplay)return;
    const dialog=document.createElement('dialog');
    dialog.setAttribute('aria-label','全螢幕 QR 報到');
    dialog.style.cssText='position:fixed;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;border:0;background:#fff;color:#111;padding:12px;overflow:auto;text-align:center;z-index:2147483647';
    dialog.innerHTML='<div style="background:#fff;color:#111;min-height:100%;text-align:center;box-sizing:border-box;overflow:auto;padding:8px"><button type="button" data-qr-checkin="exit-fullscreen" style="min-height:44px;padding:8px 16px;background:#eee;color:#111;border:1px solid #777;border-radius:8px">返回報到管理</button><h3 style="color:#111!important;margin:8px 0">正取選手掃碼報到</h3><div id="qr-checkin-full-code" style="display:flex;justify-content:center;background:#fff"></div><p style="color:#555;margin:4px 0">QR 每 45 秒更新，請掃描現場畫面</p></div>';
    dialog.addEventListener('cancel',e=>{e.preventDefault();closeFullDisplay();});
    document.body.appendChild(dialog);fullDisplay=dialog;
    // The dialog also works on tablets without the native Fullscreen API.
    if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
    drawDisplays();
    const stage=dialog.firstElementChild;
    if(stage.requestFullscreen)stage.requestFullscreen().catch(()=>{});
  }
  window.addEventListener?.('resize',drawDisplays);
  const errorText=(e,action='manage')=>{
    const reason=e?.details&&typeof e.details==='object'?e.details.reason:e?.details;
    const raw=[e?.message||e,reason,e?.code].filter(Boolean).map(String).join(' ');
    if(raw.includes('app-check-unavailable'))return '網站驗證未完成，請重新整理後再掃描現場 QR；若仍無法報到，請洽工作人員協助。';
    if(raw.includes('permission-denied')&&action==='scan')return '報到請求未通過驗證，請重新整理後再掃描現場 QR；若仍無法報到，請洽工作人員協助。';
    for(const [key,label] of Object.entries({
      'not-confirmed':'您目前不在正取名單，請洽現場工作人員協助。',
      'ambiguous-player':'帳號對應多位選手，請洽工作人員人工報到。',
      'qr-expired':'報到 QR 已過期，請重新掃描現場 QR。',
      'invalid-qr':'報到 QR 無效，請重新掃描現場 QR。',
      'checkin-closed':'目前未開放報到，請洽現場工作人員。',
      'feature-unavailable':'本場 QR 報到尚未啟用。',
      'onsite-integration-required':'本場使用現場抽籤，請由工作人員人工報到。',
      'permission-denied':'您沒有本場報到管理權限。'
    }))if(raw.includes(key))return label;
    return '報到結果尚未確認，請重試或洽工作人員查核。';
  };
  function identity(){return ctx?.uid()||'';}
  function key(){return identity()+':'+(ctx?.state().cloudCode||'');}
  async function call(payload){return window.engagementService.tournamentOperation('tournamentCheckin',payload);}
  function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function time(ms){return ms?new Date(ms).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):'既有人工報到，尚無時間紀錄';}
  function entry(){
    const u=new URL(location.href),code=u.searchParams.get('checkin'),token=u.searchParams.get('checkinToken');
    return code&&token&&/^BXH-[A-Z0-9]{4,16}$/.test(code)?{code,token}:null;
  }
  // Route within the current origin to preserve the existing authenticated session.
  function parseUrl(value){
    try{
      const u=new URL(String(value||''),location.href),here=new URL(location.href);
      const code=u.searchParams.get('checkin'),token=u.searchParams.get('checkinToken');
      if(u.origin!==here.origin||!['http:','https:'].includes(u.protocol)||!code||!/^BXH-[A-Z0-9]{4,16}$/.test(code)||!token||token.length>2048)return null;
      return {code,token};
    }catch{return null;}
  }
  function acceptUrl(value){
    const e=parseUrl(value);if(!e||scanBusy||!ctx)return false;
    const u=new URL(location.href);u.search='';u.hash='';
    u.searchParams.set('checkin',e.code);u.searchParams.set('checkinToken',e.token);
    scanStarted='';scanResult=null;scanPlayers=null;
    history.replaceState(null,'',u.href);
    ctx.render();
    return true;
  }
  function qrUrl(){const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('checkin',ctx.state().cloudCode);u.searchParams.set('checkinToken',settings.token);return u.href;}
  async function refresh(loadHistory=true){
    const k=key(),code=ctx.state().cloudCode;
    const s=await call({action:'status',code});
    const history=loadHistory?await call({action:'history',code}):null;
    if(!modal||key()!==k)return;
    settings=s;if(history)rows=history.records||[];
    ctx.render();
    setTimeout(()=>{if(modal&&key()===k&&settings===s)drawDisplays();},0);
    clearTimeout(timer);
    timer=setTimeout(()=>{if(modal&&key()===k)refresh(false).catch(e=>{settings=null;message=errorText(e);ctx.render();});},45000);
  }
  async function open(){
    modal=true;settings=null;rows=[];message='正在讀取報到資料…';ctx.render();
    try{await refresh();message='';}catch(e){message=errorText(e);}
    ctx.render();
  }
  async function configure(enabled){
    const k=key();busy=true;ctx.render();
    try{await call({action:'configure',code:ctx.state().cloudCode,enabled});if(key()!==k)return;await refresh();message='';}
    catch(e){if(key()===k)message=errorText(e);}
    finally{busy=false;ctx.render();}
  }
  async function manual(player,checkedIn){
    if(busy)return;
    const k=key(),code=ctx.state().cloudCode,operationId=crypto.randomUUID();
    busy=true;ctx.render();
    try{
      const r=await call({action:checkedIn?'manual':'revoke',code,playerId:player.id,operationId});
      if(key()!==k)return;
      if(r.ok!==true)throw Error('not-confirmed');
      // Reload server state; never save an old local snapshot after success.
      const remote=await window.cloudSync.joinRoom(code);
      if(key()!==k)return;
      if(remote?.ok!==true)throw Error('readback-failed');
      ctx.applyRemote(remote.data);ctx.toast(checkedIn?'報到成功':'已撤銷報到');
    }catch(e){if(key()===k)ctx.toast(errorText(e),true);}
    finally{busy=false;ctx.render();}
  }
  async function scan(force=false,playerId){
    const e=entry(),uid=identity();if(!e||!uid||scanBusy)return;
    const k=uid+':'+e.code+':'+e.token;
    if(!force&&scanStarted===k)return;
    scanStarted=k;scanBusy=true;scanResult=null;ctx.render();
    try{
      if(playerId===undefined){
        const candidates=await call({action:'candidates',...e});
        if(identity()!==uid||entry()?.token!==e.token)return;
        if(candidates.ok!==true||!Array.isArray(candidates.players))throw Error('not-confirmed');
        scanPlayers=candidates.players;
        if(scanPlayers.length===0)throw Error('not-confirmed');
        if(scanPlayers.some(p=>p.family)||scanPlayers.length>1)return;
        playerId=scanPlayers[0].id;
      }
      const r=await call({action:'scan',...e,playerId});
      if(identity()!==uid||entry()?.token!==e.token)return;
      if(r.ok!==true)throw Error('not-confirmed');
      scanResult=r;
      if(scanPlayers?.some(p=>p.family)||scanPlayers?.length>1){
        scanPlayers=scanPlayers.map(p=>p.id===playerId?{...p,checkedIn:true}:p);
      }else clearEntry();
    }catch(error){if(identity()===uid)scanResult={error:errorText(error,'scan')};}
    finally{scanBusy=false;ctx.render();}
  }
  function clearEntry(){const url=new URL(location.href);url.searchParams.delete('checkin');url.searchParams.delete('checkinToken');history.replaceState(null,'',url.href);}
  function renderEntry(){
    const e=entry();
    if(!e&&!scanResult&&!scanBusy)return '';
    if(e&&!identity())return '<section class="panel" role="status"><b>現場報到</b><p>請先登入您的 ARENA 帳號，登入後確認本人及家庭兒童的報到資格。</p></section>';
    if(e&&!scanStarted&&!scanBusy)setTimeout(()=>scan(),0);
    const r=scanResult;
    if(scanPlayers&&(scanPlayers.some(p=>p.family)||scanPlayers.length>1))return '<section class="panel" aria-live="polite"><h2>選擇報到對象</h2><p>請逐位選擇本次到場的選手。</p>'+scanPlayers.map(p=>'<p><button class="btn btn-primary" data-qr-checkin="select" data-player-id="'+esc(p.id)+'" '+(scanBusy||p.checkedIn?'disabled':'')+'>'+esc(p.name)+'（'+(p.family?'家庭兒童':'本人')+'）'+(p.checkedIn?'｜已報到':'｜報到')+'</button></p>').join('')+(scanBusy?'<p>正在確認報到…</p>':r?.error?'<p role="alert">'+esc(r.error)+'</p>':r?'<p>'+esc(r.name)+'｜'+(r.already?'已完成報到':'報到成功')+'</p>':'')+'<button class="btn btn-ghost" data-qr-checkin="retry" '+(scanBusy?'disabled':'')+'>重新確認名單</button><button class="btn btn-primary" data-qr-checkin="dismiss" '+(scanBusy?'disabled':'')+'>完成</button></section>';
    return '<section class="panel" role="status" aria-live="polite"><h2>'+(!r?'正在確認報到…':r.error?'報到尚未完成':r.already?'您已完成報到':'報到成功')+'</h2>'+(r?.error?'<p>'+esc(r.error)+'</p><button class="btn btn-primary" data-qr-checkin="retry">重試</button><button class="btn btn-ghost" data-qr-checkin="dismiss">返回</button>':r?'<p>'+esc(r.name)+'｜'+esc(r.eventName||'')+'｜'+esc(r.code||e?.code||scanStarted.split(':')[1])+'</p><p>'+esc(time(r.currentAt))+'（台灣時間）</p><button class="btn btn-primary" data-qr-checkin="dismiss">完成</button>':'')+'</section>';
  }
  function attendanceDetails(player){
    if(!ctx||!player?.id)return '';
    const id=String(player.id),cached=historyCache.get(id),records=cached?.records||[],latest=records[0];
    const method={qr:'QR 報到',manual:'人工報到'}[player.checkinMethod]||'未記錄';
    const date=x=>x?time(x):'未記錄';
    const actor=latest?(latest.actorName||'未記錄')+'／'+(latest.actorRole||'未記錄'):'按需讀取';
    const status=latest&&typeof latest.checkedIn==='boolean'?(latest.checkedIn===(player.checkedIn===true)?'已核對歷程':'名單與歷程有差異'):'尚未核對歷程';
    return '<details class="attendance-detail" data-attendance-detail="'+esc(id)+'" '+(historyOpened.has(id)?'open':'')+'><summary>詳細報到資訊</summary><p>方式：'+esc(method)+'｜首次：'+esc(date(player.checkinFirstAt))+'｜最後：'+esc(date(latest?.at??player.checkinAt))+'</p><p>經手人／角色：'+esc(actor)+'｜'+esc(status)+'</p><div>'+records.map(r=>'<p>'+esc(({scan:'QR 報到',manual:'人工報到',revoke:'取消報到'})[r.action]||r.action)+'｜'+esc(date(r.at))+'｜'+esc(r.actorName||'未記錄')+'（'+esc(r.actorRole||'未記錄')+'）</p>').join('')+'</div>'+(cached?.error?'<p role="alert">'+esc(cached.error)+'</p>':'')+(!cached||cached.error||cached.nextCursor?'<button type="button" class="btn btn-ghost btn-sm" data-qr-checkin="player-history" data-player-id="'+esc(id)+'" '+(cached?.busy?'disabled':'')+'>'+(cached?.busy?'讀取中…':cached?.nextCursor?'讀取下一頁':'讀取歷程')+'</button>':cached.busy?'<p>讀取中…</p>':records.length?'':'<p>沒有已記錄的報到歷程</p>')+'</details>';
  }
  async function loadAttendanceHistory(id){
    const k=historyKey,code=ctx?.state().cloudCode;
    if(!code||!(ctx.state().players||[]).some(p=>String(p.id)===id))return;
    let cached=historyCache.get(id);if(cached?.busy||cached&&!cached.error&&cached.nextCursor===null)return;
    if(!cached)cached={records:[],nextCursor:undefined,busy:false,error:''};
    cached.busy=true;cached.error='';historyCache.set(id,cached);historyOpened.add(id);ctx.render();
    try{const r=await call({action:'history',code,playerId:id,limit:25,...(cached.nextCursor?{cursor:cached.nextCursor}:{})});
      if(historyKey!==k)return;if(r?.ok!==true||r.playerId!==id||!Array.isArray(r.records))throw Error('history-unconfirmed');
      cached.records.push(...r.records);cached.nextCursor=r.nextCursor??null;
    }catch(e){if(historyKey===k)cached.error=errorText(e);}
    finally{if(historyKey===k){cached.busy=false;ctx.render();}}
  }
  document.addEventListener('toggle',event=>{const detail=event.target;if(detail?.matches?.('[data-attendance-detail]')){const id=detail.getAttribute('data-attendance-detail');if(detail.open)historyOpened.add(id);else historyOpened.delete(id);}},true);
  function renderModal(){
    if(!modal)return '';
    if(settings?.enabled)setTimeout(drawDisplays,0);else closeFullDisplay();
    const s=ctx.state(),players=s.players||[];
    return '<div class="modal-overlay"><div class="modal-box" id="qr-checkin-manager" style="max-width:'+(zoom===100?420:zoom===150?580:760)+'px" role="dialog" aria-modal="true" aria-label="現場報到"><h2>現場報到</h2><p>'+esc(s.meta?.name)+'｜'+esc(s.cloudCode)+'</p><p>正取 '+players.length+' 人｜已報到 '+players.filter(p=>p.checkedIn).length+' 人｜未報到 '+players.filter(p=>!p.checkedIn).length+' 人</p>'+
      '<div class="btn-row"><button class="btn btn-primary" data-qr-checkin="'+(settings?.enabled?'stop':'start')+'" '+(busy||!settings?'disabled':'')+'>'+(settings?.enabled?'停止報到':'開始報到')+'</button><button class="btn btn-ghost" data-qr-checkin="refresh" '+(busy?'disabled':'')+'>更新紀錄</button><button class="btn btn-ghost" data-qr-checkin="fullscreen" '+(!settings?.enabled?'disabled':'')+'>全螢幕 QR</button></div>'+
      (settings?.enabled?'<div id="qr-checkin-display" style="text-align:center;background:#fff;color:#111;padding:12px"><h3 style="color:#111!important">正取選手掃碼報到</h3>'+zoomControls()+'<div id="qr-checkin-code" style="display:flex;justify-content:center;background:#fff"></div><p>QR 每 45 秒更新，請掃描現場畫面</p></div>':'<p>QR 報到未開放</p>')+
      '<p role="status">'+esc(message)+'</p><h3>最近 100 筆報到異動</h3><div style="max-height:240px;overflow:auto">'+rows.map(r=>'<p>'+esc(r.name||'報到窗口')+'｜'+esc(({scan:'QR 報到',manual:'人工報到',revoke:'撤銷報到',open:'開啟報到',close:'停止報到'})[r.action]||r.action)+'｜'+esc(time(r.at))+'<br><small>'+((r.playerId||r.accountUid)?'選手帳號：'+esc(r.accountUid||'無連結帳號')+'｜':'')+'操作帳號：'+esc(r.actorUid)+'｜經手人：'+esc(r.actorName||'未記錄')+'｜角色：'+esc(r.actorRole||'未記錄')+'</small></p>').join('')+'</div><p class="hint">備取請先由工作人員移入正取，再掃碼或人工報到。</p><button class="btn btn-ghost btn-block" data-qr-checkin="close">關閉</button></div></div>';
  }
  document.addEventListener('click',async event=>{
    const b=event.target.closest('[data-qr-checkin]');if(!b||!ctx)return;
    event.preventDefault();event.stopImmediatePropagation();
    const a=b.dataset.qrCheckin;
    if(a==='player-history')await loadAttendanceHistory(String(b.dataset.playerId||''));
    if(a==='open')await open();
    if(a==='close'){modal=false;closeFullDisplay();clearTimeout(timer);ctx.render();}
    if(a==='start'||a==='stop')await configure(a==='start');
    if(a==='refresh'){try{await refresh();}catch(e){message=errorText(e);ctx.render();}}
    if(a==='fullscreen')openFullDisplay();
    if(a==='exit-fullscreen')closeFullDisplay();
    if(a.startsWith('zoom-'))setZoom(Number(a.slice(5)));
    if(a==='select'&&!scanBusy)await scan(true,b.dataset.playerId);
    if(a==='retry')await scan(true);
    if(a==='dismiss'&&!scanBusy){clearEntry();scanResult=null;scanPlayers=null;ctx.render();}
  },true);
  window.BXHQrCheckin={
    bind(context){
      ctx=context;
      const loginNotice=document.getElementById('qr-checkin-login-notice');
      if(loginNotice)loginNotice.hidden=!entry()||!!identity();
      const nextKey=key(),nextHistoryKey=JSON.stringify([nextKey,ctx.state().id,ctx.state().qrCheckinRevision]);
      if(historyKey!==nextHistoryKey){historyKey=nextHistoryKey;historyCache=new Map();historyOpened=new Set();}
      if(boundKey!==nextKey){modal=false;closeFullDisplay();settings=null;scanStarted='';scanResult=null;scanPlayers=null;clearTimeout(timer);boundKey=nextKey;}
      if(entry()&&identity()&&!scanBusy)setTimeout(()=>scan(),0);
    },
    button(){return '<button class="btn btn-primary" data-qr-checkin="open">現場報到 QR／紀錄</button>';},
    renderEntry,renderModal,manual,parseUrl,acceptUrl,attendanceDetails,
    managed(){return ctx?.state().qrCheckinManaged===true;}
  };
})();
