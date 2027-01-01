window.BXHLobbyWelcome=(()=>{
  const ordinaryEntry=!location.search && !location.hash;
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'});
  const dismissed=new Map();
  let card,owner,day;
  function remove(){card?.remove();card=null;}
  function sync(uid){
    if(!uid||!ordinaryEntry||history.state?.bxhWatchV15){remove();return;}
    const today=date.format(new Date());
    if(card && owner===uid && day===today)return;
    remove();
    const key='bxh.lobbyWelcome.day.v1.'+uid;
    if(dismissed.get(uid)===today)return;
    try{if(localStorage.getItem(key)===today)return;}catch{}
    owner=uid;day=today;
    card=document.createElement('aside');
    card.className='bxh-lobby-welcome';
    card.setAttribute('aria-label','Welcome to BXH Arena');
    card.innerHTML='<button type="button" class="welcome-close" aria-label="關閉迎賓">×</button><div class="welcome-message"><h2>Welcome to <span>BXH Arena</span></h2><p>Have a nice day!</p></div><div class="welcome-actions"><label><input type="checkbox"> 本日不再顯示</label><button type="button" class="welcome-confirm">確認</button></div><footer>戰鬥陀螺賽事系統</footer>';
    const optOut=card.querySelector('input');
    function updateOptOut(){
      const now=date.format(new Date());
      try {
        if(optOut.checked) localStorage.setItem(key,now);
        else if(localStorage.getItem(key)===now) localStorage.removeItem(key);
      } catch {}
    }
    optOut.onchange=updateOptOut;
    function close(){
      const now=date.format(new Date());
      dismissed.set(uid,now);
      updateOptOut();
      remove();
    }
    card.querySelector('.welcome-close').onclick=close;
    card.querySelector('.welcome-confirm').onclick=close;
    document.getElementById('app').before(card);
  }
  return {sync};
})();
