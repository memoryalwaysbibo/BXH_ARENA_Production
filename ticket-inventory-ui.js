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
      wallet = {uid, epoch: engagementSessionEpoch, stock: null, loading: false, failed: false, selected: ''};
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

  function page() {
    const c = context();
    if (!c.uid) return '';
    if (!c.stock && !c.loading && !c.failed) void refresh();
    if (c.failed) return '<p role="status">票券庫存暫時無法讀取。<button class="btn btn-ghost btn-sm" data-wallet-retry>重試</button></p>';
    if (!c.stock) return '<p role="status">正在讀取票券……</p>';
    const cards = [];
    for (const [key, product] of products) {
      const count = c.stock.get(key);
      if (!count) continue;
      cards.push('<button type="button" class="btn account-ticket" data-wallet-product="' + key +
        '" aria-pressed="' + (c.selected === key) + '"><img src="assets/commerce/tickets/' +
        product.image + '" alt="' + product.name + '" loading="lazy"><b>' + count + ' 張</b></button>');
    }
    const selected = products.get(c.selected);
    return '<div class="account-tickets">' + cards.join('') + '</div>' +
      (selected ? '<section class="panel"><h3>' + selected.name + '｜交易紀錄</h3><p role="status">此券的交易明細尚未提供。</p></section>' : '');
  }

  document.addEventListener('click', event => {
    const target = event.target.closest?.('[data-wallet-product],[data-wallet-retry]');
    if (!target) return;
    if (target.hasAttribute('data-wallet-retry')) { void refresh(); return; }
    const c = context();
    const key = target.dataset.walletProduct;
    if (!c.stock?.has(key)) return;
    c.selected = c.selected === key ? '' : key;
    render();
  });
  window.BXHAccountTickets = {page, refresh};
})();
