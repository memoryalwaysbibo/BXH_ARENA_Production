/* Account and management views share the same authenticated case service. */
(function () {
  'use strict';
  const labels={pending:'待處理',processing:'處理中',closed:'已處理'};
  const format=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
  const h=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const button=(text,action,value='')=>'<button type="button" class="btn btn-ghost" data-ptn-case="'+action+'" data-value="'+h(value)+'">'+h(text)+'</button>';
  let session;
  function context() {
    const uid=currentAuthUid(), epoch=engagementSessionEpoch;
    if (!session || session.uid!==uid || session.epoch!==epoch) session={uid,epoch,views:{}};
    return session;
  }
  function view(admin) {
    const s=context();
    return s.views[admin]??={admin,uid:s.uid,open:admin,status:'pending',search:'',field:'fullName',pages:[null],next:null,items:null,
      detail:null,draft:null,busy:false,error:'',notice:''};
  }
  function allowed(v) {
    return !!v.uid && view(v.admin)===v && (!v.admin || (typeof isSuperAdmin==='function' && isSuperAdmin()));
  }
  function call(v,input,apply) {
    if (!allowed(v)||v.busy) return;
    v.busy=true;v.error='';v.notice='';
    Promise.resolve().then(()=>{
      if (!allowed(v)) throw Error('stale-session');
      return window.engagementService.commerce(input);
    }).then(result=>{
      if (!allowed(v)) return;
      if (!result?.ok) throw Error('request-failed');
      if(result.case && (result.case.owner || (!v.admin && !input.action.startsWith('admin-'))) &&
          (input.action!=='ptn-case-preview' || result.existing))window.BXHAccountTickets?.syncCase?.(result.case);
      apply(result);
    }).catch(()=>{if(allowed(v))v.error='操作尚未確認，請重新查詢。';})
      .finally(()=>{v.busy=false;if(allowed(v))render();});
    render();
  }
  function list(v) {
    const input={action:v.admin?'admin-ptn-case-list':'ptn-case-list',status:v.status,search:v.search,field:v.field,cursor:v.pages.at(-1)};
    call(v,input,r=>{
      if(!Array.isArray(r.rows))throw Error('invalid-list');
      v.items=r.rows;v.next=r.nextCursor;v.counts=r.counts;
    });
  }
  const modes={unchanged:'不變',refund:'補償',collect:'追討',withdrawn:'已取消申訴'};
  function progress(v,c) {
    if(c.status==='pending')return button('重新讀取案件','detail',c.id);
    const r=c.review,result=c.resolution;
    const p=(c.proposal?.resultRound??0)===(c.resultVersion??0)?c.proposal:null;
    let html='<section><h4>處理進度</h4><h5>票券處理方式</h5>';
    if(c.lastAppeal)html+='<p>第 '+h(c.lastAppeal.version)+' 次結果的再申訴：'+h(c.lastAppeal.note)+'</p>';
    if(r)html+='<p>開賽 '+h(r.players)+' 人，啟動券名額 '+h(r.base)+' 人。應扣 '+h(r.expected)+' 張，原收據實扣 '+h(r.charged)+' 張。</p>'+
      '<p>先前已退 '+h(r.refunded)+' 張，已補扣 '+h(r.collected)+' 張。'+(result?'本次處理前':'目前')+
      (r.remaining<0?'應退 '+h(-r.remaining)+' 張':r.remaining>0?'應補扣 '+h(r.remaining)+' 張':'差額 0 張')+'。</p>';
    const noteForm=(type,label,caption)=>'<form data-ptn-case-form="'+type+'"><label>'+label+
      '<textarea name="note" required maxlength="600"></textarea></label><button class="btn btn-primary">'+caption+'</button></form>';
    if(result) {
      html+='<p>'+ (c.status==='closed'?'結案結果':'處理結果・待申訴人確認')+'　'+h(modes[result.mode])+'，調整 '+h(result.amount)+' 張。'+h(result.reason)+'</p>';
      if(result.receipt)html+='<p>退補收據　'+h(result.receipt.id)+'<br>可用庫存 '+h(result.receipt.before)+' → '+h(result.receipt.after)+' 張</p>';
      if(result.consent)html+='<p>主辦於 '+format.format(result.consent.at)+' 同意實扣 '+h(result.consent.amount)+' 張。</p>';
      if(c.signature)html+='<p>主辦已於 '+format.format(c.signature.at)+' 確認結案。</p>';
      if(c.objection)html+='<p>主辦於 '+format.format(c.objection.at)+' 提出結案異議：'+h(c.objection.note)+'</p>';
      if(c.status==='processing' && c.owner) {
        html+=button('同意，確認結案','sign',c.id)+
          '<dialog data-close-result="'+h(result.version)+'" aria-label="最終確認"><h3>最終確認</h3>'+
          '<p>確認此處理結果無誤？確認後將完成結案，結案後將無法再申訴。</p>'+
          '<div class="btn-row">'+button('確認','final-sign',c.id)+'<button type="button" class="btn btn-ghost" data-ptn-case="cancel-sign" autofocus>取消</button></div></dialog>'+
          '<details><summary>不同意，再申訴</summary>'+noteForm('reappeal','再申訴原因','送出再申訴')+'</details>';
      } else if(c.status==='closed'&&!c.withdrawn)html+='<p>本案已結案，無法再申訴。</p>';
    } else {
      if(p)html+='<p>第 '+h(p.version)+' 次追討通知：'+h(p.amount)+' 張。'+h(p.reason)+'</p>'+
        (p.objection?'<p>主辦異議：'+h(p.objection.note)+'</p>':'');
      if(!r)html+='<p role="status">收據資料不足以核對差額，案件維持處理中。</p>';
      else {
        const mode=r.remaining===0?'unchanged':r.remaining<0?'refund':'collect';
        const pending=p&&!p.objection&&p.reviewVersion===r.version;
        if(v.admin && !pending) {
          const caption={unchanged:'不變，寄送處理結果',refund:'補償，退回 '+(-r.remaining)+' 張並寄送結果',collect:'追討，寄出 '+r.remaining+' 張確認通知'};
          html+=noteForm('decide','處理原因',caption[mode]);
        }
        if(pending&&c.owner)html+=button('同意實扣 '+p.amount+' 張','consent',c.id);
        else if(pending)html+='<p>等待主辦確認追討張數。</p>';
      }
      if(c.owner && p && !p.objection)html+=noteForm('object','追討異議原因','對追討提出異議');
    }
    return html+button('重新讀取案件','detail',c.id)+'</section>';
  }
  function updateDetail(v,input) {
    call(v,input,r=>{
      v.detail=r.case;
      if(input.action==='ptn-case-withdraw'&&r.case.withdrawn)v.notice='已取消申訴。';
      if(r.outcome==='insufficient')v.notice='可用擴充券不足，本次扣券未完成，案件維持處理中。';
    });
  }
  function panel(admin) {
    const v=view(admin);
    if (!allowed(v)) return '';
    if (!v.open) return button('我的扣券案件','show');
    const frame=content=>'<section class="panel" data-ptn-case-view="'+(admin?'admin':'host')+'"><h3>'+ (admin?'扣券案件管理':'我的扣券案件')+'</h3>'+
      (v.error?'<p role="alert">'+h(v.error)+'</p>':'')+(v.notice?'<p role="status">'+h(v.notice)+'</p>':'')+
      '<fieldset '+(v.busy?'disabled':'')+' style="border:0;padding:0;min-width:0">'+content+'</fieldset>'+(v.busy?'<p role="status">處理中……</p>':'')+'</section>';
    if(v.draft) {
      const d=v.draft;
      return frame('<h4>扣券異常申訴</h4><p>申訴人　'+h(d.fullName||'帳號未登記全名')+'</p><p>'+h(d.event||d.room)+' · '+h(d.room)+' · '+format.format(d.at)+'</p>'+
        '<form data-ptn-case-form="appeal"><label>異常說明<textarea name="reason" required maxlength="600">'+h(v.reason)+'</textarea></label>'+
        '<button class="btn btn-primary">送件</button>'+button('取消','return-receipt')+'</form>');
    }
    if(v.detail) {
      const c=v.detail;
      return frame('<p>'+h(c.id)+' · '+h(labels[c.status])+'</p><h4>'+h(c.event||c.room)+'</h4><p>'+h(c.room)+' · '+format.format(c.at)+'</p><p>'+
        (c.source==='system'?'受影響主辦':'申訴人')+'　'+h(c.fullName||'帳號未登記全名')+'</p><p>異常說明　'+h(c.reason)+'</p>'+
        (c.systemDetection&&c.source==='host'?'<p>系統也偵測到此筆差額：應扣 '+h(c.systemDetection.expected)+' 張，庫存實扣 '+h(c.systemDetection.charged)+' 張。</p>':'')+
        (c.acceptedAt?'<p>受理時間　'+format.format(c.acceptedAt)+'</p>':'')+
        (admin&&c.status==='pending'?button('開始處理','start',c.id):'')+
        (c.owner&&c.source==='host'&&c.status!=='closed'&&!c.proposal&&!c.resultVersion?button('取消申訴','withdraw',c.id):'')+progress(v,c)+ (v.receiptPage?button('返回交易紀錄','return-receipt'):button('返回案件清單','back')));
    }
    if(v.receiptPage) {
      const receipt=v.receiptPage;
      return frame('<h4>扣券異常申訴</h4><p>'+h(receipt.room)+'</p>'+
        (v.busy?'<p>正在核對開賽收據……</p>':(receipt.caseId?button('查看原案','receipt-detail',receipt.caseId):button('重試','retry-preview')))+
        button('返回交易紀錄','return-receipt'));
    }
    const tabs=Object.entries(labels).map(([id,label])=>'<button type="button" class="btn '+(v.status===id?'btn-primary':'btn-ghost')+'" data-ptn-case="tab" data-value="'+id+'">'+label+(Number.isSafeInteger(v.counts?.[id])?'　'+v.counts[id]:'')+'</button>').join('');
    const fields={fullName:'姓名',event:'賽事名稱',room:'PTN 房號',id:'案號'};
    const search='<form data-ptn-case-form="search"><label>搜尋欄位<select name="field">'+Object.entries(fields).map(([key,label])=>'<option value="'+key+'" '+(v.field===key?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label>搜尋內容<input name="term" maxlength="100" value="'+h(v.search)+'"></label><button class="btn btn-ghost">搜尋</button></form>';
    if(v.items===null&&!v.busy&&!v.error)queueMicrotask(()=>{if(allowed(v)&&v.items===null&&!v.busy&&!v.error)list(v);});
    const items=(v.items||[]).map(c=>'<button class="panel commerce-order" data-ptn-case="detail" data-value="'+h(c.id)+'"><strong>'+h(c.event||c.room)+'</strong><span>'+
      (c.source==='system'?'受影響主辦':'申訴人')+'　'+h(c.fullName||'帳號未登記全名')+'</span><small>'+h(c.id)+' · '+h(c.room)+' · '+format.format(c.createdAt)+(c.withdrawn?' · 已取消申訴':'')+'</small></button>').join('');
    return frame(tabs+search+(items||(!v.busy&&v.items?'<p>沒有符合的案件。</p>':''))+button('重新整理','refresh')+
      (v.pages.length>1?button('上一頁','prev'):'')+' 第 '+v.pages.length+' 頁 '+(v.next?button('下一頁','next'):''));
  }
  function clear(v) {v.items=null;v.next=null;v.pages=[null];v.error='';}
  function preview(v) {
    const {room,receipt}=v.receiptPage;
    call(v,{action:'ptn-case-preview',room,receipt},r=>{
      if(r.existing){
        v.receiptPage.caseId=r.case.id;v.status=r.case.status;v.notice='此筆收據已有案件　'+r.case.id;
      } else {v.draft={...r.case,receipt,room};v.reason='';}
    });
  }
  function receiptPage() {
    const v=view(false);
    return allowed(v)&&v.receiptPage?'<div data-wallet-case-page tabindex="-1">'+panel(false)+'</div>':'';
  }
  document.addEventListener('input',e=>{
    if(e.target.matches?.('[data-ptn-case-form="appeal"] textarea[name="reason"]'))view(false).reason=e.target.value;
  });
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-ptn-appeal],[data-ptn-case]');
    if(!b)return;
    const v=view(b.closest('[data-ptn-case-view]')?.dataset.ptnCaseView==='admin');
    if(!allowed(v)||v.busy)return;
    if(b.dataset.ptnAppeal) {
      const receipt=b.dataset.ptnAppeal,room=b.dataset.room;
      v.open=true;v.detail=null;v.draft=null;v.mailId=null;v.receiptPage={room,receipt};
      preview(v);
      window.requestAnimationFrame?.(()=>{
        const page=document.querySelector('[data-wallet-case-page]');
        page?.focus({preventScroll:true});
        page?.scrollIntoView({block:'start'});
      });
      return;
    }
    const {ptnCase:action,value}=b.dataset;
    if(action==='retry-preview'&&v.receiptPage)return preview(v);
    if(action==='return-receipt'){
      v.receiptPage=null;v.open=false;v.detail=null;v.draft=null;v.reason='';v.notice='';clear(v);render();return;
    }
    if(action==='mail'){
      v.receiptPage=null;v.open=true;v.draft=null;v.detail=null;v.mailId=value;
      return call(v,{action:'ptn-case-open',id:value},r=>{v.detail=r.case;});
    }
    if(action==='receipt-detail'){v.open=true;v.draft=null;v.mailId=null;return updateDetail(v,{action:'ptn-case-open',id:value});}
    if(action==='withdraw'&&v.detail?.id===value){
      if(!window.confirm('確認取消這件申訴？本案會列為已處理，保留紀錄。若還有其他未結案件，開房仍會鎖定。'))return;
      return updateDetail(v,{action:'ptn-case-withdraw',id:value,confirmed:true});
    }
    if(action==='detail'||action==='start')return call(v,{action:action==='start'?'admin-ptn-case-start':'ptn-case-open',id:value},r=>{v.detail=r.case;});
    if(action==='sign'&&v.detail?.id===value){
      b.closest('[data-ptn-case-view]').querySelector('dialog[data-close-result]').showModal();return;
    }
    if(action==='cancel-sign'){b.closest('dialog').close();return;}
    if(action==='final-sign'&&v.detail?.id===value){
      const dialog=b.closest('dialog'),version=Number(dialog?.dataset.closeResult);
      if(!dialog?.open || v.detail.resolution?.version!==version)return;
      dialog.close();
      return updateDetail(v,{action:'ptn-case-sign',id:value,resultVersion:version,confirmed:true});
    }
    if(action==='consent'&&v.detail?.id===value) {
      const {proposal:p,review}=v.detail;
      if(!p||!review||!window.confirm('同意本案從您的可用庫存實扣 '+p.amount+' 張擴充券？'))return;
      return updateDetail(v,{action:'ptn-case-consent',id:value,confirmed:true,amount:p.amount,
        proposalVersion:p.version,reviewVersion:review.version});
    }
    if(action==='tab'){v.status=value;clear(v);}
    if(action==='back' && b.closest('[data-ptn-case-mail]')){v.mailId=null;v.detail=null;clear(v);render();return;}
    if(action==='back'){if(v.detail?.status!==undefined && v.detail.status!==v.status){v.status=v.detail.status;clear(v);}v.draft=null;v.detail=null;}
    if(action==='show')v.open=true;
    if(action==='next'&&v.next)v.pages.push(v.next);
    if(action==='prev'&&v.pages.length>1)v.pages.pop();
    list(v);
  });
  document.addEventListener('submit',e=>{
    const type=e.target.dataset?.ptnCaseForm;
    if(!type)return;
    e.preventDefault();
    const v=view(e.target.closest('[data-ptn-case-view]')?.dataset.ptnCaseView==='admin');
    if(!allowed(v)||v.busy)return;
    const form=new FormData(e.target);
    if(type==='search'){v.search=String(form.get('term')||'').trim();v.field=form.get('field');clear(v);return list(v);}
    if((type==='reappeal'||type==='object'||type==='decide')&&v.detail) {
      const c=v.detail,note=String(form.get('note')||'').trim();
      if(!note)return;
      if(type==='reappeal')return updateDetail(v,{action:'ptn-case-reappeal',id:c.id,resultVersion:c.resolution?.version,note});
      if(type==='object')return updateDetail(v,{action:'ptn-case-object',id:c.id,note,
        ...(c.status==='processing'?{proposalVersion:c.proposal?.version}:{})});
      if(!v.admin||!c.review)return;
      const {remaining,version}=c.review,amount=Math.abs(remaining);
      const mode=remaining===0?'unchanged':remaining<0?'refund':'collect';
      const confirmText={unchanged:'確認以零調整寄送處理結果？',refund:'確認退回 '+amount+' 張擴充券並寄送處理結果？',collect:'確認向主辦寄出追討 '+amount+' 張的通知？'};
      if(!window.confirm(confirmText[mode]))return;
      return updateDetail(v,{action:'admin-ptn-case-decide',id:c.id,mode,reason:note,amount,
        reviewVersion:version,previousResult:c.resultVersion??0,previousProposal:c.proposal?.version??0});
    }
    if(type==='appeal'&&v.draft) {
      v.reason=String(form.get('reason')||'').trim();
      if(!v.reason||!window.confirm('送出後將鎖定此帳號的 PTN 開房功能。鎖定期間無法開房，預計處理時間為 3–7 天。確認送出？'))return;
      const {room,receipt}=v.draft;
      call(v,{action:'ptn-case-submit',room,receipt,reason:v.reason,confirmed:true,caseId:v.draft.id},r=>{
        v.draft=null;v.status=r.case.status;clear(v);v.detail=null;v.receiptPage.caseId=r.case.id;v.notice=(r.existing?'此筆收據已有案件　':'已收件　')+r.case.id;
      });
    }
  });
  function mail(message) {
    const match=/^(PTN-C-[a-f0-9]{24})_(submitted|accepted|withdrawn|result-[1-9]\d*|reappeal-[1-9]\d*|request-[1-9]\d*|objected-[1-9]\d*|closed|signature|objection)$/.exec(message.id||'');
    if(!match)return '';
    const id=match[1],admin=isSuperAdmin(),v=view(admin);
    if(!allowed(v))return '';
    if(v.mailId===id && v.detail?.id===id)return '<div data-ptn-case-mail>'+panel(admin)+'</div>';
    return '<div data-ptn-case-view="'+(admin?'admin':'host')+'">'+button('開啟案件','mail',id)+
      (v.mailId===id&&v.error?'<p role="alert">'+h(v.error)+'</p>':'')+'</div>';
  }
  function submitting(room,receipt) {
    const v=view(false);
    return v.busy && v.draft?.room===room && v.draft?.receipt===receipt;
  }
  window.BXHPtnCases={panel,receiptPage,mail,submitting};
})();
