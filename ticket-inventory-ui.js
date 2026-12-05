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
      wallet = {uid, epoch: engagementSessionEpoch, stock: null, loading: false, failed: false, selected: '', history: null, cursor: null, historyOpen: false, reading: false, readError: false};
    }
    return wallet;
  }

  async function refresh() {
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
    if (!c.uid || c.reading || (more && !c.cursor)) return;
    c.reading = true;
    c.readError = false;
    render();
    try {
      const result = await window.engagementService.commerce({action:'my-ticket-activity',cursor:more ? c.cursor : null});
      if (context() !== c) return;
      if (!result?.ok || !Array.isArray(result.rows) || !result.rows.every(row =>
        row && /^[a-f0-9]{64}$/.test(row.id) && products.has(row.product) &&
        number(row.at) && row.at > 0 && row.at <= 8640000000000000 && number(row.purchased) && number(row.used) &&
        (row.balance === null || number(row.balance)) && (row.room === null || /^PTN-[A-Z0-9]{6}$/.test(row.room)) &&
        typeof row.note === 'string')) throw Error('invalid-receipt-page');
      const rows = new Map((more ? c.history : []).map(row => [row.id,row]));
      for (const row of result.rows) rows.set(row.id,row);
      c.history = [...rows.values()];
      c.cursor = result.nextCursor;
    } catch {
      c.readError = true;
    } finally {
      c.reading = false;
      if (context() === c) render();
    }
  }

  function historyPanel(c) {
    if (!c.historyOpen) return '<button class="btn btn-ghost" data-wallet-history>查看交易紀錄</button>';
    const rows = (c.history || []).filter(row => !c.selected || row.product === c.selected);
    const heading = c.selected ? products.get(c.selected).name + '｜交易紀錄' : '交易紀錄';
    const labels = ['項次','日期','商品名稱','購入數量','使用數量','剩餘數量','房號','備註'];
    const body = rows.map((row,index) => {
      const values = [index+1,activityDate.format(row.at),products.get(row.product).name,row.purchased || '—',
        row.used || '—',row.balance ?? '收據未載',row.room || '—',row.note];
      return '<tr>'+values.map((value,i) => '<td data-label="'+labels[i]+'">'+esc(String(value))+'</td>').join('')+'</tr>';
    }).join('');
    const table = body ? '<table class="account-ticket-history"><thead><tr>'+labels.map(label=>'<th>'+label+'</th>').join('')+
      '</tr></thead><tbody>'+body+'</tbody></table>' : '';
    const empty = !rows.length && !c.reading && !c.readError ? '<p>已載入的收據中沒有符合的紀錄。</p>' : '';
    const retry = c.readError ? '<p role="alert">交易收據讀取失敗。<button data-wallet-read class="btn btn-ghost">重試</button></p>' : '';
    const more = c.cursor && !c.reading && !c.readError ? '<button class="btn btn-ghost" data-wallet-read>載入更多收據</button>' : '';
    return '<section class="panel"><div class="panel-title"><h3>'+heading+'</h3>'+
      (c.selected?'<button class="btn btn-ghost" data-wallet-history>全部券種</button>':'')+
      '</div><p class="hint">顯示已查得的交付與扣券收據。退券明細尚待接入。</p>'+table+empty+retry+more+
      (c.reading?'<p role="status">正在讀取收據……</p>':'')+'</section>';
  }

  function page() {
    const c = context();
    if (!c.uid) return '';
    if (!c.stock && !c.loading && !c.failed) void refresh();
    if (c.failed) return '<p role="status">票券庫存暫時無法讀取。<button class="btn btn-ghost btn-sm" data-wallet-retry>重試</button></p>' + historyPanel(c);
    if (!c.stock) return '<p role="status">正在讀取票券……</p>';
    const cards = [];
    for (const [key, product] of products) {
      const count = c.stock.get(key);
      if (!count) continue;
      cards.push('<button type="button" class="btn account-ticket" data-wallet-product="' + key +
        '" aria-pressed="' + (c.selected === key) + '"><img src="assets/commerce/tickets/' +
        product.image + '" alt="' + product.name + '" loading="lazy"><b>' + count + ' 張</b></button>');
    }
    return '<div class="account-tickets">' + cards.join('') + '</div>' +
      historyPanel(c);
  }

  document.addEventListener('click', event => {
    const target = event.target.closest?.('[data-wallet-product],[data-wallet-retry],[data-wallet-read],[data-wallet-history]');
    if (!target) return;
    if (target.hasAttribute('data-wallet-retry')) { void refresh(); return; }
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
  window.BXHAccountTickets = {page, refresh};
})();
