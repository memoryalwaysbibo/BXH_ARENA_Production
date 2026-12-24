'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const core = fs.readFileSync(path.join(root, 'modules/main-app/core.js'), 'utf8');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));
const microtasks = () => new Promise(resolve => setImmediate(resolve));

function between(source, start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert(from >= 0 && to > from, 'Production seam is missing: ' + start);
  return source.slice(from, to);
}

function row(overrides = {}) {
  return {
    code: 'BXH-FIXTURE-A', name: 'Synthetic event', visibility: 'public', publishedAt: 1,
    registrationVisibility: 'public', eventAuthority: 'official', hostName: 'Synthetic host', eventDate: '2099-06-01', startAt: '12:00',
    tournamentPhase: 'waiting', registrationStatus: 'open', registrationEnabled: true,
    registrationOpenAt: 1700000000000, registrationCloseAt: 1900000000000,
    cancellationDeadline: 1900000000000, capacity: 32, confirmedCount: 2,
    waitlistEnabled: true, waitlistCapacity: 4, waitlistCount: 0, updatedAt: 1,
    fee: 100, location: 'Fixture hall', formatType: 'single', eventDescription: 'Fixture introduction',
    parsedData: { meta: {}, players: [{ id: 'p1', name: 'Synthetic participant', checkedIn: false }], matches: [] },
    bracketView: JSON.stringify({ matches: [] }), ...overrides,
  };
}

function fresh(items, metadata = {}) {
  return { ok: true, items, rawCount: items.length, fromCache: false, hasPendingWrites: false, excluded: [], ...metadata };
}

// This VM executes production coordinator/projection/status functions, not a
// reimplementation. DOM identity is tested separately in the full-runtime
// browser suite. RAF, time, auth and cloud responses are deterministic here.
function harness() {
  const frames = new Map(), timers = new Map(), subscriptions = [], queries = [], registrationQueries = [], writes = [];
  let nextId = 0, renders = 0, now = 1800000000000;
  const document = { hidden: false, addEventListener() {}, querySelectorAll: () => [] };
  const window = {
    addEventListener() {},
    requestAnimationFrame: callback => { const id = ++nextId; frames.set(id, callback); return id; },
    cancelAnimationFrame: id => frames.delete(id),
    BXHLobbyFastCache: { write: items => writes.push(items) },
    cloudSync: {
      connect: async () => true,
      queryPublicTournaments: () => new Promise((resolve, reject) => queries.push({ resolve, reject })),
      queryMyRegistrations: () => new Promise((resolve, reject) => registrationQueries.push({ resolve, reject })),
      getPublicTournamentSummary: async code => row({ code }),
      subscribePublicTournaments: callback => {
        const subscription = { callback, stopped: false }; subscriptions.push(subscription);
        return () => { subscription.stopped = true; };
      },
    },
  };
  class FixtureDate extends Date { static now() { return now; } }
  const context = {
    window, document, console, Date: FixtureDate,
    setTimeout: callback => { const id = ++nextId; timers.set(id, callback); return id; },
    clearTimeout: id => timers.delete(id),
    setInterval() {}, clearInterval() {},
    appPhase: 'player-center', playerActiveTab: 'home', guestActiveTab: 'events', currentRole: 'player',
    firebaseUser: { uid: 'fixture-player' }, userProfile: { role: 'player', active: true },
    publicTournamentsCache: null, publicTournamentsError: null,
    myRegistrationsCache: [], myRegistrationsLoading: false, myRegistrationsError: null, myRegistrationsTournamentInfo: {},
    findEventsFilters: { keyword: '', date: '', region: '', format: 'all' }, findEventsFiltersOpen: false,
    lobbySectionExpanded: { live: true, registration: true, waiting: true, settling: true, ended: true },
    PUBLIC_TOURNAMENTS_ERROR_MESSAGES: { network: 'Fixture network failure' },
    FORMAT_LABELS: { single: 'Single elimination', double: 'Double elimination' },
    esc: value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]),
    mailboxContext: () => ({ open: false }), cloudAvailable: () => true,
    currentAuthUid: () => context.firebaseUser?.uid || '',
    render: () => { renders++; },
    roomStatusHtml: phase => '<span>' + phase + '</span>',
    renderRegistrationCountdown: () => '<span data-registration-countdown="1">countdown</span>',
    mapRegistrationError: error => String(error.message || error),
  };
  vm.createContext(context);
  vm.runInContext(read('modules/main-app/domain-utils.js'), context);
  vm.runInContext(read('modules/main-app/registration-utils.js'), context);
  Object.assign(context, window.BXHDomainUtils, window.BXHRegistrationUtils);
  vm.runInContext(between(core, 'let publicTournamentsLoading = false;', 'let findEventsFilters = '), context);
  vm.runInContext(between(core, 'function getEffectiveRegistrationStatus(', '\nfunction findEventsSummaryLine('), context);
  vm.runInContext(between(core, 'function lobbyEventStartMs(', '\nlet guestActiveTab = '), context);
  vm.runInContext(between(core, 'function tickRegistrationCountdowns(){', '\nsetInterval(tickRegistrationCountdowns,1000);'), context);
  vm.runInContext('function handleAction(action,target){' +
    between(core, '  if(action==="load-my-registrations"){', '\n  if(action==="apply-find-events-filter"){') + '}', context);
  vm.runInContext('captureLobbyContext(); myRegistrationsCache=[];', context);
  const api = vm.runInContext(`({
    apply: applyPublicTournamentItems, signature: publicTournamentListSignature, summary: lobbySummary,
    actions: lobbyRegistrationButtons, roster: lobbyPlayerRosterHtml, capture: captureLobbyContext, current: lobbyContextIsCurrent,
    request: requestLobbyRender, reconcile: reconcileLobbyContext, refresh: reconcilePublicTournamentsNow,
    subscribe: startPublicTournamentsRealtime, stop: stopPublicTournamentsRealtime, rosterWatches: reconcileLobbyRosterWatches,
    handle: handleAction, remember: rememberLobbyTemplate, patchChildren: patchLobbyChildren,
    invalidateRegistrations: invalidateMyRegistrationsCache,
    tick: tickRegistrationCountdowns, visible: isTournamentLobbyVisible,
    state: () => ({ cache: publicTournamentsCache, freshness: publicTournamentsFreshness,
      loading: publicTournamentsLoading, generation: lobbyGeneration })
  })`, context);
  return { ...api, context, document, window, frames, timers, queries, registrationQueries, subscriptions, writes,
    advance: milliseconds => { now += milliseconds; },
    renders: () => renders,
    frame() { const pending = [...frames.values()]; frames.clear(); for (const callback of pending) callback(); },
    run: source => vm.runInContext(source, context),
  };
}

test('presentation signature ignores raw match bookkeeping but retains the newest raw cache', () => {
  const h = harness(), first = [row()];
  h.apply(first, { source: fresh(first) }); h.frame();
  const next = clone(first);
  next[0].updatedAt++;
  next[0].bracketView = JSON.stringify({ matches: [{ scoreA: 4, scoreB: 2 }], revision: 9 });
  next[0].parsedData.matches = [{ scoreA: 4, scoreB: 2 }];
  assert.equal(h.signature(first), h.signature(next));
  assert.equal(h.apply(next, { source: fresh(next) }), false);
  assert.equal(h.state().cache, next, 'Cache must not be skipped just because UI is unchanged');
  assert.equal(h.state().cache[0].parsedData.matches[0].scoreA, 4);
  assert.equal(h.frames.size, 0);
  assert.equal(h.writes.at(-1), next);
});

test('presentation signature includes user-visible metadata without relying on updatedAt', () => {
  const h = harness(), baseline = row();
  const variants = {
    name: item => { item.name = 'Changed title'; },
    host: item => { item.hostName = 'Changed host'; },
    nestedName: item => { item.parsedData.meta.name = 'Changed nested title'; },
    date: item => { item.eventDate = '2099-06-02'; },
    location: item => { item.location = 'Changed hall'; },
    capacity: item => { item.capacity++; },
    confirmed: item => { item.confirmedCount++; },
    waitlistCount: item => { item.waitlistCount++; },
    waitlistEnabled: item => { item.waitlistEnabled = false; },
    waitlistCapacity: item => { item.waitlistCapacity++; },
    openAt: item => { item.registrationOpenAt++; },
    closeAt: item => { item.registrationCloseAt++; },
    cancelDeadline: item => { item.cancellationDeadline++; },
    fee: item => { item.fee++; },
    description: item => { item.eventDescription = 'Changed introduction'; },
    poster: item => { item.posterUrl = 'https://example.invalid/synthetic.png'; },
    rosterName: item => { item.parsedData.players[0].name = 'Changed public name'; },
    checkIn: item => { item.parsedData.players[0].checkedIn = true; },
    visibility: item => { item.visibility = 'private'; },
    cancelled: item => { item.eventCancelled = true; },
  };
  for (const [label, mutate] of Object.entries(variants)) {
    const changed = clone(baseline); mutate(changed);
    assert.notEqual(h.signature([baseline]), h.signature([changed]), label);
    assert.equal(changed.updatedAt, baseline.updatedAt, 'Fixture must preserve updatedAt');
  }
});

test('bursts share one animation frame and render only the latest complete cache', () => {
  const h = harness();
  for (let count = 2; count < 12; count++) {
    const items = [row({ confirmedCount: count })];
    h.apply(items, { source: fresh(items) });
  }
  assert.equal(h.frames.size, 1);
  assert.equal(h.renders(), 0);
  assert.equal(h.state().cache[0].confirmedCount, 11);
  h.frame();
  assert.equal(h.renders(), 1);
  assert.equal(h.frames.size, 0);
});

test('metadata-only server/cache/pending transitions change eligibility and schedule a refresh', () => {
  const h = harness(), items = [row()];
  const actions = () => h.actions(h.summary(items[0]), true);
  h.apply(items, { source: fresh(items, { fromCache: true }) }); h.frame();
  assert.doesNotMatch(actions(), />前往報名</);
  assert.match(actions(), />查看資訊（待確認）</);
  assert.equal(h.apply(items, { source: fresh(items) }), true);
  assert.equal(h.frames.size, 1); h.frame();
  assert.match(actions(), />前往報名</);
  assert.equal(h.apply(items, { source: fresh(items, { hasPendingWrites: true }) }), true); h.frame();
  assert.doesNotMatch(actions(), />前往報名</);
  assert.equal(h.state().freshness, 'unknown');
  h.apply(items, { source: fresh(items) }); h.frame();
  h.apply(items, { source: fresh(items, { fromCache: true }) }); h.frame();
  assert.doesNotMatch(actions(), />前往報名</);
});

test('missing eligibility fields and omitted rooms never preserve a false signup claim', () => {
  const h = harness();
  const missing = row({ registrationEnabled: undefined, registrationStatus: undefined, registrationOpenAt: undefined });
  h.apply([missing], { source: fresh([missing]) }); h.frame();
  assert.doesNotMatch(h.actions(h.summary(missing), true), />前往報名</);
  h.apply([], { source: fresh([], { fromCache: true }) }); h.frame();
  assert.equal(h.state().freshness,'unknown');
  assert.equal(h.state().cache[0],missing,'Unconfirmed cache emptiness must not withdraw the last valid preview');
  const preview=h.run('renderTournamentLobby({loggedIn:true})');
  assert.match(preview,/上次公開列表預覽/);
  assert.match(preview,/待確認/);
  assert.doesNotMatch(preview,/前往報名|cancel-my-registration|lobby-roster-player|class="arena-quota"/);
  h.apply([], { source: fresh([]) }); h.frame();
  assert.deepEqual(Array.from(h.state().cache), [], 'Cache must remain faithful to the actual authoritative server snapshot');
  assert.doesNotMatch(h.run('renderTournamentLobby({loggedIn:true})'), /data-lobby-code=/);
});

test('missing source metadata and invalid counts or capacities cannot authorize signup wording', () => {
  const h = harness(), items = [row()];
  for (const source of [null, { ok: true }, { ok: true, fromCache: false }, { ok: true, hasPendingWrites: false }]) {
    h.apply(items, { source }); h.frame();
    assert.doesNotMatch(h.actions(h.summary(items[0]), true), />前往報名</);
  }
  for (const patch of [{ confirmedCount: undefined }, { confirmedCount: -1 }, { capacity: undefined },
    { capacity: 0 }, { waitlistCount: undefined }, { waitlistCapacity: -1 }]) {
    const item = row(patch); h.apply([item], { source: fresh([item]) }); h.frame();
    assert.doesNotMatch(h.actions(h.summary(item), true), />查看與(?:報名|加入備取)</, JSON.stringify(patch));
  }
});

test('confirmed full, closed and cancelled snapshots immediately remove signup wording', () => {
  const h = harness();
  for (const [label, item] of [
    ['full', row({ confirmedCount: 32, waitlistCount: 4 })],
    ['closed', row({ registrationCloseAt: 1799999999999 })],
    ['cancelled', row({ eventCancelled: true })],
  ]) {
    h.apply([item], { source: fresh([item]) });
    const actions = h.actions(h.summary(item), true);
    assert.doesNotMatch(actions, />前往報名</, label);
    assert.doesNotMatch(actions, /data-action="lobby-register"/, label);
  }
});

test('navigation and identity changes invalidate queued lobby work', () => {
  const h = harness();
  const old = h.capture(); h.request();
  h.context.appPhase = 'landing'; h.reconcile();
  assert.equal(h.current(old), false); h.frame(); assert.equal(h.renders(), 0);
  h.context.appPhase = 'player-center'; h.reconcile();
  const returned = h.capture(); h.request();
  h.context.firebaseUser = { uid: 'second-player' }; h.reconcile();
  assert.equal(h.current(returned), false); h.frame(); assert.equal(h.renders(), 0);
  assert.equal(h.state().freshness, 'unknown');
  assert.equal(h.context.myRegistrationsCache, null);
});

test('same-UID reauthentication fences previous public requests and registration ownership', async () => {
  const h = harness();
  const context = h.capture(), pending = h.refresh('before same-UID reauth'); await microtasks();
  assert.equal(h.queries.length, 1);
  const auth = between(core, 'async function processAuthStateChangeImpl(', '\n            const communityRoomAuthContext=');
  assert.match(auth, /lobbyAuthEpoch\+\+/, 'The actual auth callback must invalidate same-UID sessions');
  h.run('lobbyAuthEpoch++; reconcileLobbyContext();');
  assert.equal(h.current(context), false);
  const latest = [row({ name: 'Current auth generation' })]; h.apply(latest, { source: fresh(latest) });
  h.queries[0].resolve(fresh([row({ name: 'Old auth generation' })])); await pending;
  assert.equal(h.state().cache, latest); assert.equal(h.context.myRegistrationsCache, null);
});

test('registration mutation invalidation rejects old data without clearing the replacement loader', async () => {
  const h = harness();
  h.handle('load-my-registrations'); await microtasks();
  h.invalidateRegistrations();
  assert.equal(h.context.myRegistrationsCache, null); assert.equal(h.context.myRegistrationsLoading, false);
  h.handle('load-my-registrations'); await microtasks();
  assert.equal(h.registrationQueries.length, 2);
  h.registrationQueries[0].resolve([{ tournamentCode: 'BXH-FIXTURE-A', status: 'waitlist', marker: 'old' }]);
  await microtasks();
  assert.equal(h.context.myRegistrationsCache, null);
  assert.equal(h.context.myRegistrationsLoading, true, 'Stale finally must not clear current busy state');
  h.registrationQueries[1].resolve([{ tournamentCode: 'BXH-FIXTURE-A', status: 'confirmed', marker: 'current' }]);
  await microtasks();
  assert.equal(h.context.myRegistrationsCache[0].marker, 'current');
  assert.equal(h.context.myRegistrationsLoading, false);
});

test('same-account home-to-registered navigation permits the pending ownership-safe registration result', async () => {
  const h = harness();
  h.handle('load-my-registrations'); await microtasks();
  h.context.playerActiveTab = 'registered'; h.reconcile();
  h.registrationQueries[0].resolve([{ tournamentCode: 'BXH-FIXTURE-A', status: 'confirmed' }]);
  await microtasks();
  assert.equal(h.context.myRegistrationsCache[0].status, 'confirmed');
  assert.equal(h.context.myRegistrationsLoading, false);
});

test('mailbox overlay suppresses lobby refreshes even while the home tab stays selected', () => {
  const h = harness();
  h.context.mailboxContext = () => ({ open: true });
  h.reconcile();
  assert.equal(h.visible(), false);
  const items = [row()]; h.apply(items, { source: fresh(items) });
  assert.equal(h.frames.size, 0);
  assert.equal(h.state().cache, items);
});

test('a stopped realtime callback cannot update a newly entered lobby', () => {
  const h = harness(); h.subscribe();
  const old = h.subscriptions[0];
  h.context.appPhase = 'landing'; h.reconcile();
  h.context.appPhase = 'player-center'; h.reconcile(); h.subscribe();
  assert.equal(old.stopped, true);
  const latest = [row({ name: 'Current visit' })];
  h.subscriptions.at(-1).callback(fresh(latest));
  old.callback(fresh([row({ name: 'Obsolete visit' })]));
  assert.equal(h.state().cache[0].name, 'Current visit');
});

test('a query begun before a newer snapshot cannot overwrite it', async () => {
  const h = harness();
  const pending = h.refresh('fixture');
  await microtasks();
  assert.equal(h.queries.length, 1);
  const latest = [row({ name: 'Current snapshot' })];
  h.apply(latest, { source: fresh(latest) });
  h.queries[0].resolve(fresh([row({ name: 'Obsolete query' })]));
  await pending;
  assert.equal(h.state().cache[0].name, 'Current snapshot');
});

test('a late old-view query cannot overwrite a new-view response or loading state', async () => {
  const h = harness();
  const old = h.refresh('old visit'); await microtasks();
  h.context.appPhase = 'landing'; h.reconcile();
  h.context.appPhase = 'player-center'; h.reconcile();
  const current = h.refresh('current visit'); await microtasks();
  assert.equal(h.queries.length, 2);
  h.queries[1].resolve(fresh([row({ name: 'Current query' })])); await current;
  h.queries[0].resolve(fresh([row({ name: 'Obsolete query' })])); await old;
  assert.equal(h.state().cache[0].name, 'Current query');
});

test('T0 expiry requests refresh without clearing the current cache', async () => {
  const h = harness(), items = [row()];
  h.apply(items, { source: fresh(items) }); h.frame();
  const element = { dataset: {}, textContent: '', getAttribute: () => String(Date.now() - 1) };
  h.document.querySelectorAll = selector => selector === '[data-registration-countdown]' ? [element] : [];
  h.tick();
  await microtasks();
  assert.equal(h.queries.length, 1);
  assert.equal(h.state().cache, items);
  assert.equal(element.dataset.expired, 'true');
  h.tick();
  await microtasks();
  assert.equal(h.queries.length, 1, 'A countdown must not issue repeated T0 requests');
  h.queries[0].resolve(fresh(items));
  await microtasks();
});

test('an unrelated render cannot consume an overdue registration boundary before its ticker', async () => {
  for (const field of ['registrationOpenAt', 'registrationCloseAt', 'cancellationDeadline']) {
    const h = harness(), items = [row({ [field]: 1800000000100,
      ...(field === 'registrationOpenAt' ? { registrationStatus: 'scheduled' } : {}) })];
    h.apply(items, { source: fresh(items) }); h.frame();
    h.advance(101);
    // Execute the actual renderer's mount path after the wall-clock change.
    // The newly generated presentation no longer contains an expired countdown.
    h.document.createElement = () => ({ content: { querySelector: () => ({}) } });
    const app = element('main', {}); app.querySelector = () => null;
    h.run('renderStableLobbyScreen')(app, '<div data-lobby-root></div>');
    h.tick(); await microtasks();
    assert.equal(h.queries.length, 1, field + ' still requires a fresh public query after another render');
    assert.equal(h.state().cache, items, 'Keep the existing lobby while the fresh query is pending');
    h.tick(); await microtasks();
    assert.equal(h.queries.length, 1, 'An overdue boundary is consumed only once');
    h.queries[0].resolve(fresh(items)); await microtasks();
  }
});

test('a newer snapshot may replace a superseded registration boundary before the ticker', async () => {
  const h = harness(), items = [row({ registrationOpenAt: 1800000000100, registrationStatus: 'scheduled' })];
  h.apply(items, { source: fresh(items) }); h.frame(); h.advance(101);
  const newer = [row({ registrationOpenAt: 1800000100000, registrationStatus: 'scheduled' })];
  h.apply(newer, { source: fresh(newer) }); h.frame();
  h.tick(); await microtasks();
  assert.equal(h.queries.length, 0, 'A complete newer source supersedes the old schedule');
  assert.equal(h.state().cache, newer);
});

test('wall-clock cutoff without a snapshot immediately removes signup wording', async () => {
  const h = harness(), items = [row({ registrationCloseAt: 1800000000100 })];
  h.apply(items, { source: fresh(items) }); h.frame();
  assert.match(h.actions(h.summary(items[0]), true), />前往報名</);
  h.advance(100); h.tick(); await microtasks();
  assert.equal(h.queries.length, 1); assert.equal(h.frames.size, 1);
  assert.equal(h.state().cache, items, 'Do not blank the lobby while the boundary query is pending');
  assert.match(h.actions(h.summary(items[0]), true), /報名截止/);
  assert.doesNotMatch(h.actions(h.summary(items[0]), true), />前往報名</);
  h.tick(); await microtasks(); assert.equal(h.queries.length, 1);
  h.queries[0].resolve(fresh(items)); await microtasks();
});

test('wall-clock cancellation deadline removes a retained cancellation action without a snapshot', async () => {
  const h = harness(), items = [row({ cancellationDeadline: 1800000000100 })];
  h.context.myRegistrationsCache = [{ tournamentCode: 'BXH-FIXTURE-A', status: 'confirmed' }];
  h.apply(items, { source: fresh(items) }); h.frame();
  assert.match(h.actions(h.summary(items[0]), true), /data-action="cancel-my-registration"/);
  h.advance(100); h.tick(); await microtasks();
  assert.doesNotMatch(h.actions(h.summary(items[0]), true), /data-action="cancel-my-registration"/);
  assert.equal(h.frames.size, 1); assert.equal(h.queries.length, 1);
  h.queries[0].resolve(fresh(items)); await microtasks();
});

test('an older failed initial query cannot clear a newer successful snapshot', async () => {
  const h = harness();
  h.handle('load-public-tournaments'); await microtasks();
  assert.equal(h.queries.length, 1);
  const latest = [row({ name: 'Current successful snapshot' })];
  h.apply(latest, { source: fresh(latest) }); h.frame();
  h.queries[0].reject(Error('Expected synthetic old-query failure'));
  await microtasks();
  assert.equal(h.state().cache, latest);
  assert.equal(h.state().freshness, 'server');
  assert.equal(h.context.publicTournamentsError, null);
  assert.equal(h.state().loading, false);
});

test('an identical manual refresh still clears a busy state rendered while awaiting it', async () => {
  const h = harness(), items = [row()];
  h.apply(items, { source: fresh(items) }); h.frame();
  h.handle('refresh-public-tournaments'); await microtasks();
  assert.equal(h.state().loading, true);
  // Another authorized UI update can paint the current loading state while the
  // request is pending. Its completion must always schedule the enabled state.
  h.request(); h.frame();
  h.queries[0].resolve(fresh(items)); await microtasks();
  assert.equal(h.state().loading, false);
  assert.equal(h.frames.size, 1);
});

// Minimal deterministic tree model for patch algorithm tests. This does not
// emulate focus, layout, native details activation or actual browser events;
// those remain the responsibility of lobby-stable-updates.spec.cjs.
class VirtualNode {
  constructor(tag, attrs = {}, children = []) {
    this.nodeType = tag === '#text' ? 3 : 1;
    this.nodeName = tag === '#text' ? '#text' : tag.toUpperCase();
    this.tagName = this.nodeType === 1 ? this.nodeName : undefined;
    this.attrs = new Map(Object.entries(attrs));
    this.childNodes = []; this.parentNode = null;
    this.nodeValue = this.nodeType === 3 ? attrs.value : null;
    for (const child of children) this.insertBefore(child, null);
  }
  get attributes() { return [...this.attrs].map(([name, value]) => ({ name, value })); }
  get id() { return this.getAttribute('id') || ''; }
  get firstChild() { return this.childNodes[0] || null; }
  get nextSibling() {
    if (!this.parentNode) return null;
    return this.parentNode.childNodes[this.parentNode.childNodes.indexOf(this) + 1] || null;
  }
  get outerHTML() {
    if (this.nodeType === 3) return String(this.nodeValue);
    return '<' + this.tagName + JSON.stringify([...this.attrs]) + '>' + this.childNodes.map(node => node.outerHTML).join('') + '</' + this.tagName + '>';
  }
  get open() { return this.hasAttribute('open'); }
  set open(value) { value ? this.setAttribute('open', '') : this.removeAttribute('open'); }
  getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null; }
  hasAttribute(name) { return this.attrs.has(name); }
  setAttribute(name, value) { this.attrs.set(name, String(value)); }
  removeAttribute(name) { this.attrs.delete(name); }
  insertBefore(node, cursor) {
    if (node === cursor) return node;
    if (cursor !== null && cursor.parentNode !== this) throw Error('Invalid insertion cursor');
    node.remove();
    const at = cursor === null ? this.childNodes.length : this.childNodes.indexOf(cursor);
    this.childNodes.splice(at, 0, node); node.parentNode = this; return node;
  }
  remove() {
    if (!this.parentNode) return;
    this.parentNode.childNodes.splice(this.parentNode.childNodes.indexOf(this), 1); this.parentNode = null;
  }
  cloneNode(deep) {
    return new VirtualNode(this.nodeType === 3 ? '#text' : this.tagName, Object.fromEntries(this.attrs),
      deep ? this.childNodes.map(node => node.cloneNode(true)) : []);
  }
}

function element(tag, attrs, ...children) {
  return new VirtualNode(tag, attrs, children.flat().map(child => typeof child === 'string' ? new VirtualNode('#text', { value: child }) : child));
}
function treeCard(code, count) {
  return element('details', { 'data-lobby-code': code }, element('summary', {}, code),
    element('div', { class: 'lobby-card-detail' }, element('span', {}, String(count)),
      element('details', { class: 'lobby-roster-block' }, element('summary', {}, 'roster')),
      element('button', { 'data-action': 'view-public-tournament', 'data-code': code }, 'info')));
}
function patchTree(h, current, next, cards = [], hold = false) {
  const patch = { hold, deferred: false, cards: new Map(cards) };
  h.patchChildren(current, next, patch); return patch;
}

test('virtual DOM count patch retains nested details and plugin-owned attributes', () => {
  const h = harness(), a = treeCard('A', 1), root = element('div', {}, a);
  h.remember(root); a.open = true;
  const detail = a.childNodes[1], roster = detail.childNodes[1], button = detail.childNodes[2];
  roster.open = true; a.setAttribute('data-poster-access-hook', '1');
  a.setAttribute('data-poster-permission-busy', '1');
  patchTree(h, root, element('div', {}, treeCard('A', 2)), [['room:A', a]]);
  assert.equal(root.childNodes[0], a); assert.equal(detail.childNodes[1], roster); assert.equal(detail.childNodes[2], button);
  assert(a.open && roster.open); assert.equal(a.getAttribute('data-poster-access-hook'), '1');
  assert.equal(a.getAttribute('data-poster-permission-busy'), '1');
  assert.equal(detail.childNodes[0].childNodes[0].nodeValue, '2');
});

test('virtual DOM reorder and cross-section movement retain code-keyed cards and actions', () => {
  const h = harness(), a = treeCard('A', 1), b = treeCard('B', 2);
  const left = element('section', { 'data-lobby-section': 'left' }, a, b);
  const right = element('section', { 'data-lobby-section': 'right' }), root = element('div', {}, left, right);
  h.remember(root); const button = a.childNodes[1].childNodes[2];
  patchTree(h, root, element('div', {},
    element('section', { 'data-lobby-section': 'left' }, treeCard('B', 3)),
    element('section', { 'data-lobby-section': 'right' }, treeCard('A', 4))), [['room:A', a], ['room:B', b]]);
  assert.deepEqual(left.childNodes, [b]); assert.deepEqual(right.childNodes, [a]);
  assert.equal(a.childNodes[1].childNodes[2], button); assert.equal(button.getAttribute('data-code'), 'A');
});

test('virtual DOM held-gesture structural changes drain after release', () => {
  const h = harness(), a = treeCard('A', 1), b = treeCard('B', 2), root = element('div', {}, a, b);
  h.remember(root); const desired = element('div', {}, treeCard('B', 4));
  const patch = patchTree(h, root, desired, [['room:A', a], ['room:B', b]], true);
  assert.equal(patch.deferred, true); assert.deepEqual(root.childNodes, [a, b]);
  patchTree(h, root, desired, [['room:A', a], ['room:B', b]]);
  assert.deepEqual(root.childNodes, [b]); assert.equal(b.childNodes[1].childNodes[0].childNodes[0].nodeValue, '4');
});

test('virtual DOM unchanged generated permission control preserves external visibility and text', () => {
  const h = harness();
  const make = count => element('div', {}, element('span', {}, String(count)),
    element('button', { 'data-poster-manage': '', hidden: '' }, 'Add photo'));
  const root = make(1); h.remember(root); const button = root.childNodes[1];
  button.removeAttribute('hidden'); button.childNodes[0].nodeValue = 'Replace photo';
  patchTree(h, root, make(2));
  assert.equal(root.childNodes[1], button); assert.equal(button.hasAttribute('hidden'), false);
  assert.equal(button.childNodes[0].nodeValue, 'Replace photo');
});

test('virtual DOM public-player action keys cannot retarget a retained button', () => {
  const h = harness();
  const player = id => element('button', { 'data-action': 'card-event-open', 'data-code': 'A', 'data-player-id': id }, id);
  const one = player('one'), two = player('two'), root = element('div', {}, one, two); h.remember(root);
  patchTree(h, root, element('div', {}, player('two'), player('one')));
  assert.deepEqual(root.childNodes, [two, one]);
});

function viewportHarness() {
  const jobs = []; let y = 100;
  const noop = () => {};
  const context = {
    document: { querySelector: () => null }, window: { get scrollY() { return y; }, scrollTo: (_x, next) => { y = next; } },
    __lastRenderedViewportKey: null, __viewportRestoreToken: 0,
    restoreHorizontalNavPositions: noop, currentRenderViewportKey: () => 'same',
    requestAnimationFrame: callback => jobs.push(callback), setTimeout: callback => jobs.push(callback),
    hunterClashEntry: null, appPhase: 'player-center', playerActiveTab: 'home',
    syncBoardFullscreen: noop, scheduleCourtCallPoll: noop, syncPublicTournamentsRealtimeState: noop,
    bindTitleEditor: noop, bindPlayerCardInputs: noop, renderPlayerCardOverlay: noop,
    bindOnsiteWaitlistPanel: noop, positionAccountMenuOverlay: noop,
    isTournamentLobbyVisible: () => true, render: () => { y += 40; },
  };
  vm.createContext(context);
  const modalDeclarations = [...core.matchAll(/^let pendingModal = null;$/gm)];
  assert.equal(modalDeclarations.length, 1, 'exact initial modal declaration is required');
  vm.runInContext(modalDeclarations[0][0], context);
  vm.runInContext(between(core, 'function isCurrentPlayerPasswordModal(mm){', '\nfunction renderModal(){'), context);
  vm.runInContext(between(core, 'function finishRenderViewport(snapshot){', '\nlet authFormRenderContext='), context);
  vm.runInContext(between(core, 'function renderPreservingScroll(){', '\nlet communityRoomSnapshotGeneration='), context);
  const renderer = between(core, 'function render(){', '\nfunction renderAdminSuccessScreen(){');
  const marker = '  } finally {';
  const from = renderer.lastIndexOf(marker), to = renderer.lastIndexOf('\n  }\n}');
  assert(from >= 0 && to > from, 'Actual render finally viewport seam is required');
  vm.runInContext('function finalize(__viewportSnapshot){' + renderer.slice(from + marker.length, to) + '}', context);
  return { context, getY: () => y, setY: value => { y = value; }, drain: () => { while (jobs.length) jobs.shift()(); } };
}

test('actual render finally preserves stable-lobby anchor correction and cancels delayed snapback', () => {
  const h = viewportHarness(), snapshot = { key: 'same', preserve: true, x: 0, y: 100 };
  h.context.finishRenderViewport(snapshot); // Previously scheduled legacy restoration.
  h.setY(140); h.context.finalize({ ...snapshot, lobbyPatched: true });
  assert.equal(h.getY(), 140, 'Do not undo the keyed patch anchor adjustment');
  h.setY(190); h.drain();
  assert.equal(h.getY(), 190, 'Do not undo subsequent user scrolling from old scheduled work');
});

test('non-lobby render finally keeps legacy viewport restoration', () => {
  const h = viewportHarness(); h.setY(140);
  h.context.finalize({ key: 'same', preserve: true, x: 0, y: 100 });
  assert.equal(h.getY(), 100);
  h.setY(190); h.drain(); assert.equal(h.getY(), 100);
});

test('renderPreservingScroll does not override stable-lobby anchor correction', () => {
  const h = viewportHarness();
  h.context.renderPreservingScroll(); assert.equal(h.getY(), 140);
  h.context.isTournamentLobbyVisible = () => false;
  h.context.renderPreservingScroll(); assert.equal(h.getY(), 140, 'Other screens retain legacy scroll restoration');
});


test('poster hidden CSS is scoped to permission controls and its entrypoint cache key is updated', () => {
  const css = read('modules/main-css/lobby-community.css');
  assert.match(css, /\[data-poster-manage\]\[hidden\]\s*\{\s*display\s*:\s*none\s*!important\s*;?\s*\}/);
  const index = read('index.html');
  assert.match(index, /href="modules\/main-css\/lobby-community\.css\?[^"\n]*poster-hidden=20261011-1[^"\n]*"/);
});


test('shipped lobby hover fix only disables the card filter and has a fresh stylesheet cache key', () => {
  const css = read('modules/main-css/lobby-community.css');
  assert.match(css, /\[data-lobby-root\]\s+\.lobby-compact-card:hover\s*\{\s*filter\s*:\s*none\s*!important\s*;?\s*\}/);
  const index = read('index.html');
  assert.match(index, /href="modules\/main-css\/lobby-community\.css\?[^"\n]*lobby-hover=20261011-1[^"\n]*"/);
});

test('pilot disabled or unlisted rooms retain legacy roster and ignore embedded projections', () => {
  const h=harness();
  const players=Array.from({length:16},(_,i)=>({id:'p'+i,name:'Old '+i}));
  const item=row({code:'BXH-648T5M',capacity:24,confirmedCount:24,waitlistCapacity:8,waitlistCount:8,parsedData:{players}});
  assert.match(h.roster(h.summary(item)),/lobby-roster-count">16 人/);
  h.window.BXH_LOBBY_REGISTRATION_ROSTER_ENABLED=true;
  h.window.BXH_LOBBY_REGISTRATION_ROSTER_ROOM_CODES=['BXH-OTHER1'];
  const unexpected={...item,lobbyRegistrationRoster:{version:1,confirmed:[{key:'x',name:'Unexpected'}],waitlist:[]}};
  assert.match(h.roster(h.summary(unexpected)),/lobby-roster-count">16 人/);
  assert.doesNotMatch(h.roster(h.summary(unexpected)),/Unexpected|名單確認中/);
});

test('pilot registration summary does not affect unsupported team, community, selection or live rooms', () => {
  const h=harness(), players=[{id:'p1',name:'A'},{id:'p2',name:'B'}];
  h.window.BXH_LOBBY_REGISTRATION_ROSTER_ENABLED=true;
  h.window.BXH_LOBBY_REGISTRATION_ROSTER_ROOM_CODES=['BXH-648T5M'];
  const item=row({code:'BXH-648T5M',confirmedCount:4,waitlistCount:2,parsedData:{players}});
  assert.match(h.roster(h.summary(item)),/6 人 · 正取 4／備取 2/);
  assert.match(h.roster(h.summary({...item,waitlistEnabled:false})),/6 人 · 正取 4／備取 2/);
  for(const overrides of [{battleMode:'team'},{eventAuthority:'community'},{registrationSelection:{}},{tournamentPhase:'live',parsedData:{players,startedAt:1}}]){
    const html=h.roster(h.summary({...item,...overrides}));
    assert.match(html,/lobby-roster-count">2 人</);
    assert.doesNotMatch(html,/正在確認報名名單/);
  }
});

test('independent roster listener reads only expanded room and ignores late or mismatched data',()=>{
  const h=harness();h.window.BXH_LOBBY_REGISTRATION_ROSTER_ENABLED=true;h.window.BXH_LOBBY_REGISTRATION_ROSTER_ROOM_CODES=["BXH-648T5M"];
  const item=row({code:'BXH-648T5M',capacity:24,confirmedCount:24,waitlistCapacity:8,waitlistCount:8,publishedAt:123});
  h.apply([item],{source:fresh([item])});
  const watches=[];h.window.cloudSync.watchLobbyRegistrationRoster=(code,next,fail)=>{
    const w={code,next,fail,closed:false};watches.push(w);return()=>{w.closed=true;};
  };
  h.rosterWatches();assert.equal(watches.length,0);
  const card={open:true,getAttribute:()=>item.code};
  h.document.querySelectorAll=()=>[{closest:()=>card}];
  h.rosterWatches();h.rosterWatches();assert.equal(watches.length,1);
  assert.match(h.roster(h.summary(item)),/正在確認報名名單/);
  const confirmed=Array.from({length:24},(_,i)=>({key:'c'+i,name:'Confirmed '+i}));
  const waitlist=Array.from({length:8},(_,i)=>({key:'w'+i,name:'Wait '+i}));
  const data={version:1,ready:true,publishedAt:123,confirmed,waitlist};
  confirmed[1].name=confirmed[0].name;
  watches[0].next(data);
  assert.equal((h.roster(h.summary(item)).match(/class="lobby-roster-player"/g)||[]).length,32);
  assert.equal((h.roster(h.summary(item)).match(/Confirmed 0</g)||[]).length,2);
  const duplicate=clone(data);duplicate.waitlist[0].key=confirmed[0].key;
  watches[0].next(duplicate);assert.match(h.roster(h.summary(item)),/正在確認報名名單/);
  const changed=clone(data);changed.waitlist[0].name='New wait name';
  watches[0].next(changed);assert.match(h.roster(h.summary(item)),/New wait name/);
  watches[0].next({...data,waitlist:waitlist.slice(0,7)});assert.match(h.roster(h.summary(item)),/正在確認報名名單/);
  watches[0].next({...data,publishedAt:122});assert.match(h.roster(h.summary(item)),/正在確認報名名單/);
  card.open=false;h.rosterWatches();assert(watches[0].closed);
  watches[0].next(data);assert.doesNotMatch(h.roster(h.summary(item)),/Confirmed 0/);
  card.open=true;h.rosterWatches();assert.equal(watches.length,2);
  h.context.playerActiveTab='registered';h.reconcile();assert(watches[1].closed);
});

test('standard config enables all eligible V1 rooms and retains the pilot rollback list',()=>{
  const source=read('index.html');
  const match=source.match(/window\.BXH_LOBBY_REGISTRATION_ROSTER_ROOM_CODES=Object\.freeze\(\[([^\]]*)\]\)/);
  assert(match);assert.equal(match[1],"'BXH-648T5M'");
  assert.match(source,/window\.BXH_LOBBY_REGISTRATION_ROSTER_ENABLED=true/);
  assert.match(source,/window\.BXH_LOBBY_REGISTRATION_ROSTER_STANDARD_ENABLED=true/);
});

test('standard new room auto opts in, without probing unsupported routes or trusting legacy 16-player mirrors',()=>{
  const h=harness();
  h.window.BXH_LOBBY_REGISTRATION_ROSTER_ENABLED=true;
  h.window.BXH_LOBBY_REGISTRATION_ROSTER_STANDARD_ENABLED=true;
  h.window.BXH_LOBBY_REGISTRATION_ROSTER_ROOM_CODES=['BXH-648T5M'];
  const players=Array.from({length:16},(_,i)=>({id:'p'+i,name:'Old '+i}));
  const item=row({code:'BXH-NEW001',capacity:24,confirmedCount:24,waitlistCapacity:8,waitlistCount:8,parsedData:{players}});
  assert.match(h.roster(h.summary(item)),/32 人 · 正取 24／備取 8/);
  assert.doesNotMatch(h.roster(h.summary(item)),/16 人|Old 0/);
  const exclusions=[{registrationVisibility:'private'},{registrationVisibility:undefined},{visibility:'private'},{registrationQueueVersion:2},{registrationFlowVersion:3},{eventAuthority:'community'},{eventAuthority:'test'},{battleMode:'team'},{ticketRoomVersion:1},{partnerOrganizationCode:'p'},{createdByRole:'partner_organizer'},{roomAccessMode:'password'},{testMode:true},{systemClosed:true},{onsiteWaitlistServerOwned:true},{code:'BXH-BZ2JW6'},{code:'PTN-NEW001'},{tournamentPhase:'live'}];
  for(const patch of exclusions)assert.doesNotMatch(h.roster(h.summary({...item,...patch})),/正在確認報名名單/);
  h.window.engagementService={knownRegistrationV2DisplayRoute:()=>true};
  assert.doesNotMatch(h.roster(h.summary(item)),/正在確認報名名單/);
  h.window.engagementService={knownRegistrationV2DisplayRoute:()=>false};
  const empty={...item,confirmedCount:0,waitlistCount:0};
  assert.match(h.roster(h.summary(empty)),/0 人 · 正取 0／備取 0/);
  // The legacy max(confirmed, runtime) remains 16 in both snapshots; a
  // real 0 -> 1 change must still rerender before the B listener catches up.
  assert.notEqual(h.signature([empty]),h.signature([{...empty,confirmedCount:1}]));
  h.window.BXH_LOBBY_REGISTRATION_ROSTER_STANDARD_ENABLED=false;
  assert.match(h.roster(h.summary(item)),/16 人/);
});

test('guest R2 detail must carry authoritative roster eligibility, without an extra client read',()=>{
 const h=harness();h.window.BXH_LOBBY_REGISTRATION_ROSTER_ENABLED=true;h.window.BXH_LOBBY_REGISTRATION_ROSTER_STANDARD_ENABLED=true;
 const raw=row({code:'BXH-NEW002',registrationVisibility:undefined,__r2Summary:true,__r2DetailLoaded:true,confirmedCount:24,waitlistCount:8,lobbyRegistrationRosterEligible:true});
 assert.match(h.roster(h.summary(raw)),/32 人 · 正取 24／備取 8/);
 assert.doesNotMatch(h.roster(h.summary({...raw,lobbyRegistrationRosterEligible:false})),/正在確認報名名單/);
 assert.match(h.roster(h.summary({...raw,__r2DetailLoaded:false})),/展開後讀取名單/);
});

test('PTN pilot is independent, exact room only, supports 192 without enabling waitlist',()=>{
 const h=harness();h.window.BXH_LOBBY_REGISTRATION_ROSTER_ENABLED=true;h.window.BXH_LOBBY_REGISTRATION_ROSTER_STANDARD_ENABLED=true;
 const item=row({code:'PTN-302FA7',eventAuthority:'ticket',createdByRole:'partner_organizer',ticketRoomVersion:1,registrationQueueVersion:2,battleMode:'individual',capacity:192,confirmedCount:192,waitlistEnabled:false,waitlistCapacity:0,waitlistCount:0,publishedAt:123});
 assert.doesNotMatch(h.roster(h.summary(item)),/正在確認報名名單/);
 h.window.BXH_PTN_LOBBY_ROSTER_PILOT=true;
 assert.match(h.roster(h.summary(item)),/192 人 · 正取 192／備取 0/);
 for(const patch of [{code:'PTN-ABC123'},{registrationVisibility:'private'},{roomAccessMode:'password'},{registrationQueueVersion:1},{registrationFlowVersion:3},{ticketRoomVersion:0},{createdByRole:'admin'},{waitlistEnabled:true},{capacity:320},{tournamentPhase:'live'}])assert.doesNotMatch(h.roster(h.summary({...item,...patch})),/正在確認報名名單/);
 assert.match(h.roster(h.summary({...item,registrationVisibility:undefined,createdByRole:undefined,__r2Summary:true,__r2DetailLoaded:true,lobbyPtnRosterEligible:true})),/192 人 · 正取 192／備取 0/);
 assert.doesNotMatch(h.roster(h.summary({...item,__r2Summary:true,__r2DetailLoaded:true,lobbyPtnRosterEligible:false})),/正在確認報名名單/);
 h.apply([item],{source:fresh([item])});
 let watch;h.window.cloudSync.watchLobbyRegistrationRoster=()=>{throw Error('V1 collection must not be touched');};
 h.window.cloudSync.watchPtnLobbyRoster=(code,next,fail)=>{assert.equal(code,item.code);watch={next,fail,closed:false};return()=>{watch.closed=true;};};
 h.rosterWatches();assert.equal(watch,undefined);
 const card={open:true,getAttribute:()=>item.code};h.document.querySelectorAll=()=>[{closest:()=>card}];h.rosterWatches();
 const data={version:1,ready:true,publishedAt:123,confirmed:Array.from({length:192},(_,i)=>({key:'c'+i,name:'Ptn synthetic '+i})),waitlist:[]};
 watch.next(data);assert.equal((h.roster(h.summary(item)).match(/class="lobby-roster-player"/g)||[]).length,192);assert.match(h.roster(h.summary(item)),/備取玩家名單（未開放）/);
 watch.next({...data,confirmed:data.confirmed.slice(0,16)});assert.match(h.roster(h.summary(item)),/正在確認報名名單/);
 card.open=false;h.rosterWatches();assert(watch.closed);
 h.window.BXH_PTN_LOBBY_ROSTER_PILOT=false;assert.doesNotMatch(h.roster(h.summary(item)),/正在確認報名名單/);
 assert.match(read('index.html'),/window\.BXH_PTN_LOBBY_ROSTER_PILOT=true/);
});

test('standard PTN R1 verifies source eligibility only on expansion, preserves old rooms and reuses PTN listener',async()=>{
 const h=harness();h.window.BXH_PTN_LOBBY_ROSTER_STANDARD_ENABLED=true;
 const base=row({code:'PTN-NEW123',eventAuthority:'ticket',createdByRole:'partner_organizer',ticketRoomVersion:1,registrationQueueVersion:2,battleMode:'individual',capacity:64,confirmedCount:2,waitlistEnabled:false,waitlistCapacity:0,waitlistCount:0,publishedAt:123});
 const old={...base,code:'PTN-OLD123',publishedAt:456};
 const item=[base,old];h.apply(item,{source:fresh(item)});
 let requests=[],watches=[];
 h.window.cloudSync.readArenaHomeR2=async req=>{requests.push(req.code);const data=item.find(x=>x.code===req.code);return {kind:'detail',card:{id:req.code,publishedAt:data.publishedAt,capacity:data.capacity,lobbyPtnRosterEligible:req.code===base.code}};};
 h.window.cloudSync.watchLobbyRegistrationRoster=()=>{throw Error('V1 collection must not be touched');};
 h.window.cloudSync.watchPtnLobbyRoster=(code,next,fail)=>{const w={code,next,fail,closed:false};watches.push(w);return()=>{w.closed=true;};};
 h.rosterWatches();await microtasks();assert.deepEqual(requests,[]);assert.deepEqual(watches,[]);
 const cards=item.map(x=>({open:true,getAttribute:()=>x.code}));h.document.querySelectorAll=()=>cards.filter(x=>x.open).map(card=>({closest:()=>card}));
 assert.match(h.roster(h.summary(base)),/data-lobby-registration-roster/);
 assert.doesNotMatch(h.roster(h.summary(base)),/正在確認報名名單/);
 h.rosterWatches();await microtasks();h.rosterWatches();assert.deepEqual(requests,[base.code,old.code]);
 assert.equal(watches.length,1);assert.equal(watches[0].code,base.code);
 assert.match(h.roster(h.summary(base)),/2 人 · 正取 2／備取 0/);assert.doesNotMatch(h.roster(h.summary(old)),/正在確認報名名單/);
 watches[0].next({version:1,ready:true,publishedAt:123,confirmed:[{key:'a',name:'Synthetic A'},{key:'b',name:'Synthetic B'}],waitlist:[]});
 assert.match(h.roster(h.summary(base)),/Synthetic A/);assert.match(h.roster(h.summary(base)),/備取玩家名單（未開放）/);
 watches[0].next({version:1,ready:true,publishedAt:123,confirmed:[{key:'a',name:'Synthetic A'}],waitlist:[]});
 assert.match(h.roster(h.summary(base)),/正在確認報名名單/);
 cards[0].open=false;h.rosterWatches();assert.equal(watches[0].closed,true);
 h.window.BXH_PTN_LOBBY_ROSTER_STANDARD_ENABLED=false;assert.doesNotMatch(h.roster(h.summary(base)),/正在確認報名名單/);
 assert.match(read('index.html'),/window\.BXH_PTN_LOBBY_ROSTER_STANDARD_ENABLED=true/);
});
test('R2 standard uses server bit, with no extra R1 proof request',()=>{
 const h=harness();h.window.BXH_PTN_LOBBY_ROSTER_STANDARD_ENABLED=true;
 const raw=row({code:'PTN-NEW123',eventAuthority:'ticket',ticketRoomVersion:1,registrationQueueVersion:2,battleMode:'individual',capacity:160,confirmedCount:0,waitlistEnabled:false,waitlistCapacity:0,waitlistCount:0,publishedAt:123,__r2Summary:true,__r2DetailLoaded:true,lobbyPtnRosterEligible:true});
 assert.match(h.roster(h.summary(raw)),/0 人 · 正取 0／備取 0/);
 assert.doesNotMatch(h.roster(h.summary({...raw,lobbyPtnRosterEligible:false})),/正在確認報名名單/);
 assert.match(h.roster(h.summary({...raw,__r2DetailLoaded:false})),/展開後讀取名單/);
});

test('standard PTN transient proof denial clears old names and retries only while expanded',()=>{
 const h=harness();h.window.BXH_PTN_LOBBY_ROSTER_STANDARD_ENABLED=true;
 const raw=row({code:'PTN-NEW123',eventAuthority:'ticket',ticketRoomVersion:1,registrationQueueVersion:2,battleMode:'individual',capacity:32,confirmedCount:1,waitlistEnabled:false,waitlistCapacity:0,waitlistCount:0,publishedAt:123,__r2Summary:true,__r2DetailLoaded:true,lobbyPtnRosterEligible:true});
 h.apply([raw],{source:fresh([raw])});
 const card={open:true,getAttribute:()=>raw.code};h.document.querySelectorAll=()=>card.open?[{closest:()=>card}]:[];
 const watches=[];h.window.cloudSync.watchPtnLobbyRoster=(code,next,fail)=>{const w={code,next,fail,closed:false};watches.push(w);return()=>{w.closed=true;};};
 h.rosterWatches();assert.equal(watches.length,1);
 const roster=name=>({version:1,ready:true,publishedAt:123,confirmed:[{key:'opaque',name}],waitlist:[]});
 watches[0].next(roster('Synthetic old'));assert.match(h.roster(h.summary(raw)),/Synthetic old/);
 const prior=new Set(h.timers.keys());watches[0].fail();
 assert.doesNotMatch(h.roster(h.summary(raw)),/Synthetic old/);assert.match(h.roster(h.summary(raw)),/正在確認報名名單/);
 watches[0].next(roster('Synthetic old'));assert.doesNotMatch(h.roster(h.summary(raw)),/Synthetic old/);
 const retry=[...h.timers.keys()].find(k=>!prior.has(k));assert(retry);
 const run=h.timers.get(retry);h.timers.delete(retry);run();assert.equal(watches.length,2);assert.equal(watches[0].closed,true);
 watches[0].next(roster('Synthetic old'));assert.doesNotMatch(h.roster(h.summary(raw)),/Synthetic old/);
 watches[1].next(roster('Synthetic new'));assert.match(h.roster(h.summary(raw)),/Synthetic new/);
 const beforeClose=new Set(h.timers.keys());watches[1].fail();
 const pending=[...h.timers.keys()].find(k=>!beforeClose.has(k));assert(pending);card.open=false;h.rosterWatches();assert.equal(watches[1].closed,true);assert(!h.timers.has(pending));
});

test('standard PTN proof refresh has a finite retry budget and never retries the pilot',()=>{
 for(const standard of [true,false]){
  const h=harness();h.window.BXH_PTN_LOBBY_ROSTER_STANDARD_ENABLED=standard;h.window.BXH_PTN_LOBBY_ROSTER_PILOT=!standard;
  const raw=row({code:standard?'PTN-NEW123':'PTN-302FA7',eventAuthority:'ticket',ticketRoomVersion:1,registrationQueueVersion:2,battleMode:'individual',capacity:32,confirmedCount:1,waitlistEnabled:false,waitlistCapacity:0,waitlistCount:0,publishedAt:123,__r2Summary:true,__r2DetailLoaded:true,lobbyPtnRosterEligible:true});
  h.apply([raw],{source:fresh([raw])});
  const card={open:true,getAttribute:()=>raw.code};h.document.querySelectorAll=()=>[{closest:()=>card}];
  const watches=[];h.window.cloudSync.watchPtnLobbyRoster=(code,next,fail)=>{watches.push({next,fail});return()=>{};};
  h.rosterWatches();
  for(let attempt=0;attempt<(standard?4:1);attempt++){
   const before=new Set(h.timers.keys());watches.at(-1).fail();
   const pending=[...h.timers.keys()].find(k=>!before.has(k));
   if(standard&&attempt<3){assert(pending);const run=h.timers.get(pending);h.timers.delete(pending);run();}
   else assert.equal(pending,undefined);
  }
  assert.equal(watches.length,standard?4:1);
  assert.match(h.roster(h.summary(raw)),/名單暫時無法確認/);
 }
});

test('V12 compact card has one registration entry and direct, independently keyed roster numbers',()=>{
  const h=harness();
  const rows=[row({name:'Fixture event',fee:200,capacity:64,confirmedCount:2,waitlistCapacity:8,waitlistCount:1})];
  h.apply(rows,{source:fresh(rows)});
  const card=h.run('lobbyCard(lobbySummary(publicTournamentsCache[0]),"registration",true)');
  const summary=card.slice(0,card.indexOf('</summary>'));
  assert.match(summary,/Fixture event/);
  assert.match(summary,/活動日期<\/span><strong>06\/01/);
  assert.doesNotMatch(summary,/報名費用/);
  assert.match(card.slice(card.indexOf("</summary>")),/報名費｜200 元/);
  assert.match(summary,/報名日期/);
  assert.match(summary,/報名時間/);
  assert.match(summary,/賽事動態/);
  assert.match(summary,/data-value="confirmed"[^>]*><span>正取名額<\/span><strong>2\/64/);
  assert.match(summary,/data-value="waitlist"[^>]*><span>備取名額<\/span><strong>1\/8/);
  assert.equal((card.match(/data-action="view-public-tournament"/g)||[]).length,1);
  assert.ok(card.indexOf('lobby-card-actions')<card.indexOf('lobby-card-detail'));
  assert.ok(card.indexOf('lobby-direct-roster')>card.indexOf('lobby-card-detail'));
  assert.equal(h.run('lobbyCompactDate("1796424480000")'),'12/05');
  assert.equal(h.queries.length,0);
});

test('direct roster selection opens just the requested existing public group',()=>{
  const h=harness();
  const confirmed={open:false,getAttribute:()=> 'roster-confirmed'},waitlist={open:false,getAttribute:()=> 'roster-waitlist'};
  const roster={open:false,querySelectorAll:()=>[confirmed,waitlist]};
  const fixture={open:true,dataset:{lobbyRosterView:'waitlist'},querySelector:()=>roster};
  h.context.fixture=fixture;
  h.run('syncLobbyRosterView(fixture)');
  assert.equal(roster.open,true);assert.equal(confirmed.open,false);assert.equal(waitlist.open,true);
  fixture.dataset.lobbyRosterView='confirmed';h.run('syncLobbyRosterView(fixture)');
  assert.equal(confirmed.open,true);assert.equal(waitlist.open,false);
});

test('boundary detail refresh retains prior view, commits only fresh matching context, and fails closed',async()=>{
  const h=harness();
  let resolve,reject;
  const deferred=()=>new Promise((a,b)=>{resolve=a;reject=b;});
  h.context.currentAuthUid=()=>h.context.firebaseUser?.uid||'';
  h.context.tournamentDetailLoadEpoch=0;
  h.context.tournamentDetailCode='BXH-FIXTURE-A';
  h.context.tournamentDetailData={code:'BXH-FIXTURE-A',name:'before'};
  h.context.tournamentDetailMyRegs=[];
  h.context.tournamentDetailMyReg=null;
  h.context.tournamentDetailBoundaryState=null;
  h.context.tournamentDetailLoading=false;
  h.context.tournamentDetailError=null;
  h.window.cloudSync.getPublicTournamentFull=()=>deferred();
  h.window.cloudSync.getMyRegistrationForTournament=async()=>null;
  h.run(between(core,'async function loadTournamentDetail(', '\nfunction resetTournamentDetailState'));
  const initialRenders=h.renders();
  let pending=h.run('loadTournamentDetail(tournamentDetailCode,{preserveView:true})');
  await microtasks();
  assert.equal(h.context.tournamentDetailLoading,false);
  assert.equal(h.context.tournamentDetailBoundaryState.pending,true);
  assert.equal(h.context.tournamentDetailData.name,'before');
  assert.equal(h.renders(),initialRenders);
  resolve({code:'BXH-FIXTURE-A',name:'after'});await pending;
  assert.equal(h.context.tournamentDetailData.name,'after');
  assert.equal(h.context.tournamentDetailBoundaryState,null);
  pending=h.run('loadTournamentDetail(tournamentDetailCode,{preserveView:true})');
  await microtasks();reject(new Error('fixture offline'));await pending;
  assert.equal(h.context.tournamentDetailData.name,'after');
  assert.equal(h.context.tournamentDetailBoundaryState.failed,true);
  pending=h.run('loadTournamentDetail(tournamentDetailCode,{preserveView:true})');
  await microtasks();h.context.tournamentDetailCode='BXH-FIXTURE-B';resolve({name:'late'});await pending;
  assert.equal(h.context.tournamentDetailData.name,'after');
});

test('V12.1 personal state and cancellation remain independent of signup closure',()=>{
 const h=harness(), item=row({registrationCloseAt:1799999999999});
 h.context.myRegistrationsCache=[{tournamentCode:item.code,status:'confirmed',registrationFlowVersion:3,attemptId:'attempt-fixture'}];
 h.apply([item],{source:fresh([item])});
 const actions=()=>h.actions(h.summary(item),true);
 assert.match(actions(),/已報名（正取）/);
 assert.match(actions(),/查看報名/);
 assert.match(actions(),/data-attempt-id="attempt-fixture"/);
 assert.doesNotMatch(actions(),/報名截止/);
 h.context.myRegistrationsCache=[{tournamentCode:item.code,status:'waitlist'}];
 item.cancellationDeadline=1799999999999;
 assert.match(actions(),/已報名（備取）/);
 assert.match(actions(),/報名截止/);
 assert.doesNotMatch(actions(),/cancel-my-registration/);
 assert.doesNotMatch(h.actions(h.summary(item),false),/已報名|cancel-my-registration/);
});
test('V12.1 compact timing and pre-entry use the existing local clock',()=>{
 const h=harness(), item=row({registrationOpenAt:1800003300000,registrationStatus:'scheduled'});
 h.apply([item],{source:fresh([item])});
 assert.match(h.actions(h.summary(item),true),/>前往報名</);
 assert.doesNotMatch(h.actions(h.summary(item),false),/>前往報名</);
 const card=()=>h.run('lobbyCard(lobbySummary(publicTournamentsCache[0]),"waiting",true)');
 assert.match(card(),/55:00/);
 assert.match(card(),/data-lobby-compact-countdown="1"/);
 h.advance(3000000);
 assert.match(card(),/05:00/);
 assert.match(card(),/data-urgency="soon"/);
 h.advance(240000);
 assert.match(card(),/01:00/);
 assert.match(card(),/data-urgency="urgent"/);
 assert.equal(h.queries.length,0);
});

test('player journey keeps the original roster actions and reflects the live capacity', () => {
  const h = harness(), item = row({ location: 'A & B', fee: 100 });
  h.apply([item], { source: fresh([item]) }); h.frame();
  const html = h.run('renderTournamentLobby({loggedIn:true})');
  assert.match(html, /A &amp; B/);
  assert.match(html, /NT\$100／人/);
  assert.match(html, /剩 30 名/);
  assert.match(html, /max="32" value="2"/);
  for(const group of ["confirmed","waitlist"])assert.ok(html.includes('data-value="'+group+'"'));
  assert.doesNotMatch(html, /data-action="submit-tournament-registration"/);
});
test('unconfirmed capacity never shows a remaining count or progress bar', () => {
  const h=harness(),item=row({confirmedCount:undefined});
  h.apply([item],{source:fresh([item])});h.frame();
  assert.doesNotMatch(h.run('renderTournamentLobby({loggedIn:true})'), /class="arena-quota"/);
});
