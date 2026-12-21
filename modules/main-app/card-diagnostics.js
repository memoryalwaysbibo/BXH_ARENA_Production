// Loaded only on demand. This dialog uses local counters and a fixed report schema.
window.BXHCardDiagnostics=function(session,returning,allowed){
 'use strict';
 if(!isSuperAdmin()||!allowed())return;
 const d=document.createElement('dialog');
 d.className='bxh-diagnostics';
 d.setAttribute('aria-labelledby','diagnostic-title');
 d.innerHTML=`<style>
 .bxh-diagnostics{box-sizing:border-box;width:min(430px,94vw);max-height:90dvh;padding:0;background:#131518;color:#f6f4ee;border:1px solid #726044;border-radius:15px;box-shadow:0 24px 80px #000b;color-scheme:dark;font:14px/1.55 system-ui,sans-serif}
 .bxh-diagnostics::backdrop{background:#030405bf}
 .bxh-diagnostics[open]{display:flex;flex-direction:column}
 .bxh-diagnostics :is(header,footer,section>div){display:flex;align-items:center;justify-content:space-between;gap:8px}
 .bxh-diagnostics :is(header,footer){padding:12px 16px;background:#1c1e20;flex-shrink:0}
 .bxh-diagnostics h2{margin:0;font-size:19px;color:#fff}
 .bxh-diagnostics small,.bxh-diagnostics p{font-size:12px;color:#b8bcc3;margin:4px 0}
 .bxh-diagnostics article{overflow:auto;overscroll-behavior:contain;padding:0 16px 12px}
 .bxh-diagnostics section{padding:9px 0;border-bottom:1px solid #36383d}
 .bxh-diagnostics section>div{padding:2px 0;font-variant-numeric:tabular-nums}
 .bxh-diagnostics strong{color:#e8c778;font-size:13px}
 .bxh-diagnostics b{text-align:right;font-size:13px}
 .bxh-diagnostics [data-level=good]{color:#81e6bd}
 .bxh-diagnostics [data-level=warn]{color:#ffd177}
 .bxh-diagnostics [data-level=bad]{color:#ff978b}
 .bxh-diagnostics button{min-width:44px;min-height:44px;padding:6px 10px;background:#26282c;border:1px solid #655b45;color:#ffdfa0;border-radius:8px;font-size:14px}
 .bxh-diagnostics footer button{flex:1}
 .bxh-diagnostics button:last-of-type[data-copy]{background:#dfba66;color:#19140d;font-weight:bold}
 .bxh-diagnostics meter{display:block;appearance:none;width:100%;height:6px;margin:6px 0 9px;border:0;border-radius:6px;background:#35383e}
 .bxh-diagnostics meter::-webkit-meter-bar{background:#35383e;border:0}
 .bxh-diagnostics meter::-webkit-meter-optimum-value{background:#81e6bd}
 .bxh-diagnostics meter::-webkit-meter-suboptimum-value{background:#ffd177}
 .bxh-diagnostics meter::-webkit-meter-even-less-good-value{background:#ff978b}
 .bxh-diagnostics summary{color:#e8c778;padding:9px 0;font-size:13px;cursor:pointer}
 .bxh-diagnostics [role=status]:not(:empty){margin:0;padding:6px 16px;color:#ffdfa0}
 .bxh-diagnostics textarea{box-sizing:border-box;width:100%;font-size:16px;height:110px}
 </style>
 <header><div><h2 id="diagnostic-title">系統效能診斷</h2><small></small></div><button aria-label="關閉診斷" type="button">✕</button></header>
 <article><div data-results></div><details><summary>統計範圍與燈號說明</summary><p>僅記錄本頁，含登入等待時間。名片以當時已有的圖片載入及繪製估計，雲端資料可能稍後更新。</p>
 <p>命中率含預讀，每類圖案只計首次結果。請求含重試。接收量統計圖庫回應及自訂隊徽的圖片內容，含瀏覽器快取，不含頭像、封包與編碼開銷。</p>
 <p>綠色目標為回訪大廳 1 秒內、名片 300 ms 內、雲端讀取 1 秒內、快取命中率至少 95%。一般載入的大廳目標為 3 秒內。黃色表示超出目標，紅色表示需優先檢查。</p></details>
 <textarea aria-label="診斷報告" readonly hidden></textarea></article><p role="status"></p>
 <footer><button data-refresh>重新檢測</button><button data-copy>複製診斷報告</button></footer>`;
 const $=selector=>d.querySelector(selector);
 const sources={visible:'已載入',active:'主檔',backup:'備份',stale:'舊版備援',legacy:'舊快取',fetch:'請求圖片',cloud:'雲端',error:'失敗'};
 const ms=n=>Number.isFinite(n)?Math.round(n)+' ms':'尚無紀錄';
 const size=n=>n<1024?n+' B':(n/1024).toFixed(1)+' KB';
 const level=(n,a,b)=>!Number.isFinite(n)?'':n<=a?'good':n<=b?'warn':'bad';
 const names={avatar:'頭像顯示',profile:'玩家資料',team:'戰隊資料',title:'稱號',grade:'獵人等級',rank:'天梯徽章',emblem:'自訂隊徽'};
 let text='';
 function refresh(){
  if(!allowed()){d.close();return}
  const {times:t,samples:s}=session;
  const art=['title','grade','rank','emblem'].map(k=>s[k]).filter(Boolean);
  const hits=art.filter(x=>x.source==='active'||x.source==='backup');
  const rate=art.length?hits.length/art.length*100:NaN;
  const build=document.querySelector('meta[name="bxh-build"]')?.content||'';
  const label='BXH ARENA '+(/^\d+\.\d+$/.test(build)?build:'')+' · '+(returning?'玩家回訪':'一般載入');
  $('small').textContent=label;
  const lines=[label];
  const body=$('[data-results]');body.replaceChildren();
  function section(title){
   const block=document.createElement('section'),heading=document.createElement('strong');
   heading.textContent=title;block.append(heading);body.append(block);lines.push('',title);
   return (name,value,color='')=>{
    const row=document.createElement('div'),v=document.createElement('b');
    v.textContent=value;v.dataset.level=color;row.append(name,v);block.append(row);
    lines.push(name+'　'+value);
   };
  }
  const row=section('啟動時間');
  const link=topbarCloudIndicatorDescriptor();
  row('連線狀態',link.label,link.key==='connected'?'good':link.key==='error'?'bad':'warn');
  row('頁面開始至 DOM 就緒',ms(performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd||NaN));
  row('頁面開始至名片建立',ms(t.card));
  row('頁面開始至大廳建立',ms(t.lobby));
  row('大廳首次繪製估計',ms(t.paint),level(t.paint,returning?1000:3000,returning?3000:5000));
  row('名片建立至圖案就緒',ms(t.visual-t.card),level(t.visual-t.card,300,800));
  const cache=section('A/B 圖片快取');
  cache('首次命中率',art.length?Math.round(rate)+'%（'+hits.length+' / '+art.length+'）':'尚無樣本',level(100-rate,5,20));
  if(art.length){
   const bar=document.createElement('meter');
   bar.max=100;bar.low=80;bar.high=95;bar.optimum=100;bar.value=rate;
   bar.setAttribute('aria-label','A/B 圖片快取首次命中率');
   body.lastElementChild.append(bar);
  }
  cache('快取讀取量',size(hits.reduce((n,x)=>n+x.bytes,0)));
  cache('圖片請求與接收量',session.requests+' 次 · '+size(session.bytes));
  const timing=section('首次讀取耗時');
  for(const [key,name] of Object.entries(names)){
   const item=s[key];
   timing(name,item?sources[item.source]+' · '+ms(item.ms):'尚無紀錄',item?.source==='error'?'bad':key==='team'||key==='profile'?level(item?.ms,1000,3000):'');
  }
  const latest=session.teamLatest;
  if(latest){
   const detail=section('戰隊最近一次讀取');
   const value=latest.source==='cloud'?'成功':'失敗（'+latest.reason+'）';
   detail('第 '+latest.count+' 次',value,latest.source==='cloud'?'good':'bad');
  }
  text=lines.join('\n')+'\n含登入等待，圖片大小不等於實際網路流量。';
  $('textarea').hidden=true;
 }
 $('header button').onclick=()=>d.close();
 $('[data-refresh]').onclick=()=>{
  refresh();$('[data-copy]').textContent='複製診斷報告';$('[role=status]').textContent='已更新本頁紀錄，未重新下載圖片。';
 };
 $('[data-copy]').onclick=async()=>{
  if(!allowed()){d.close();return}
  try{
   await navigator.clipboard.writeText(text);
   $('[role=status]').textContent='報告已複製';$('[data-copy]').textContent='已複製';
  }catch{
   if(!allowed()||!d.open)return;
   const area=$('textarea');area.value=text;area.hidden=false;area.focus();area.select();
   $('[role=status]').textContent='請長按選取的報告並複製。';
  }
 };
 d.addEventListener('click',e=>e.stopPropagation());
 d.onclose=()=>d.remove();
 document.body.append(d);d.showModal();refresh();
 return d;
};
