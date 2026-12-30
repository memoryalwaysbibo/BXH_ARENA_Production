const policy='arena-single-1';
const messages={'account-not-inactive':'請先在帳號管理停用這位玩家，再重新開啟明細。','protected-account':'此帳號受到保護。','identity-transition':'有家庭代管或移轉資料。','embedded-data':'主檔含額外資料，為保留權益已停止。','family':'有家庭或移轉紀錄。','auth-mismatch':'無法確認登入身分與會員主檔一致。'};
const nonce=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{16,100}$/.test(x);
function permitted(p,uid){
 return p?.uid===uid&&p.executionEnabled===true&&Array.isArray(p.blockers)&&!p.blockers.length&&nonce(p.token)&&p.policyVersion===policy&&Number.isSafeInteger(p.expires)&&p.expires>Date.now();
}
export function openSingle({uid,name,valid,call,done,demo=false}){
 if(!valid()||document.getElementById('iam-single')||!/^[a-zA-Z0-9_-]{1,128}$/.test(uid))return;
 const d=document.createElement('dialog');d.id='iam-single';d.setAttribute('aria-label','刪除帳號影響預覽');
 d.style.cssText='box-sizing:border-box;width:min(93vw,460px);max-height:86dvh;overflow:auto;background:#0b211e;color:#fff6e2;border:1px solid #af9258;border-radius:18px;padding:20px;font:15px/1.6 system-ui;overflow-wrap:anywhere';
 document.body.append(d);
 function add(tag,text,parent=d){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
 function button(label,fn,danger=false){const b=add('button',label);b.type='button';b.style.cssText='font:inherit;padding:9px 14px;border-radius:9px;border:1px solid #93784b;margin:6px 8px 0 0;color:white;background:'+(danger?'#982e32':'#254740');b.onclick=fn;return b}
 add('strong',demo?'離線示範 · 不會刪除會員':'帳號管理').style.color='#efcc82';
 add('h2','刪除帳號影響預覽');add('div',name);add('div','UID　'+uid);
 add('p','僅處理這一筆會員資料與登入身分。戰績、資產和歷史紀錄不連帶刪除。');
 const info=add('div','正在核對…');info.setAttribute('role','status');
 let stage=0,busy=false,preview,ack,expired=false;
 const exit=button('取消',()=>d.close());
 const live=()=>d.open&&valid();
 const timer=setInterval(()=>{if(!live()){if(d.open)d.close();clearInterval(timer)}else if(preview&&!busy&&!expired&&preview.expires<=Date.now()&&stage>0){expired=true;stop('預覽已逾時，請重新開啟。')}},500);
 d.onclose=()=>{clearInterval(timer);d.remove()};
 d.oncancel=e=>{if(busy&&stage===2)e.preventDefault()};
 d.showModal();
 function stop(msg){stage=-1;info.textContent=msg;exit.disabled=false;exit.textContent='關閉';for(const b of d.querySelectorAll('button'))if(b!==exit)b.remove()}
 async function run(step,fn){
  if(busy||stage!==step||!live())return;
  busy=true;exit.disabled=step===2;
  try{await fn()}catch{if(live())stop(step===2?'結果未確認。請先核對處理紀錄，勿重送。':'無法完成核對，已停止。')}finally{busy=false}
 }
 run(0,async()=>{
  const p=await call({action:'preview',uid});
  if(!live()||p?.uid!==uid||!Array.isArray(p.blockers))throw Error();
  preview=p;info.replaceChildren();
  add('div','姓名　'+(p.name||'未填寫'),info);
  add('div','Email　'+(p.email||'未填寫'),info);
  if(!permitted(p,uid)){
   const reasons=p.blockers.map(k=>messages[k]).filter(Boolean);
   const summary=add('p','無法刪除。'+([...new Set(reasons)].join('。')||'尚未完成全部核對。'),info);
   summary.style.color='#ffb4a8';info.prepend(summary);
   exit.textContent='關閉';return;
  }
  stage=1;
  const next=button('我已核對影響，繼續',()=>run(1,async()=>{
   if(!permitted(p,uid))throw Error();
   const a=await call({action:'ack',uid,token:p.token});
   if(!live()||!permitted(p,uid)||a.uid!==uid||!nonce(a.token)||a.token===p.token)throw Error();
   ack=a.token;stage=2;next.remove();info.replaceChildren();
   add('p','第二次確認。永久刪除後無法復原。',info);
   function field(tag,title){const label=add('label',title,info);label.style.display='block';const n=add(tag,'',label);n.style.cssText='display:block;width:100%;box-sizing:border-box;padding:10px;margin:4px 0 10px;font-size:16px;background:#122e29;color:white;border:1px solid #72847b;border-radius:6px';n.autocomplete='off';return n}
   add('div','Email　'+p.email,info);
   d.scrollTop=0;
   const phrase=field('input','輸入「永久刪除」');
   const matches=()=>phrase.value==='永久刪除';
   const submit=button(demo?'驗證確認內容':'永久刪除此帳號',()=>run(2,async()=>{
    if(!matches()||!permitted(p,uid))throw Error();
    submit.disabled=true;const operationId=crypto.randomUUID();
    const receipt=await call({action:'execute',uid,token:ack,confirmedUid:uid,confirmation:phrase.value,policyVersion:policy,operationId});
    if(!live()||receipt.uid!==uid||receipt.operationId!==operationId||receipt.status!=='completed')throw Error();
    stop(demo?'兩次確認已完成，示範未刪除資料。':'單筆註銷已完成。');done();
   }),true);
   submit.disabled=true;phrase.oninput=()=>submit.disabled=busy||!matches();
  }));
 });
}
