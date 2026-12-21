window.BXHNoelWelcome = card=>{
 if(document.documentElement.dataset.bxhTheme!=='noel'){
  if(card.dataset.noel){
   card.querySelector('h2').innerHTML='Welcome to <span>BXH Arena</span>';
   card.querySelector('p').textContent='Have a nice day!';
   card.querySelector('.welcome-confirm').textContent='確認';
   delete card.dataset.noel;
  }
  return;
 }
 card.dataset.noel='1';
 card.querySelector('h2').innerHTML='<span>✦　BXH ARENA　✦</span>Merry Christmas';
 card.querySelector('p').innerHTML='願你今晚有個好對手，<br>也有一場值得記住的比賽。';
 card.querySelector('.welcome-confirm').textContent='進入賽事大廳';
};
