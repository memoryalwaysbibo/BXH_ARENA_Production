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
        '<button class="btn btn-primary">送件</button>'+button('取消','back')+'</form>');
    }
    if(v.detail) {
      const c=v.detail;
      return frame('<p>'+h(c.id)+' · '+h(labels[c.status])+'</p><h4>'+h(c.event||c.room)+'</h4><p>'+h(c.room)+' · '+format.format(c.at)+'</p><p>'+
        (c.source==='system'?'受影響主辦':'申訴人')+'　'+h(c.fullName||'帳號未登記全名')+'</p><p>異常說明　'+h(c.reason)+'</p>'+
        (c.acceptedAt?'<p>受理時間　'+format.format(c.acceptedAt)+'</p>':'')+
        (admin&&c.status==='pending'?button('開始處理','start',c.id):'')+button('返回案件清單','back'));
    }
    const tabs=Object.entries(labels).map(([id,label])=>'<button type="button" class="btn '+(v.status===id?'btn-primary':'btn-ghost')+'" data-ptn-case="tab" data-value="'+id+'">'+label+(Number.isSafeInteger(v.counts?.[id])?'　'+v.counts[id]:'')+'</button>').join('');
    const fields={fullName:'姓名',event:'賽事名稱',room:'PTN 房號',id:'案號'};
    const search='<form data-ptn-case-form="search"><label>搜尋欄位<select name="field">'+Object.entries(fields).map(([key,label])=>'<option value="'+key+'" '+(v.field===key?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label>搜尋內容<input name="term" maxlength="100" value="'+h(v.search)+'"></label><button class="btn btn-ghost">搜尋</button></form>';
    if(v.items===null&&!v.busy&&!v.error)queueMicrotask(()=>{if(allowed(v)&&v.items===null&&!v.busy&&!v.error)list(v);});
    const items=(v.items||[]).map(c=>'<button class="panel commerce-order" data-ptn-case="detail" data-value="'+h(c.id)+'"><strong>'+h(c.event||c.room)+'</strong><span>'+
      (c.source==='system'?'受影響主辦':'申訴人')+'　'+h(c.fullName||'帳號未登記全名')+'</span><small>'+h(c.id)+' · '+h(c.room)+' · '+format.format(c.createdAt)+'</small></button>').join('');
    return frame(tabs+search+(items||(!v.busy&&v.items?'<p>沒有符合的案件。</p>':''))+button('重新整理','refresh')+
      (v.pages.length>1?button('上一頁','prev'):'')+' 第 '+v.pages.length+' 頁 '+(v.next?button('下一頁','next'):''));
  }
  function clear(v) {v.items=null;v.next=null;v.pages=[null];v.error='';}
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-ptn-appeal],[data-ptn-case]');
    if(!b)return;
    const v=view(b.closest('[data-ptn-case-view]')?.dataset.ptnCaseView==='admin');
    if(!allowed(v)||v.busy)return;
    if(b.dataset.ptnAppeal) {
      const receipt=b.dataset.ptnAppeal,room=b.dataset.room;
      v.open=true;v.detail=null;v.draft=null;
      return call(v,{action:'ptn-case-preview',room,receipt},r=>{
        if(r.existing){v.notice='此筆收據已有案件';v.status=r.case.status;clear(v);}
        else {v.draft={...r.case,receipt,room};v.reason='';}
      });
    }
    const {ptnCase:action,value}=b.dataset;
    if(action==='mail'){
      v.open=true;v.draft=null;v.detail=null;v.mailId=value;
      return call(v,{action:'ptn-case-open',id:value},r=>{v.detail=r.case;});
    }
    if(action==='detail'||action==='start')return call(v,{action:action==='start'?'admin-ptn-case-start':'ptn-case-open',id:value},r=>{v.detail=r.case;});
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
    if(type==='appeal'&&v.draft) {
      v.reason=String(form.get('reason')||'').trim();
      if(!v.reason||!window.confirm('送出後將鎖定此帳號的 PTN 開房功能。鎖定期間無法開房，預計處理時間為 3–7 天。確認送出？'))return;
      const {room,receipt}=v.draft;
      call(v,{action:'ptn-case-submit',room,receipt,reason:v.reason,confirmed:true},r=>{
        v.draft=null;v.status=r.case.status;clear(v);v.detail=null;v.notice='已收件　'+r.case.id;
      });
    }
  });
  function mail(message) {
    const match=/^(PTN-C-[a-f0-9]{24})_(submitted|accepted)$/.exec(message.id||'');
    if(!match)return '';
    const id=match[1],admin=isSuperAdmin(),v=view(admin);
    if(!allowed(v))return '';
    if(v.mailId===id && v.detail?.id===id)return '<div data-ptn-case-mail>'+panel(admin)+'</div>';
    return '<div data-ptn-case-view="'+(admin?'admin':'host')+'">'+button('開啟案件','mail',id)+
      (v.mailId===id&&v.error?'<p role="alert">'+h(v.error)+'</p>':'')+'</div>';
  }
  window.BXHPtnCases={panel,mail};
})();
