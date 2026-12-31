const policy='arena-single-4';
const messages={'account-not-inactive':'無法確認會員啟用狀態。','protected-account':'此帳號受到保護。','identity-transition':'有家庭代管或移轉資料。','embedded-data':'主檔含受保護或未辨識的欄位，請先核對。','family':'有家庭或移轉紀錄。','auth-mismatch':'無法確認登入身分與會員主檔一致。'};
const nonce=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{16,100}$/.test(x);
function permitted(p,uid){
 return p?.uid===uid&&typeof p.wasActive==='boolean'&&p.executionEnabled===true&&Array.isArray(p.blockers)&&!p.blockers.length&&nonce(p.token)&&p.policyVersion===policy&&Number.isSafeInteger(p.expires)&&p.expires>Date.now();
}
export function openSingle({uid,name,valid,call,done,demo=false}){
 if(!valid()||document.getElementById('iam-single')||!/^[a-zA-Z0-9_-]{1,128}$/.test(uid))return;
 const d=document.createElement('dialog');d.id='iam-single';d.setAttribute('aria-label','帳號封存與還原');
 d.style.cssText='box-sizing:border-box;width:min(93vw,460px);max-height:86dvh;overflow:auto;background:#0b211e;color:#fff6e2;border:1px solid #af9258;border-radius:18px;padding:20px;font:15px/1.6 system-ui;overflow-wrap:anywhere';
 document.body.append(d);
 function add(tag,text,parent=d){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
 function button(label,fn,danger=false){const b=add('button',label);b.type='button';b.style.cssText='font:inherit;padding:9px 14px;border-radius:9px;border:1px solid #93784b;margin:6px 8px 0 0;color:white;background:'+(danger?'#982e32':'#254740');b.onclick=fn;return b}
 add('strong',demo?'離線示範 · 不會刪除會員':'帳號管理').style.color='#efcc82';
 add('h2','帳號封存與還原');add('div',name);add('div','UID　'+uid);
 add('p','封存會備份主檔並停用會員及登入。UID、戰績和資產均保留。');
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
  const r=await call({action:'record',uid});
  if(!live()||r?.uid!==uid)throw Error();
  if(r.status!=='none'){
   const history=add('section','');
   const date=t=>new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'});
   add('strong','最近一次封存紀錄（台灣時間）',history);
   add('div','編號　'+r.operationId,history);
   add('div','申請　'+date(r.archivedAtMs)+' ／ '+r.actorUid,history);
   add('div','原因　'+({domain_error:'網域錯誤',no_login_record:'無登入紀錄',other:'其他'}[r.reason]||'待核對'),history);
   add('div','備註　'+r.comment,history);
   for(const x of r.recoveries||[])add('div',(x.from==='pending'?'封存':'還原')+'補登　'+date(x.atMs)+' ／ '+x.actorUid+' ／ '+x.comment,history);
   if(r.status==='restored'){
    add('div','已還原　'+date(r.restoredAtMs)+' ／ '+r.restoredBy,history);
    add('div','還原備註　'+r.restoreComment,history);
   }else{
    if(['pending','restoring'].includes(r.status)&&nonce(r.operationId)){
     stage=1;
     const back=r.status==='restoring',label=back?'還原':'封存';
     info.textContent=label+'尚未完成。請在原操作兩分鐘後核對，勿重送原操作。';
     const check=button('核對中斷狀態',()=>run(1,async()=>{
      const req={uid,operationId:r.operationId,policyVersion:policy};
      let p;
      try{p=await call({...req,action:'checkRecovery'})}
      catch{if(live())stop('目前無法確認。請保留紀錄編號，勿重送原操作。');return}
      if(!live()||p.uid!==uid||p.operationId!==r.operationId||!nonce(p.token)||
         p.status!==(back?'restored':'archived')||!(p.expires>Date.now()))throw Error();
      check.remove();stage=2;preview=p;
      info.textContent='登入狀態已符合原申請。確認後補登'+label+'結果'+
       (back&&r.wasActive?'，並恢復會員啟用狀態':'')+'，不會再次變更登入權限。';
      const note=add('textarea','',info);note.placeholder='補登備註（必填）';note.maxLength=300;
      const phrase=add('input','',info);phrase.placeholder='輸入「確認補登」';
      const ok=()=>phrase.value==='確認補登'&&note.value.trim().length>0&&note.value.length<=300&&!/[\u0000-\u001f\u007f]/u.test(note.value);
      const save=button('確認補登結果',()=>run(2,async()=>{
       if(!ok()||p.expires<=Date.now())throw Error();
       save.disabled=note.disabled=phrase.disabled=true;
       const out=await call({...req,action:'finishRecovery',confirmedUid:uid,token:p.token,confirmation:phrase.value,comment:note.value.trim()});
       if(!live()||out.uid!==uid||out.operationId!==r.operationId||out.status!==p.status)throw Error();
       stop('已補登'+label+'結果。紀錄編號　'+out.operationId);done();
      }),true);
      save.disabled=true;note.oninput=phrase.oninput=()=>save.disabled=busy||!ok();
     }));
     return;
    }
    if(r.status!=='archived'||!nonce(r.token)||!nonce(r.operationId)||!(r.expires>Date.now())){
     stop('處理結果待核對，請勿重送。');return;
    }
    preview=r;stage=1;info.textContent='已封存。還原後會員將回到'+(r.wasActive===true?'啟用':r.wasActive===false?'停用':'封存前')+'狀態，登入權限依原紀錄恢復。';
    const next=button('開始還原',()=>run(1,async()=>{
     next.remove();stage=2;
     const field=(title,tag)=>{const label=add('label',title,info);const n=add(tag,'',label);n.style.cssText='display:block;width:100%;box-sizing:border-box;padding:10px;margin:6px 0;font-size:16px';return n};
     const note=field('還原備註（必填）','textarea');note.maxLength=300;
     const phrase=field('輸入「確認還原」','input');
     const matches=()=>note.value.trim()&&note.value.length<=300&&phrase.value==='確認還原';
     const submit=button('還原此帳號',()=>run(2,async()=>{
      if(!matches()||Date.now()>=r.expires)throw Error();
      submit.disabled=note.disabled=phrase.disabled=true;
      const out=await call({action:'restore',uid,confirmedUid:uid,operationId:r.operationId,policyVersion:policy,
       token:r.token,comment:note.value.trim(),confirmation:phrase.value});
      if(!live()||out.uid!==uid||out.operationId!==r.operationId||out.status!=='restored')throw Error();
      stop('已還原至封存前狀態。紀錄編號　'+r.operationId);done();
     }));
     submit.disabled=true;note.oninput=phrase.oninput=()=>submit.disabled=busy||!matches();
    }));
    return;
   }
  }
  if(r.status==='restored'){
   info.textContent='這筆紀錄已還原。';
   const again=button('重新預覽封存',()=>run(0,async()=>{
    again.remove();info.textContent='正在核對…';await showPreview();
   }));
   return;
  }
  await showPreview();
 });
 async function showPreview(){
  const p=await call({action:'preview',uid});
  if(!live()||p?.uid!==uid||!Array.isArray(p.blockers))throw Error();
  preview=p;info.replaceChildren();
  add('div','姓名　'+(p.name||'未填寫'),info);
  add('div','Email　'+(p.email||'未填寫'),info);
  if(!permitted(p,uid)){
   const reasons=p.blockers.map(k=>messages[k]).filter(Boolean);
   const summary=add('p','無法封存。'+([...new Set(reasons)].join('。')||'尚未完成全部核對。'),info);
   summary.style.color='#ffb4a8';info.prepend(summary);
   exit.textContent='關閉';return;
  }
  add('p',p.wasActive===true?'目前啟用，確認封存後會一併停用會員。':'會員目前已停用。',info);
  stage=1;
  const next=button('我已核對影響，繼續',()=>run(1,async()=>{
   if(!permitted(p,uid))throw Error();
   const a=await call({action:'ack',uid,token:p.token});
   if(!live()||!permitted(p,uid)||a.uid!==uid||!nonce(a.token)||a.token===p.token)throw Error();
   ack=a.token;stage=2;next.remove();info.replaceChildren();
   add('p','第二次確認。請再次核對信箱及 UID。還原只會回到封存前的狀態。',info);
   function field(tag,title){const label=add('label',title,info);label.style.display='block';const n=add(tag,'',label);n.style.cssText='display:block;width:100%;box-sizing:border-box;padding:10px;margin:4px 0 10px;font-size:16px;background:#122e29;color:white;border:1px solid #72847b;border-radius:6px';n.autocomplete='off';return n}
   add('div','Email　'+p.email,info);
   d.scrollTop=0;
   const reason=field('select','封存原因（必選）');
   for(const [code,label] of [['','請選擇'],['domain_error','網域錯誤'],['no_login_record','無登入紀錄'],['other','其他']]){
    add('option',label,reason).value=code;
   }
   const comment=field('textarea','備註 COMMENT（必填，最多 300 字元）');
   comment.maxLength=300;comment.rows=3;
   comment.placeholder='填寫核對依據，勿填密碼、驗證碼或其他人的個資';
   const phrase=field('input','輸入「確認封存」');
   const matches=()=>reason.value!==''&&comment.value.trim().length>0&&comment.value.length<=300&&phrase.value==='確認封存';
   const submit=button(demo?'驗證確認內容':'封存此帳號',()=>run(2,async()=>{
    if(!matches()||!permitted(p,uid))throw Error();
    submit.disabled=reason.disabled=comment.disabled=phrase.disabled=true;const operationId=crypto.randomUUID();
    const receipt=await call({action:'execute',uid,token:ack,confirmedUid:uid,confirmation:phrase.value,policyVersion:policy,reason:reason.value,comment:comment.value.trim(),operationId});
    if(!live()||receipt.uid!==uid||receipt.operationId!==operationId||receipt.status!=='archived')throw Error();
    stop(demo?'兩次確認已完成，示範未刪除資料。':'已封存。紀錄編號　'+operationId+'');done();
   }),true);
   submit.disabled=true;reason.onchange=comment.oninput=phrase.oninput=()=>submit.disabled=busy||!matches();
  }));
 }
}
