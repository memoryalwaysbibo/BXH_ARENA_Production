// Local display preference only. Never write account or theme entitlements.
window.BXHGlass = (() => {
  'use strict';
  const root = document.documentElement;
  const defaults = 50;
  const valid = n => Number.isInteger(n) && n >= 0 && n <= 100 && n % 5 === 0;
  let key = '', value = defaults, revision = 0;
  function paint(n) {
    value = n;
    root.style.setProperty('--bxh-glass-alpha', String((100 - n) / 100));
    root.style.setProperty('--bxh-glass-blur', n === 100 || n === 0 ? '0px' : '1.6px');
    const box = document.querySelector('[data-glass-panel]');
    if (!box) return;
    box.dataset.glassPanel = String(revision);
    const range = box.querySelector('input');
    range.value = String(n);
    range.setAttribute('aria-valuetext', n + '% 透明');
    box.querySelector('output').textContent = n + '%';
    for (const button of box.querySelectorAll('[aria-pressed]')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.glassValue) === n));
    }
  }
  function sync(uid, theme) {
    const next = uid ? 'bxh.glass.v1.' + encodeURIComponent(uid) + '.' + theme : '';
    if (next === key) return;
    key = next;
    revision++;
    root.toggleAttribute('data-player-glass', Boolean(uid));
    let saved;
    try { if (key) saved = localStorage.getItem(key); } catch {}
    paint(saved && String(Number(saved)) === saved && valid(Number(saved)) ? Number(saved) : defaults);
  }
  function controls() {
    if (!key) return '';
    return `<div class="glass-setting" data-glass-panel="${revision}">
      <label for="bxh-glass-range">玻璃透明度 <output for="bxh-glass-range">${value}%</output></label>
      <input type="range" id="bxh-glass-range" min="0" max="100" step="5" value="${value}" aria-valuetext="${value}% 透明">
      <div class="glass-ends"><span>不透明</span><span>全透明</span></div>
      <div class="glass-presets">${[30,50,70].map(n=>`<button type="button" data-glass-value="${n}" aria-pressed="${n===value}">${n}%</button>`).join('')}
      <button type="button" data-glass-value="reset">恢復預設</button></div>
    </div>`;
  }
  function adjust(event) {
    const el = event.target;
    const box = el.closest?.('[data-glass-panel]');
    if (!key || !box?.isConnected || box.dataset.glassPanel !== String(revision)) return;
    const choice = event.type === 'click' ? el.dataset.glassValue : el.id === 'bxh-glass-range' ? el.value : undefined;
    const n = choice === 'reset' ? defaults : Number(choice);
    if (!valid(n)) return;
    paint(n);
    if (event.type === 'input') return;
    try {
      if (choice === 'reset') localStorage.removeItem(key);
      else localStorage.setItem(key, String(n));
    } catch { window.showToast?.('已套用，但此裝置無法儲存透明度', true); }
  }
  for (const type of ['click','input','change']) document.addEventListener(type, adjust);
  return {sync, controls};
})();
