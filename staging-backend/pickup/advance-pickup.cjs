'use strict';

// Called only after the HTTP handler verifies the Firebase ID token.
const PROJECT = 'bxh-arena-staging';
const STAFF = 'jPW0u3ymvIgJi6hZ1nsKmgRfEvt1';
const BUYER = 'XHi4NHDTSFWJ63ZftcwyOxj1kUw1';
const phases = {
  cashWait: { next: 'cashHeld', label: '已留貨・待備貨' },
  cashHeld: { next: 'cashReady', label: '可取件・到店付款' }
};

async function advancePickup({ db, verifiedToken, orderId, next }) {
  if (db.projectId !== PROJECT || verifiedToken?.aud !== PROJECT ||
      verifiedToken.iss !== 'https://securetoken.google.com/' + PROJECT ||
      verifiedToken.uid !== STAFF) throw new Error('permission-denied');
  if (!/^CART-[A-Za-z0-9-]{1,64}$/.test(orderId) ||
      !['cashHeld', 'cashReady'].includes(next)) throw new Error('invalid-argument');

  const ref = db.collection('bxhTestOrders').doc(orderId);
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const order = snap.data();
    if (!order || order.buyerUid !== BUYER || order.method !== '現金') throw new Error('not-found');
    if (order.phase === next) return { id: ref.id, phase: next };
    const step = phases[order.phase];
    if (!step || step.next !== next) throw new Error('failed-precondition');
    if (next === 'cashHeld') {
      const qtyBySku = new Map();
      for (const item of order.items) {
        if (!/^[A-Z0-9-]+$/.test(item.sku) || !Number.isSafeInteger(item.qty) || item.qty < 1) throw new Error('invalid-item');
        qtyBySku.set(item.sku, (qtyBySku.get(item.sku) || 0) + item.qty);
      }
      if (!qtyBySku.size) throw new Error('invalid-item');
      const stocks = await tx.getAll(...Array.from(qtyBySku.keys(), sku => db.collection('bxhTestStock').doc(sku)));
      for (const stock of stocks) {
        const available = stock.get('available'), qty = qtyBySku.get(stock.id);
        if (!Number.isSafeInteger(available) || available < qty) throw new Error('insufficient-stock');
        tx.update(stock.ref, { available: available - qty });
      }
    }
    const now = new Date();
    tx.update(ref, { phase: next, pickupLabel: step.label, updatedAt: now, updatedBy: STAFF });
    tx.create(ref.collection('events').doc(next), { phase: next, actorUid: STAFF, at: now });
    return { id: ref.id, phase: next };
  });
}
module.exports = { advancePickup };
