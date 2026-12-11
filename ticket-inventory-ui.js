/* Account-owned PTN stock. The same renderer serves both inventory entrances. */
(function () {
  'use strict';
  const capacities = [32, 64, 96, 128, 160];
  const colours = ['green', 'blue', 'purple', 'orange', 'red'];
  const expansion = 'tournament_expansion_1';
  const products = new Map(capacities.map((capacity, index) => [
    'tournament_activation_' + capacity,
    {name: '賽事啟動券（' + capacity + ' 人）', image: 'tournament-activation-' + capacity + '-' + colours[index] + '.png'}
  ]));
  products.set(expansion, {name: '擴充券', image: 'tournament-expansion-1.png'});
  let wallet;

  function context() {
    const uid = currentAuthUid();
    if (!wallet || wallet.uid !== uid || wallet.epoch !== engagementSessionEpoch) {
      wallet = {uid, epoch: engagementSessionEpoch, stock: null, loading: false, failed: false, selected: '', history: null, cursor: null, historyOpen: false, historyRequest: null, readError: false};
    }
    return wallet;
  }

  function refresh() {
    const c = context();
    const stock = refreshStock();
    if (!c.historyOpen) return stock;
    c.history = null;
    c.cursor = null;
    c.historyRequest = null;
    return Promise.all([stock, readHistory()]);
  }

  async function refreshStock() {
    const c = context();
    if (!c.uid || c.loading) return;
    c.loading = true;
    c.failed = false;
    try {
      const service = window.engagementService;
      const [activation, extra] = await Promise.all([
        service.commerce({action: 'my-tickets'}),
        service.commerce({action: 'my-expansion-balance'})
      ]);
      if (context() !== c) return;
      if (!activation?.ok || !Array.isArray(activation.tickets) || !extra?.ok ||
          !Number.isSafeInteger(extra.quantity) || extra.quantity < 0) throw Error('invalid-stock');
      const stock = new Map();
      const seen = new Set();
      for (const ticket of activation.tickets) {
        if (!ticket || !ticket.id || !capacities.includes(ticket.capacity) ||
            !['available', 'reserved'].includes(ticket.status)) throw Error('invalid-ticket');
        if (seen.has(ticket.id)) continue;
        seen.add(ticket.id);
        const id = 'tournament_activation_' + ticket.capacity;
        stock.set(id, (stock.get(id) || 0) + 1);
      }
      if (extra.quantity) stock.set(expansion, extra.quantity);
      c.stock = stock;
    } catch {
      c.stock = null;
      c.failed = true;
    } finally {
      c.loading = false;
      if (context() === c) render();
    }
  }

  const number = value => Number.isSafeInteger(value) && value >= 0;
  const activityDate = new Intl.DateTimeFormat('zh-TW', {
    timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false
  });

  async function readHistory(more = false) {
    const c = context();
    if (!c.uid || c.historyRequest || (more && !c.cursor)) return;
    const request = {caseUpdates:[]};
    c.historyRequest = request;
    c.readError = false;
    render();
    try {
      const result = await window.engagementService.commerce({action:'my-ticket-activity',cursor:more ? c.cursor : null});
      if (context() !== c || c.historyRequest !== request) return;
      if (!result?.ok || !Array.isArray(result.rows) || !result.rows.every(row =>
        row && /^[a-f0-9]{64}$/.test(row.id) && products.has(row.product) &&
        number(row.at) && row.at > 0 && row.at <= 8640000000000000 && number(row.purchased) && number(row.used) &&
        (row.balance === null || number(row.balance)) && (row.room === null || /^PTN-[A-Z0-9]{6}$/.test(row.room)) &&
        typeof row.note === 'string')) throw Error('invalid-receipt-page');
      const rows = new Map((more ? c.history : []).map(row => [row.id,row]));
      for (const row of result.rows) rows.set(row.id,row);
      c.history = [...rows.values()];
      for (const update of request.caseUpdates) applyCase(c.history,update);
      c.cursor = result.nextCursor;
    } catch {
      if (c.historyRequest === request) c.readError = true;
    } finally {
      if (c.historyRequest === request) {
        c.historyRequest = null;
        if (context() === c) render();
      }
    }
  }

  function applyCase(rows,entry) {
    for(const row of rows || []) {
      if(row.room!==entry.room || row.startReceiptId!==entry.receipt)continue;
      if(entry.status==='closed') {
        if(!row.activeCase || row.activeCase.id===entry.id)row.activeCase=entry.withdrawn?null:{id:entry.id,status:'closed'};
      } else row.activeCase={id:entry.id,status:entry.status};
    }
  }
  function syncCase(entry) {
    if(!entry?.receipt)return;
    const c=context();
    applyCase(c.history,entry);
    c.historyRequest?.caseUpdates.push(entry);
  }
  function appealButton(row) {
    if(!/^registration-v2-start-[a-f0-9]{64}$/.test(row.startReceiptId)||!/^PTN-[A-Z0-9]{6}$/.test(row.room))return '';
    const active=row.activeCase, sending=window.BXHPtnCases?.submitting?.(row.room,row.startReceiptId);
    if(active?.status==='closed')return '<button type="button" class="btn btn-ghost" data-ptn-case="receipt-detail" data-value="'+esc(active.id)+'">已結案・查看結果</button>';
    if(active || sending) {
      const label=active?(active.status==='pending'?'已申訴・待處理':'已申訴・處理中'):'申訴送件中';
      return '<button type="button" class="btn btn-ghost" disabled style="opacity:.55">'+label+'</button>'+
        (active?'<button type="button" class="btn btn-ghost" data-ptn-case="receipt-detail" data-value="'+esc(active.id)+'">查看原案</button>':'');
    }
    return '<button type="button" class="btn btn-ghost" data-ptn-appeal="'+row.startReceiptId+'" data-room="'+row.room+'">異常申訴</button>';
  }

  function historyPanel(c) {
    if (!c.historyOpen) return '<button class="btn btn-ghost" data-wallet-history>查看交易紀錄</button>';
    const rows = (c.history || []).filter(row => !c.selected || row.product === c.selected);
    const heading = c.selected ? products.get(c.selected).name + '｜交易紀錄' : '交易紀錄';
    const labels = ['項次','日期','商品名稱','購入數量','使用數量','剩餘數量','房號','備註'];
    const body = rows.map((row,index) => {
      const values = [index+1,activityDate.format(row.at),products.get(row.product).name,row.purchased || '—',
        row.used || '—',row.balance ?? '收據未載',row.room || '—',row.note];
      return '<tr>'+values.map((value,i) => '<td data-label="'+labels[i]+'">'+esc(String(value))+(i===7?appealButton(row):'')+'</td>').join('')+'</tr>';
    }).join('');
    const table = body ? '<table class="account-ticket-history"><thead><tr>'+labels.map(label=>'<th>'+label+'</th>').join('')+
      '</tr></thead><tbody>'+body+'</tbody></table>' : '';
    const empty = !rows.length && !c.historyRequest && !c.readError ? '<p>已載入的收據中沒有符合的紀錄。</p>' : '';
    const retry = c.readError ? '<p role="alert">交易收據讀取失敗。<button data-wallet-read class="btn btn-ghost">重試</button></p>' : '';
    const more = c.cursor && !c.historyRequest && !c.readError ? '<button class="btn btn-ghost" data-wallet-read>載入更多收據</button>' : '';
    return '<section class="panel"><div class="panel-title"><h3>'+heading+'</h3>'+
      (c.selected?'<button class="btn btn-ghost" data-wallet-history>全部券種</button>':'')+
      '</div><p class="hint">顯示已查得的交付與扣券收據。退券明細尚待接入。</p>'+table+empty+retry+more+
      (c.historyRequest?'<p role="status">正在讀取收據……</p>':'')+'</section>';
  }

  const canReview = () => typeof activeTab !== 'undefined' && activeTab === 'account-items' &&
    typeof isSuperAdmin === 'function' && isSuperAdmin();

  function disputePanel(c) {
    if (!canReview()) { delete c.review; return ''; }
    if (!c.review) return '<button type="button" class="btn btn-ghost" data-charge-review="open">PTN 扣券爭議查閱</button>';
    const v=c.review, r=v.receipt;
    const fields=r ? [
      ['PTN 房號',r.room],['開賽時間',activityDate.format(r.at)],['收據編號',r.id],['票券編號',r.ticketId],
      ['持券帳號',r.ownerUid],['開賽操作者',r.actorUid],['開房券','核銷 '+r.activationUsed+' 張'],
      ['基本名額',r.baseCapacity+' 人'],['開賽人數',r.eligibleCount+' 人'],['實扣擴充券',r.charged+' 張'],
      ['釋放未用預留',r.released+' 張'],['擴充券結餘',r.balance===null?'收據未載':r.balance+' 張']
    ] : [];
    return '<section class="panel"><div class="panel-title"><h3>PTN 扣券爭議查閱</h3><button type="button" class="btn btn-ghost" data-charge-review="close">關閉查閱</button></div>'+
      '<form data-charge-review-form><label>PTN 房號<input name="room" required maxlength="10" placeholder="PTN-ABC123" value="'+esc(v.room||'')+'"></label>'+
      '<button class="btn btn-primary" '+(v.loading?'disabled':'')+'>查閱開賽收據</button></form><p class="hint">每次查閱都會記錄帳號、時間與房號。</p>'+
      (v.loading?'<p role="status">正在查閱……</p>':'')+(v.error?'<p role="alert">'+esc(v.error)+'</p>':'')+
      (v.empty?'<p>此房號查無可核對的開賽收據。</p>':'')+
      (r?'<dl>'+fields.map(([k,val])=>'<dt>'+k+'</dt><dd>'+esc(String(val))+'</dd>').join('')+'</dl>':'')+
      (v.cursor?'<button type="button" class="btn btn-ghost" data-charge-review="older">查閱上一筆收據</button>':'')+'</section>';
  }

  async function reviewCharge(c,room,cursor=null) {
    const v=c.review;
    if (!canReview() || !v || v.loading) return;
    Object.assign(v,{room,loading:true,receipt:null,empty:false,error:'',cursor:null});
    try {
      if (!/^PTN-[A-Z0-9]{6}$/.test(room)) throw Error('invalid-room');
      render();
      const result=await window.engagementService.commerce({action:'admin-ptn-charge-review',room,cursor});
      if (context()!==c || c.review!==v || !canReview()) return;
      const r=result?.receipt;
      if (!result?.ok || (r!==null && (!r || r.room!==room || !number(r.at) || r.at>8640000000000000 ||
          ![r.id,r.ticketId,r.ownerUid,r.actorUid].every(k=>typeof k==='string') ||
          ![r.baseCapacity,r.activationUsed,r.eligibleCount,r.charged,r.released].every(number) ||
          !(r.balance===null || number(r.balance))))) throw Error('invalid-response');
      Object.assign(v,{receipt:r,cursor:result.nextCursor,empty:r===null});
    } catch(e) {
      if (e.message==='invalid-room') v.error='請輸入 PTN- 加六碼英數字。';
      else if (e.details?.reason==='app-check-unavailable' || e.message?.includes('app-check-required'))
        v.error='網站驗證未完成，請重新查閱。';
      else v.error='查閱未完成，請重新查詢。';
    } finally {
      v.loading=false;
      if(context()===c && c.review===v && canReview()) render();
    }
  }

  document.addEventListener('submit',event=>{
    if (!event.target.matches?.('[data-charge-review-form]')) return;
    event.preventDefault();
    void reviewCharge(context(),String(new FormData(event.target).get('room')||'').trim().toUpperCase());
  });

  function page() {
    const c = context();
    if (!c.uid) return '';
    if (!c.stock && !c.loading && !c.failed) void refreshStock();
    const receiptPage=window.BXHPtnCases?.receiptPage?.();
    if(receiptPage)return receiptPage;
    const dispute=disputePanel(c)+(window.BXHPtnCases?.panel(false)||'');
    if (c.failed) return '<p role="status">票券庫存暫時無法讀取。<button class="btn btn-ghost btn-sm" data-wallet-retry>重試</button></p>' + historyPanel(c) + dispute;
    if (!c.stock) return '<p role="status">正在讀取票券……</p>'+dispute;
    const cards = [];
    for (const [key, product] of products) {
      const count = c.stock.get(key);
      if (!count) continue;
      cards.push('<button type="button" class="btn account-ticket" data-wallet-product="' + key +
        '" aria-pressed="' + (c.selected === key) + '"><img src="assets/commerce/tickets/' +
        product.image + '" alt="' + product.name + '" loading="lazy"><b>' + count + ' 張</b></button>');
    }
    return '<div class="account-tickets">' + cards.join('') + '</div>' +
      historyPanel(c)+dispute;
  }

  document.addEventListener('click', event => {
    const target = event.target.closest?.('[data-wallet-product],[data-wallet-retry],[data-wallet-read],[data-wallet-history],[data-charge-review]');
    if (!target) return;
    if(target.hasAttribute('data-charge-review')){
      if(!canReview())return;
      const c=context(),action=target.dataset.chargeReview;
      if(action==='older' && c.review?.cursor){void reviewCharge(c,c.review.room,c.review.cursor);return;}
      if(action==='open')c.review={};else if(action==='close')delete c.review;
      render();return;
    }
    if (target.hasAttribute('data-wallet-retry')) { void refreshStock(); return; }
    const c = context();
    if (target.hasAttribute('data-wallet-read')) { void readHistory(c.history !== null && !!c.cursor); return; }
    if (target.hasAttribute('data-wallet-history')) {
      c.selected = '';
      c.historyOpen = true;
      if (c.history === null) void readHistory(); else render();
      return;
    }
    const key = target.dataset.walletProduct;
    if (!c.stock?.has(key)) return;
    c.selected = c.selected === key ? '' : key;
    c.historyOpen = true;
    if (c.history === null) void readHistory(); else render();
  });
  window.BXHAccountTickets = {page, refresh, syncCase};
})();
