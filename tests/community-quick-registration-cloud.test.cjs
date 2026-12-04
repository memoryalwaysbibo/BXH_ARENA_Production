'use strict';

// Isolated cloud-runtime method tests. Every Firestore operation is an in-memory stub.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const root = path.join(__dirname, '..');
const cloud = fs.readFileSync(path.join(root, 'modules/cloud/cloud-runtime.js'), 'utf8');
const domain = fs.readFileSync(path.join(root, 'modules/main-app/domain-utils.js'), 'utf8');
const registration = fs.readFileSync(path.join(root, 'modules/main-app/registration-utils.js'), 'utf8');
const { reconcileQuickRoster } = require('../qr-checkin/backend/overlays/community-registration-roster.js');
const clone = value => JSON.parse(JSON.stringify(value));
const firestoreData = value => {
  if (value instanceof Date) return { $timestamp: value.toISOString() };
  if (Array.isArray(value)) return value.map(firestoreData);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, firestoreData(child)]));
  return value;
};
const NOW = Date.parse('2026-10-06T12:00:00+08:00');
class FixedDate extends Date {
  constructor(...args) { super(...(args.length ? args : [NOW])); }
  static now() { return NOW; }
}
function cloudFunction(name) {
  const start = cloud.indexOf('  function ' + name + '(');
  const end = cloud.indexOf('\n  }', start);
  assert(start >= 0 && end > start, 'Cloud helper ' + name + ' exists');
  return cloud.slice(start, end + 4);
}
function method(name) {
  const start = cloud.indexOf('    async ' + name + '(');
  const end = cloud.indexOf('\n    },', start);
  assert(start >= 0 && end > start, 'Cloud method ' + name + ' exists');
  return cloud.slice(start, end + 6);
}
function state(overrides = {}) {
  return { id: 'LOCAL', ownerUid: 'local-host', createdBy: 'local-host', players: [], matches: [],
    waitlistPlayers: [], archiveStatus: 'ongoing', communityQuickRegistration: true,
    meta: { name: 'Local room', date: '2026-10-05', startTime: '11:00', location: 'Local venue',
      eventAuthority: 'community', communityQuickRegistration: true, registrationEnabled: true,
      registrationStatus: 'open', registrationCapacity: null, registrationOpenAt: null,
      registrationCloseAt: null, cancellationDeadline: null, waitlistCapacity: 0, ...overrides },
  };
}
function harness() {
  const docs = new Map(), writes = [], logs = [], summaryCalls = [];
  const stats = { transactions: 0 };
  const snap = key => ({ id: key.split('/').at(-1), exists: () => docs.has(key), data: () => clone(docs.get(key)) });
  const apply = pending => {
    for (const [key, patch, merge] of pending) {
      const next = merge ? { ...(docs.get(key) || {}), ...clone(patch) } : clone(patch);
      docs.set(key, next); writes.push({ key, patch: clone(patch), firestoreData: firestoreData(patch), merge });
    }
  };
  const fx = {
    doc: (_db, ...parts) => parts.join('/'), collection: (_db, ...parts) => parts.join('/'),
    query: collection => collection, where: () => ({}), serverTimestamp: () => NOW,
    getDoc: async key => snap(key),
    getDocs: async collection => {
      const rows = [...docs.keys()].filter(key => key.startsWith(collection + '/') && key.split('/').length === collection.split('/').length + 1).map(snap);
      return { docs: rows, size: rows.length, forEach: fn => rows.forEach(fn) };
    },
    writeBatch: () => {
      const pending = [];
      return { set: (key, patch, options) => pending.push([key, patch, !!options?.merge]), commit: async () => apply(pending) };
    },
    runTransaction: async (_db, fn) => {
      stats.transactions++;
      const pending = [];
      const result = await fn({ get: async key => snap(key),
        set: (key, patch, options) => pending.push([key, patch, !!options?.merge]),
        update: (key, patch) => pending.push([key, patch, true]) });
      apply(pending); return result;
    },
  };
  const ctx = vm.createContext({ window: {}, console: { warn: (...args) => logs.push(args), log: () => {} },
    Date: FixedDate, fx, dbHandle: {}, cloudEnabled: true, authReady: true, crypto: { randomUUID: () => 'local-summary-operation' },
    authHandle: { currentUser: { uid: 'local-host' } },
    userProfile: { role: 'player', active: true, displayName: 'Local Host' },
    currentUserUidForWrites: () => 'local-host', currentUserDisplayNameForWrites: () => 'Local Host',
    generateRoomCode: () => 'LOCAL', isPartnerOrganizerMode: () => false, isEventStaffMode: () => false,
    buildPublicEventInfo: () => ({}), communityRoomExpiryMs: () => NOW + 3600000,
  });
  vm.runInContext(domain + '\n' + registration, ctx);
  vm.runInContext(fs.readFileSync(path.join(root,'modules/main-app/participant-names.js'),'utf8'),ctx);
  ctx.window.BXHQrCheckinFence = require('../modules/main-app/qr-checkin-fence.js');
  Object.assign(ctx, ctx.window.BXHDomainUtils, ctx.window.BXHRegistrationUtils);
  for (const name of ['advanceOnsiteWriteFence', 'courtLifecycleWritePatch', 'buildPublicMirrorFields', 'computeTournamentPhase', 'reconstructPublicStateFromDoc', 'publicTournamentLifecycleReconcileCandidates']) vm.runInContext(cloudFunction(name), ctx);
  const names = ['createCommunityRoom', 'createRoom', 'pushUpdate', 'syncCommunityRegistrationSummary', 'joinRoom', 'joinRoomPublic', 'getPublicTournamentFull', 'getPublicTournamentSummary', 'queryPublicTournaments', 'queryAdminTournaments', 'promoteLocalWaitlistRoster', 'mutateRegistrationRoster'];
  vm.runInContext('api={' + names.map(method).join(',\n') + '}', ctx);
  ctx.window.engagementService = { familyRegistration: async payload => {
    summaryCalls.push(clone(payload));
    const saved = docs.get('tournaments/' + payload.code);
    return { ok: true, communityParticipantCount: ctx.communityLocalParticipantCount(saved?.data ? JSON.parse(saved.data) : {}) };
  } };
  return { ctx, api: ctx.api, docs, writes, logs, summaryCalls, stats };
}

function activateQrCheckinFixture(h, revision = 3) {
  const data=state({checkinRequired:true});
  data.qrCheckinManaged=true;data.qrCheckinRevision=revision;
  data.players=[{id:'p1',name:'Player',checkedIn:true,checkinAt:NOW,checkinMethod:'qr'}];
  const common={qrCheckinManaged:true,qrCheckinRevision:revision,eventAuthority:'community',communityQuickRegistration:true,tournamentPhase:'waiting'};
  h.docs.set('tournaments/LOCAL',{...common,data:JSON.stringify(data)});
  h.docs.set('publicTournaments/LOCAL',{...common,bracketView:JSON.stringify(h.ctx.buildPublicMirrorFields(data))});
  return clone(data);
}

for(const mode of ['realName','gameId','any']){
  test('community '+mode+' policy survives cloud create, unrelated settings save and reload',async()=>{
    const h=harness(),data=state({participantNameMode:mode});
    await h.api.createCommunityRoom(data);
    for(const key of ['tournaments/LOCAL','publicTournaments/LOCAL'])assert.equal(h.docs.get(key).participantNameMode,mode);
    data.meta.name='Updated name';
    assert.equal(await h.api.pushUpdate('LOCAL',data,{registrationSettings:true}),true);
    for(const key of ['tournaments/LOCAL','publicTournaments/LOCAL'])assert.equal(h.docs.get(key).participantNameMode,mode);
    assert.equal((await h.api.joinRoom('LOCAL')).data.meta.participantNameMode,mode);
  });
}
test('QR-managed ordinary push preserves canonical attendance in both mirrors',async()=>{
  const h=harness(),data=activateQrCheckinFixture(h);data.players[0].checkedIn=false;
  assert.equal(await h.api.pushUpdate('LOCAL',data),true);
  assert.equal(JSON.parse(h.docs.get('tournaments/LOCAL').data).players[0].checkedIn,true);
  assert.equal(JSON.parse(h.docs.get('publicTournaments/LOCAL').bracketView).players[0].checkedIn,true);
  assert.equal(h.docs.get('tournaments/LOCAL').qrCheckinRevision,4);
  assert.equal(h.docs.get('publicTournaments/LOCAL').qrCheckinRevision,4);
});
test('QR-managed push from a stale tab writes neither mirror',async()=>{
  const h=harness(),data=activateQrCheckinFixture(h);data.qrCheckinRevision=2;
  const before=JSON.stringify([...h.docs]);assert.equal(await h.api.pushUpdate('LOCAL',data),false);
  assert.equal(JSON.stringify([...h.docs]),before);assert.equal(h.writes.length,0);
});
test('QR-managed room rejects a pre-feature client state with no revision',async()=>{
  const h=harness(),data=activateQrCheckinFixture(h);delete data.qrCheckinManaged;delete data.qrCheckinRevision;
  assert.equal(await h.api.pushUpdate('LOCAL',data),false);assert.equal(h.writes.length,0);
});
test('QR-managed full-state push cannot report a newly added player as checked in',async()=>{
  const h=harness(),data=activateQrCheckinFixture(h);data.players.push({id:'p2',name:'New player',checkedIn:true});
  assert.equal(await h.api.pushUpdate('LOCAL',data),true);
  assert.equal(JSON.parse(h.docs.get('tournaments/LOCAL').data).players.find(p=>p.id==='p2').checkedIn,false);
});

for (const capacity of [null, 1, 257, Number.MAX_SAFE_INTEGER]) {
  test('community creation serializes opt-in and exact capacity in both mirrors: ' + capacity, async () => {
    const h = harness();
    const data = state({ registrationCapacity: capacity });
    assert.equal(await h.api.createCommunityRoom(data), 'LOCAL');
    assert.equal(h.writes.length, 2);
    for (const key of ['tournaments/LOCAL', 'publicTournaments/LOCAL']) {
      const doc = h.docs.get(key);
      assert.equal(doc.communityQuickRegistration, true);
      assert.equal(doc.eventAuthority, 'community');
      assert.equal(doc.capacity, capacity);
      assert.equal(doc.registrationEnabled, true);
      assert.equal(doc.registrationStatus, 'open');
      assert.equal(doc.registrationOpenAt, null);
      assert.equal(doc.registrationCloseAt, null);
      assert.equal(doc.cancellationDeadline, null);
    }
    const stored = JSON.parse(h.docs.get('tournaments/LOCAL').data);
    assert.equal(stored.meta.registrationCapacity, capacity);
    assert.equal(stored.meta.communityQuickRegistration, true);
    assert.equal(JSON.parse(h.docs.get('publicTournaments/LOCAL').bracketView).meta.communityQuickRegistration, true);
  });
}

test('community cloud creation preserves explicit disabled registration and optional dates', async () => {
  const h = harness();
  await h.api.createCommunityRoom(state({ registrationEnabled: false, registrationOpenAt: NOW + 1000, registrationCloseAt: NOW + 2000, cancellationDeadline: NOW + 3000 }));
  for (const doc of h.docs.values()) {
    assert.equal(doc.registrationStatus, 'closed');
    assert.equal(doc.registrationOpenAt, NOW + 1000);
    assert.equal(doc.registrationCloseAt, NOW + 2000);
    assert.equal(doc.cancellationDeadline, NOW + 3000);
  }
});

for (const capacity of [0, -1, 1.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1]) {
  test('invalid creation capacity never commits cloud documents: ' + capacity, async () => {
    const h = harness();
    await assert.rejects(h.api.createCommunityRoom(state({ registrationCapacity: capacity })), /invalid-registration-capacity/);
    assert.equal(h.writes.length, 0);
    assert.equal(h.docs.size, 0);
  });
}

test('create, settings push and every public/private read path preserve unlimited null on reload', async () => {
  const h = harness();
  const data = state();
  await h.api.createCommunityRoom(data);
  data.meta.name = 'Updated local room';
  assert.equal(await h.api.pushUpdate('LOCAL', data), true);
  for (const key of ['tournaments/LOCAL', 'publicTournaments/LOCAL']) {
    assert.equal(h.docs.get(key).capacity, null);
    assert.equal(h.docs.get(key).communityQuickRegistration, true);
  }
  assert.equal(JSON.parse(h.docs.get('tournaments/LOCAL').data).meta.registrationCapacity, null);
  assert.equal((await h.api.joinRoom('LOCAL')).data.meta.registrationCapacity, null);
  assert.equal((await h.api.joinRoomPublic('LOCAL')).data.meta.registrationCapacity, null);
  const full = await h.api.getPublicTournamentFull('LOCAL');
  assert.equal(full.capacity, null);
  assert.equal(full.communityQuickRegistration, true);
  assert.equal(h.ctx.isUnlimitedCommunityRegistration(full), true);
  const summary = await h.api.getPublicTournamentSummary('LOCAL');
  assert.equal(summary.parsedData.meta.registrationCapacity, null);
  assert.equal(h.ctx.isUnlimitedCommunityRegistration(summary), true);
  const lobby = await h.api.queryPublicTournaments();
  assert.equal(lobby.ok, true);
  assert.equal(lobby.items.length, 1);
  assert.equal(lobby.items[0].capacity, null);
  assert.equal(lobby.items[0].parsedData.meta.registrationCapacity, null);
  const admin = await h.api.queryAdminTournaments();
  assert.equal(admin[0].capacity, null);
  assert.equal(admin[0].communityQuickRegistration, true);
});

test('ordinary settings push keeps existing registration counters and excludes community staff fields', async () => {
  const h = harness(), data = state();
  await h.api.createCommunityRoom(data);
  for (const doc of h.docs.values()) { doc.confirmedCount = 19; doc.waitlistCount = 3; }
  assert.equal(await h.api.pushUpdate('LOCAL', data), true);
  for (const key of ['tournaments/LOCAL', 'publicTournaments/LOCAL']) {
    const doc = h.docs.get(key);
    assert.equal(doc.confirmedCount, 19);
    assert.equal(doc.waitlistCount, 3);
    assert.equal(doc.capacity, null);
    for (const field of ['assignedStaffUids', 'refereeStationAssignments', 'refereeStationUids']) assert.equal(Object.hasOwn(doc, field), false, field);
  }
});

test('finite to unlimited and unlimited to finite persist in both mirrored documents', async () => {
  const h = harness(), data = state({ registrationCapacity: 8 });
  await h.api.createCommunityRoom(data);
  for (const capacity of [null, 17]) {
    data.meta.registrationCapacity = capacity;
    assert.equal(await h.api.pushUpdate('LOCAL', data), true);
    for (const doc of h.docs.values()) assert.equal(doc.capacity, capacity);
    assert.equal((await h.api.joinRoom('LOCAL')).data.meta.registrationCapacity, capacity);
  }
});

test('push rejects malformed quick capacities without writing either mirror', async () => {
  const h = harness(), data = state();
  await h.api.createCommunityRoom(data);
  const before = clone([...h.docs]);
  const count = h.writes.length;
  for (const capacity of [undefined, 0, -1, 1.5, Infinity, '16']) {
    data.meta.registrationCapacity = capacity;
    assert.equal(await h.api.pushUpdate('LOCAL', data), false, String(capacity));
    assert.equal(h.writes.length, count);
    assert.deepEqual(clone([...h.docs]), before);
  }
});

for (const meta of [
  { eventAuthority: 'official', communityQuickRegistration: true, registrationCapacity: 16 },
  { eventAuthority: 'community', communityQuickRegistration: undefined, registrationCapacity: 0 },
]) {
  test('generic push does not opt in official or legacy rooms: ' + meta.eventAuthority, async () => {
    const h = harness(), data = state(meta);
    delete data.communityQuickRegistration;
    assert.equal(await h.api.pushUpdate('LOCAL', data), true);
    for (const doc of h.docs.values()) assert.equal(Object.hasOwn(doc, 'communityQuickRegistration'), false);
    const full = await h.api.getPublicTournamentFull('LOCAL');
    assert.equal(h.ctx.isCommunityQuickRegistration(full), false);
    assert.equal(h.ctx.isUnlimitedCommunityRegistration(full), false);
  });
}

function rosterHarness({ local = false, status = 'waitlist', capacity = null } = {}) {
  const h = harness();
  const data = state({ registrationCapacity: capacity });
  const candidate = local ? { id: 'local-wait', name: 'Local Wait', source: 'manual' }
    : { id: 'online-player', name: 'Online Player', source: 'online', registrationId: 'REG', registrationUid: 'guardian' };
  data.players = status === 'confirmed' ? [candidate] : [];
  data.waitlistPlayers = status === 'waitlist' ? [candidate] : [];
  const doc = { eventAuthority: 'community', communityQuickRegistration: true, capacity,
    registrationStatus: 'open', tournamentPhase: 'waiting', confirmedCount: status === 'confirmed' ? 1 : 0,
    waitlistCount: status === 'waitlist' ? 1 : 0 };
  h.docs.set('tournaments/LOCAL', { ...doc, data: JSON.stringify(data) });
  h.docs.set('publicTournaments/LOCAL', { ...doc, bracketView: JSON.stringify(h.ctx.buildPublicMirrorFields(data)) });
  if (!local) h.docs.set('tournaments/LOCAL/registrations/REG', { uid: 'guardian', displayName: 'Online Player', status });
  h.trustedCalls = [];
  h.ctx.callEngagementFunction = async (name, payload, timeout) => {
    h.trustedCalls.push({ name, payload: clone(payload), timeout });
    const tour = h.docs.get('tournaments/LOCAL'), pub = h.docs.get('publicTournaments/LOCAL');
    const runtime = JSON.parse(tour.data), reg = h.docs.get('tournaments/LOCAL/registrations/REG');
    const promoted = runtime.waitlistPlayers.find(row => row.registrationId === payload.registrationId);
    assert(promoted, 'Trusted-service fixture has a waiting registration');
    runtime.players.push(promoted);
    runtime.waitlistPlayers = runtime.waitlistPlayers.filter(row => row !== promoted);
    runtime.registrationRosterRevision = Number(runtime.registrationRosterRevision || 0) + 1;
    const common = { capacity: null, confirmedCount: tour.confirmedCount + 1, waitlistCount: tour.waitlistCount - 1, registrationStatus: 'open' };
    Object.assign(tour, common, { data: JSON.stringify(runtime) });
    Object.assign(pub, common, { bracketView: JSON.stringify(h.ctx.buildPublicMirrorFields(runtime)) });
    reg.status = 'confirmed';
    return { ok: true, capacity: null, confirmedCount: common.confirmedCount, waitlistCount: common.waitlistCount, status: 'confirmed', participantRegistrationId: payload.registrationId };
  };
  return h;
}

for (const action of ['promote', 'demote']) {
  test('online waitlist ' + action + ' keeps unlimited null across authoritative state and mirrors', async () => {
    const h = rosterHarness({ status: action === 'promote' ? 'waitlist' : 'confirmed' });
    const result = await h.api.mutateRegistrationRoster('LOCAL', 'REG', action);
    assert.equal(result.verified, true);
    assert.equal(result.capacity, null);
    assert.equal(result.state.meta.registrationCapacity, null);
    assert.equal(h.docs.get('tournaments/LOCAL').capacity, null);
    assert.equal(h.docs.get('publicTournaments/LOCAL').capacity, null);
    assert.equal(JSON.parse(h.docs.get('tournaments/LOCAL').data).meta.registrationCapacity, null);
  });
}

test('local waitlist promotion keeps unlimited null and does not expand capacity', async () => {
  const h = rosterHarness({ local: true });
  const result = await h.api.promoteLocalWaitlistRoster('LOCAL', 'local-wait');
  assert.equal(result.verified, true);
  assert.equal(result.capacity, null);
  assert.equal(result.expanded, false);
  assert.equal(result.state.meta.registrationCapacity, null);
  assert.equal(h.docs.get('tournaments/LOCAL').capacity, null);
  assert.equal(h.docs.get('publicTournaments/LOCAL').capacity, null);
});

const invalidScheduleValues = [0, -1, 0.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1, '1791259200000'];
for (const apiName of ['createCommunityRoom', 'createRoom', 'pushUpdate']) {
  for (const field of ['registrationOpenAt', 'registrationCloseAt', 'cancellationDeadline']) {
    test(apiName + ' rejects nonpositive, fractional, nonfinite and nonnumeric schedules: ' + field, async () => {
      for (const value of invalidScheduleValues) {
        const h = harness();
        const data = state();
        if (apiName === 'pushUpdate') await h.api.createCommunityRoom(data);
        const before = clone([...h.docs]);
        const writes = h.writes.length;
        data.meta[field] = value;
        if (apiName === 'createCommunityRoom') {
          await assert.rejects(h.api.createCommunityRoom(data), /invalid-registration-schedule/, String(value));
        } else {
          const result = apiName === 'createRoom' ? await h.api.createRoom(data) : await h.api.pushUpdate('LOCAL', data);
          assert.equal(result, apiName === 'createRoom' ? null : false, String(value));
          assert(h.logs.some(args => args.some(error => error?.message === 'invalid-registration-schedule')), 'Exact validation error for ' + String(value));
        }
        assert.equal(h.writes.length, writes, String(value));
        assert.deepEqual(clone([...h.docs]), before, String(value));
      }
    });
  }

  test(apiName + ' rejects equal or reversed opening/closing timestamps atomically', async () => {
    for (const close of [NOW, NOW - 1]) {
      const h = harness();
      const data = state({ registrationOpenAt: NOW, registrationCloseAt: close });
      if (apiName === 'createCommunityRoom') await assert.rejects(h.api.createCommunityRoom(data), /invalid-registration-schedule/);
      else {
        const result = apiName === 'createRoom' ? await h.api.createRoom(data) : await h.api.pushUpdate('LOCAL', data);
        assert.equal(result, apiName === 'createRoom' ? null : false);
        assert(h.logs.some(args => args.some(error => error?.message === 'invalid-registration-schedule')));
      }
      assert.equal(h.writes.length, 0);
      assert.equal(h.docs.size, 0);
    }
  });

  test(apiName + ' accepts null or positive integer timestamps without requiring a future event', async () => {
    for (const schedule of [
      { registrationOpenAt: null, registrationCloseAt: null, cancellationDeadline: null },
      { registrationOpenAt: 1, registrationCloseAt: 2, cancellationDeadline: 3 },
      { registrationOpenAt: NOW + 1000, registrationCloseAt: NOW + 2000, cancellationDeadline: NOW + 3000 },
    ]) {
      const h = harness(), data = state(schedule);
      const result = apiName === 'pushUpdate' ? await h.api.pushUpdate('LOCAL', data) : await h.api[apiName](data);
      assert.equal(result, apiName === 'pushUpdate' ? true : 'LOCAL');
      assert.equal(h.writes.length, 2);
      for (const doc of h.docs.values()) {
        assert.equal(doc.registrationOpenAt, schedule.registrationOpenAt);
        assert.equal(doc.registrationCloseAt, schedule.registrationCloseAt);
        assert.equal(doc.cancellationDeadline, schedule.cancellationDeadline);
      }
    }
  });
}

test('cloud create counts the synthetic host, deduplicates local accounts, and marks capacity one full', async () => {
  const h = harness(), data = state({ registrationCapacity: 1 });
  data.players = [
    { id: 'host', name: 'Host', accountUid: 'local-host', isRoomOwner: true, source: 'host' },
    { id: 'host-duplicate', name: 'Host alias', playerUid: 'local-host', source: 'manual' },
  ];
  await h.api.createCommunityRoom(data);
  for (const doc of h.docs.values()) {
    assert.equal(doc.communityParticipantCount, 1);
    assert.equal(doc.registrationStatus, 'full');
  }
  assert.equal(JSON.parse(h.docs.get('tournaments/LOCAL').data).communityParticipantCount, 1);
  assert.equal((await h.api.joinRoom('LOCAL')).data.communityParticipantCount, 1);
  assert.equal((await h.api.joinRoomPublic('LOCAL')).data.communityParticipantCount, 1);
  assert.equal((await h.api.getPublicTournamentFull('LOCAL')).parsedData.communityParticipantCount, 1);
  assert.equal((await h.api.getPublicTournamentSummary('LOCAL')).parsedData.communityParticipantCount, 1);
  assert.equal((await h.api.queryAdminTournaments())[0].communityParticipantCount, 1);
});

test('public participant count exposes a scalar without leaking private participant aliases', async () => {
  const h = harness(), data = state();
  data.players = [
    { id: 'onsite-1', name: 'Onsite One', accountUid: 'PRIVATE_ACCOUNT_ONE', source: 'manual' },
    { id: 'child-1', name: 'Child One', familyPlayerId: 'PRIVATE_FAMILY_ID', guardianUid: 'PRIVATE_GUARDIAN', uid: 'PRIVATE_GUARDIAN', source: 'manual' },
  ];
  await h.api.createCommunityRoom(data);
  const pub = h.docs.get('publicTournaments/LOCAL');
  assert.equal(pub.communityParticipantCount, 2);
  assert.doesNotMatch(JSON.stringify(pub), /PRIVATE_ACCOUNT_ONE|PRIVATE_FAMILY_ID|PRIVATE_GUARDIAN|participantAliases/);
});

test('a redraw keeps the quick roster version when the participant list is unchanged', async () => {
  const h = harness(), data = state();
  data.players = [{ id: 'onsite-1', name: 'Onsite One', source: 'manual', checkedIn: false }];
  data.communityParticipantCount = 1;
  data.registrationRosterRevision = 26;
  data.drawnAt = NOW;
  data.bracketSize = 2;
  assert.equal(await h.api.pushUpdate('LOCAL', data), true);
  const saved = JSON.parse(h.docs.get('tournaments/LOCAL').data);
  const mirror = JSON.parse(h.docs.get('publicTournaments/LOCAL').bracketView);
  assert.equal(mirror.communityParticipantCount, 1);
  assert.equal(mirror.registrationRosterRevision, 26);
  const same = reconcileQuickRoster(saved, mirror, [], { allowPendingBracketChanges: true, roomCode: 'LOCAL' });
  assert.equal(same.changed, false);
  assert.equal(same.state.registrationRosterRevision, 26);
  const added = reconcileQuickRoster(saved, mirror, [{ registrationId: 'REG', uid: 'new-player', displayName: 'New Player', status: 'confirmed' }], { allowPendingBracketChanges: true, roomCode: 'LOCAL' });
  assert.equal(added.changed, true);
  assert.equal(added.state.registrationRosterRevision, 27);
  assert.equal(added.communityParticipantCount, 2);
});

test('official and ranked public brackets do not expose a quick-registration count', () => {
  const h = harness(), data = state({ eventAuthority: 'official', ladderMode: 'ranked' });
  data.communityParticipantCount = 7;
  assert.equal(Object.hasOwn(h.ctx.buildPublicMirrorFields(data), 'communityParticipantCount'), false);
});

test('settings push asks the server to refresh participants after committing while leaving scalar server-owned', async () => {
  const h = harness(), data = state();
  data.players = [{ id: 'host', name: 'Host', uid: 'local-host', source: 'host' }];
  await h.api.createCommunityRoom(data);
  const start = h.writes.length;
  h.ctx.window.engagementService.familyRegistration = async payload => {
    h.summaryCalls.push(clone(payload));
    assert.equal(h.writes.length, start + 2, 'Both settings mirrors have committed before summary sync');
    assert.equal(h.docs.get('tournaments/LOCAL').capacity, 8);
    return { ok: true, communityParticipantCount: 5 };
  };
  data.meta.registrationCapacity = 8;
  assert.equal(await h.api.pushUpdate('LOCAL', data, { syncCommunitySummary: true }), true);
  assert.equal(h.summaryCalls.length, 1);
  assert.equal(h.summaryCalls[0].action, 'syncSummary');
  assert.equal(h.summaryCalls[0].code, 'LOCAL');
  assert.equal(data.communityParticipantCount, 5);
  assert.equal(h.ctx.window.__BXH_COMMUNITY_SUMMARY_STATUS.LOCAL.ok, true);
  assert.equal(h.ctx.window.__BXH_COMMUNITY_SUMMARY_STATUS.LOCAL.communityParticipantCount, 5);
  for (const write of h.writes.slice(start)) assert.equal(Object.hasOwn(write.patch, 'communityParticipantCount'), false);
});

test('unchanged ordinary push avoids summary calls while roster change and first opt-in refresh it', async () => {
  const h = harness(), data = state();
  await h.api.createCommunityRoom(data);
  assert.equal(await h.api.pushUpdate('LOCAL', data), true);
  assert.equal(h.summaryCalls.length, 0);
  data.players.push({ id: 'onsite', name: 'Onsite', source: 'manual' });
  assert.equal(await h.api.pushUpdate('LOCAL', data), true);
  assert.equal(h.summaryCalls.length, 1);
  assert.equal(data.communityParticipantCount, 1);
  delete h.docs.get('tournaments/LOCAL').communityQuickRegistration;
  assert.equal(await h.api.pushUpdate('LOCAL', data), true);
  assert.equal(h.summaryCalls.length, 2);
});

test('summary projection failure preserves committed settings and offers a later successful retry', async () => {
  const h = harness(), data = state();
  await h.api.createCommunityRoom(data);
  data.meta.registrationCapacity = 8;
  h.ctx.window.engagementService.familyRegistration = async () => { throw new Error('local-summary-failed'); };
  assert.equal(await h.api.pushUpdate('LOCAL', data, { syncCommunitySummary: true }), true);
  assert.equal(h.docs.get('tournaments/LOCAL').capacity, 8);
  assert.equal(h.docs.get('publicTournaments/LOCAL').capacity, 8);
  assert.equal(h.ctx.window.__BXH_COMMUNITY_SUMMARY_STATUS.LOCAL.ok, false);
  const writes = h.writes.length;
  h.ctx.window.engagementService.familyRegistration = async () => ({ ok: true, communityParticipantCount: 3 });
  const retry = await h.api.syncCommunityRegistrationSummary('local');
  assert.equal(retry.ok, true);
  assert.equal(retry.communityParticipantCount, 3);
  assert.equal(h.ctx.window.__BXH_COMMUNITY_SUMMARY_STATUS.LOCAL.ok, true);
  assert.equal(h.writes.length, writes, 'Client retry only calls server summary, never rewrites settings');
});

test('invalid participant-summary responses are rejected without a false successful projection status', async () => {
  for (const value of [undefined, null, -1, 1.5, Infinity, NaN, '2']) {
    const h = harness();
    h.ctx.window.engagementService.familyRegistration = async () => ({ ok: true, communityParticipantCount: value });
    await assert.rejects(h.api.syncCommunityRegistrationSummary('LOCAL'), /invalid-summary-result/);
    assert.equal(h.ctx.window.__BXH_COMMUNITY_SUMMARY_STATUS.LOCAL.ok, false);
  }
});

test('summary refresh is scoped to quick COMMUNITY and post-start saves do not auto-refresh', async () => {
  for (const variant of [
    { eventAuthority: 'official', communityQuickRegistration: true },
    { eventAuthority: 'community', communityQuickRegistration: false },
  ]) {
    const h = harness(), data = state(variant);
    assert.equal(await h.api.pushUpdate('LOCAL', data, { syncCommunitySummary: true }), true);
    assert.equal(h.summaryCalls.length, 0);
  }
  const h = harness(), data = state();
  await h.api.createCommunityRoom(data);
  data.startedAt = NOW;
  data.players.push({ id: 'late-player', name: 'Late Player' });
  assert.equal(await h.api.pushUpdate('LOCAL', data), true);
  assert.equal(h.summaryCalls.length, 0);
  assert.equal(await h.api.pushUpdate('LOCAL', data, { syncCommunitySummary: true }), true);
  assert.equal(h.summaryCalls.length, 1);
});

test('individual community room creation rejects team data before any write', async () => {
  for (const marker of [undefined, false, true]) {
    const h = harness(), data = state({ battleMode: 'team', communityQuickRegistration: marker });
    await assert.rejects(h.api.createCommunityRoom(data), /community-quick-individual-only/);
    assert.equal(h.writes.length, 0);
    assert.equal(h.docs.size, 0);
  }
});

for (const apiName of ['createRoom', 'pushUpdate']) {
  test(apiName + ' preserves legacy team scheduled registration without individual quick opt-in', async () => {
    const h = harness(), data = state({ battleMode: 'team', teamSize: 3, communityQuickRegistration: undefined,
      registrationCapacity: 8, registrationOpenAt: NOW + 1000, registrationCloseAt: NOW + 2000,
      cancellationDeadline: NOW + 2000, registrationStatus: 'scheduled' });
    delete data.communityQuickRegistration;
    const result = apiName === 'createRoom' ? await h.api.createRoom(data) : await h.api.pushUpdate('LOCAL', data, { syncCommunitySummary: true });
    assert.equal(result, apiName === 'createRoom' ? 'LOCAL' : true);
    assert.equal(h.writes.length, 2);
    for (const doc of h.docs.values()) {
      assert.equal(doc.battleMode, 'team');
      assert.equal(doc.capacity, 8);
      assert.equal(doc.registrationStatus, 'scheduled');
      assert.equal(doc.registrationOpenAt, NOW + 1000);
      assert.equal(doc.registrationCloseAt, NOW + 2000);
      assert.equal(doc.cancellationDeadline, NOW + 2000);
      assert.equal(Object.hasOwn(doc, 'communityQuickRegistration'), false);
      assert.equal(Object.hasOwn(doc, 'communityParticipantCount'), false);
    }
    assert.equal(h.summaryCalls.length, 0);
  });

  test(apiName + ' rejects an invalid team quick marker before any document write', async () => {
    const h = harness(), data = state({ battleMode: 'team', communityQuickRegistration: true });
    const result = apiName === 'createRoom' ? await h.api.createRoom(data) : await h.api.pushUpdate('LOCAL', data);
    assert.equal(result, apiName === 'createRoom' ? null : false);
    assert(h.logs.some(args => args.some(error => error?.message === 'community-quick-individual-only')));
    assert.equal(h.writes.length, 0);
    assert.equal(h.docs.size, 0);
  });
}

test('unlimited online promotion uses only the trusted service and retains common read-back verification', async () => {
  const h = rosterHarness();
  const result = await h.api.mutateRegistrationRoster('local', 'REG', 'promote');
  assert.equal(result.verified, true);
  assert.equal(h.stats.transactions, 0);
  assert.equal(h.writes.length, 0);
  assert.equal(h.trustedCalls.length, 1);
  assert.equal(h.trustedCalls[0].name, 'registrationRosterService');
  assert.deepEqual(h.trustedCalls[0].payload, { action: 'promote', code: 'LOCAL', registrationId: 'REG', intent: 'admin', operationId: 'local-summary-operation' });
  assert.equal(h.trustedCalls[0].timeout, 60000);
  assert.equal(result.capacity, null);
});

test('unlimited promotion rejects expansion before either trusted or client mutation', async () => {
  const h = rosterHarness(), before = clone([...h.docs]);
  await assert.rejects(h.api.mutateRegistrationRoster('LOCAL', 'REG', 'promote', { expandBy: 8 }), /invalid-capacity-step/);
  assert.equal(h.trustedCalls.length, 0);
  assert.equal(h.stats.transactions, 0);
  assert.deepEqual(clone([...h.docs]), before);
});

test('trusted unlimited-promotion denial never falls back to a client transaction', async () => {
  const h = rosterHarness(), before = clone([...h.docs]);
  let calls = 0;
  h.ctx.callEngagementFunction = async () => { calls++; throw new Error('permission-denied'); };
  await assert.rejects(h.api.mutateRegistrationRoster('LOCAL', 'REG', 'promote'), /permission-denied/);
  assert.equal(calls, 1);
  assert.equal(h.stats.transactions, 0);
  assert.equal(h.writes.length, 0);
  assert.deepEqual(clone([...h.docs]), before);
});

test('finite and unmarked legacy promotions keep the existing client transaction route', async () => {
  const finite = rosterHarness({ capacity: 8 });
  const finiteResult = await finite.api.mutateRegistrationRoster('LOCAL', 'REG', 'promote');
  assert.equal(finiteResult.verified, true);
  assert.equal(finiteResult.capacity, 8);
  assert.equal(finite.stats.transactions, 1);
  assert.equal(finite.trustedCalls.length, 0);

  const legacy = rosterHarness();
  for (const key of ['tournaments/LOCAL', 'publicTournaments/LOCAL']) delete legacy.docs.get(key).communityQuickRegistration;
  const runtime = JSON.parse(legacy.docs.get('tournaments/LOCAL').data);
  delete runtime.communityQuickRegistration;
  delete runtime.meta.communityQuickRegistration;
  legacy.docs.get('tournaments/LOCAL').data = JSON.stringify(runtime);
  const legacyResult = await legacy.api.mutateRegistrationRoster('LOCAL', 'REG', 'promote');
  assert.equal(legacyResult.verified, true);
  assert.equal(legacyResult.capacity, 0, 'Legacy null retains its existing numeric-zero behavior');
  assert.equal(legacy.stats.transactions, 1);
  assert.equal(legacy.trustedCalls.length, 0);
});


function trustedIdleRoomFixture({visibility='private',capacity=160,stations=6,role='super_admin',ladderMode='general'}={}){
 const h=harness(),{createHandler}=require('../referee-seats/auto-create-service.cjs');
 h.ctx.generateRoomCode=()=> 'BXH-IDLE01';
 h.ctx.userProfile={role,active:true,displayName:'Local Admin'};
 h.ctx.AUTO_SEAT_ROOM_CREATE_ROLLOUT=true;h.ctx.functionsHandle={};
 const docs=new Map([
  ['users/local-host',{active:true,role,realName:'Local Admin'}],
  ['systemConfig/refereeSeatsV1',{enabled:true,perCourtScoringVerified:true,autoCreateEnabled:true}]
 ]);
 const db={doc:path=>({path}),runTransaction:async fn=>{
  const writes=[],out=await fn({get:async ref=>({exists:docs.has(ref.path),data:()=>clone(docs.get(ref.path))}),create:(ref,value)=>writes.push([ref.path,clone(value)])});
  for(const [key,value] of writes){assert(!docs.has(key));docs.set(key,value);}return out;
 }};
 const handler=createHandler(db,{clock:()=>NOW}),requests=[];
 h.ctx.fnx={httpsCallable:()=>async payload=>{requests.push(clone(payload));return {data:await handler({auth:{uid:'local-host'},data:payload})};}};
 const data=state({eventAuthority:'official',communityQuickRegistration:false,registrationVisibility:visibility,registrationCapacity:capacity,stations,ladderMode,battleMode:'individual',playMode:'standard'});
 data.courtAssignments=Object.fromEntries(Array.from({length:stations},(_,i)=>['court'+(i+1),{currentMatchId:null,nextMatchId:null,status:'idle',lockedBy:null,lockedAt:null,updatedAt:null}]));
 return {h,data,docs,requests};
}
for(const visibility of ['public','private'])for(const capacity of [32,160])for(const stations of [1,6])test(`new saved idle draft creates once: ${visibility}, ${capacity} players, ${stations} courts`,async()=>{
 const {h,data,docs,requests}=trustedIdleRoomFixture({visibility,capacity,stations}),before=clone(data.courtAssignments);
 assert.equal(await h.api.createRoom(data),'BXH-IDLE01');
 assert.equal(requests.length,1);assert.equal(h.writes.length,0);
 const saved=docs.get('tournaments/BXH-IDLE01'),pub=docs.get('publicTournaments/BXH-IDLE01');
 assert.equal(saved.visibility,visibility);assert.equal(pub.visibility,visibility);assert.equal(saved.capacity,capacity);
 assert.equal(Object.keys(saved.refereeSeatsV1.courts).length,stations);
 assert.deepEqual(JSON.parse(saved.data).courtAssignments,{});
 assert.deepEqual(JSON.parse(pub.bracketView).courtAssignments,{});
 assert.deepEqual(data.courtAssignments,before,'caller keeps its local idle UI slots');
});
for(const [label,change] of [
 ['current match',d=>d.courtAssignments.court1.currentMatchId='m-live'],
 ['next match',d=>d.courtAssignments.court1.nextMatchId='m-next'],
 ['locked court',d=>d.courtAssignments.court1.lockedBy='other-user'],
 ['unknown field',d=>d.courtAssignments.court1.hiddenAuthority=true],
 ['invalid court key',d=>{d.courtAssignments.court99=d.courtAssignments.court1;}],
 ['existing player',d=>d.players.push({id:'p'})],
 ['existing match',d=>d.matches.push({id:'m'})],
 ['already started',d=>d.startedAt=123],
])test('idle draft normalization cannot erase '+label,async()=>{
 const {h,data,docs,requests}=trustedIdleRoomFixture();change(data);
 assert.equal(await h.api.createRoom(data),null);
 assert(!docs.has('tournaments/BXH-IDLE01'));assert(!docs.has('publicTournaments/BXH-IDLE01'));
 assert.deepEqual(JSON.parse(requests[0].privatePayload.data).courtAssignments,data.courtAssignments);
});

test('actual production official createRoom payload is accepted by trusted three-seat candidate',async()=>{
  const h=harness();
  h.ctx.generateRoomCode=()=> 'BXH-AUTO1';
  h.ctx.userProfile={role:'staff',active:true,displayName:'Local Host'};
  const data=state({eventAuthority:'official',communityQuickRegistration:false,stations:3,battleMode:'individual',playMode:'standard'});
  assert.equal(await h.api.createRoom(data),'BXH-AUTO1');
  const originalPrivate=clone(h.docs.get('tournaments/BXH-AUTO1'));
  const originalPublic=clone(h.docs.get('publicTournaments/BXH-AUTO1'));
  assert(originalPrivate&&originalPublic,'legacy create must produce both documents');
  const {createHandler}=require('../referee-seats/auto-create-service.cjs');
  const docs=new Map([
    ['users/local-host',{active:true,isTestAccount:false,role:'staff',realName:'Local Host'}],
    ['systemConfig/refereeSeatsV1',{enabled:true,perCourtScoringVerified:true,autoCreateEnabled:true}]
  ]);
  const db={doc:path=>({path}),runTransaction:async fn=>{
    const pending=[];
    const result=await fn({
      get:async ref=>({exists:docs.has(ref.path),data:()=>clone(docs.get(ref.path))}),
      create:(ref,payload)=>pending.push([ref.path,clone(payload)])
    });
    for(const [path,payload] of pending){assert(!docs.has(path));docs.set(path,payload);}
    return result;
  }};
  const trusted=createHandler(db,{clock:()=>NOW});
  const result=await trusted({auth:{uid:'local-host'},data:{
    code:'BXH-AUTO1',operationId:'real-client-payload-test-001',
    privatePayload:originalPrivate,publicPayload:originalPublic
  }});
  assert.equal(result.ok,true);
  assert.equal(docs.get('tournaments/BXH-AUTO1').refereeSeatsV1.version,1);
  assert.equal(Object.keys(docs.get('tournaments/BXH-AUTO1').refereeSeatsV1.courts).length,3);
  assert.equal(JSON.parse(docs.get('tournaments/BXH-AUTO1').data).meta.refereeSeatsV1.version,1);
  assert.equal(JSON.parse(docs.get('publicTournaments/BXH-AUTO1').bracketView).meta.refereeSeatNames['1'].main,null);
});

test('rollout-gated official individual create uses only trusted Callable, never browser batch',async()=>{
 const h=harness(),calls=[];
 h.ctx.generateRoomCode=()=> 'BXH-AUTO2';
 h.ctx.userProfile={role:'staff',active:true,displayName:'Local Host'};
 h.ctx.AUTO_SEAT_ROOM_CREATE_ROLLOUT=true;
 h.ctx.functionsHandle={};
 h.ctx.fnx={httpsCallable:(_handle,name,opts)=>async payload=>{
  calls.push({name,opts,payload});
  return {data:{ok:true,code:payload.code}};
 }};
 const data=state({eventAuthority:'official',communityQuickRegistration:false,stations:2,battleMode:'individual',playMode:'standard'});
 assert.equal(await h.api.createRoom(data),'BXH-AUTO2');
 assert.equal(calls.length,1);
 assert.equal(calls[0].name,'createOfficialRoomWithRefereeSeats');
 assert.equal(calls[0].payload.code,'BXH-AUTO2');
 assert.equal(h.writes.length,0,'trusted mode must never write via browser batch');
 assert.equal(h.docs.size,0);
});
test('trusted create failure must not fall back to legacy room creation',async()=>{
 const h=harness();
 h.ctx.generateRoomCode=()=> 'BXH-AUTO3';
 h.ctx.userProfile={role:'staff',active:true,displayName:'Local Host'};
 h.ctx.AUTO_SEAT_ROOM_CREATE_ROLLOUT=true;
 h.ctx.functionsHandle={};
 h.ctx.fnx={httpsCallable:()=>async()=>{throw new Error('auto-create-not-enabled');}};
 const data=state({eventAuthority:'official',communityQuickRegistration:false,stations:2,battleMode:'individual',playMode:'standard'});
 assert.equal(await h.api.createRoom(data),null);
 assert.equal(h.writes.length,0);
 assert.equal(h.docs.size,0);
});
test('rollout disabled preserves legacy official room batch creation',async()=>{
 const h=harness();
 h.ctx.generateRoomCode=()=> 'BXH-AUTO4';
 h.ctx.userProfile={role:'staff',active:true,displayName:'Local Host'};
 h.ctx.AUTO_SEAT_ROOM_CREATE_ROLLOUT=false;
 const data=state({eventAuthority:'official',communityQuickRegistration:false,stations:2,battleMode:'individual',playMode:'standard'});
 assert.equal(await h.api.createRoom(data),'BXH-AUTO4');
 assert.equal(h.writes.length,2);
 assert.equal(h.docs.get('tournaments/BXH-AUTO4').refereeSeatsV1,undefined);
});

test('transient lost Callable response retries exact same code and operation ID once',async()=>{
 const h=harness(),calls=[];
 h.ctx.generateRoomCode=()=> 'BXH-AUTO5';
 h.ctx.userProfile={role:'staff',active:true,displayName:'Local Host'};
 h.ctx.AUTO_SEAT_ROOM_CREATE_ROLLOUT=true;
 h.ctx.functionsHandle={};
 h.ctx.fnx={httpsCallable:()=>async payload=>{
  calls.push(clone(payload));
  if(calls.length===1){const e=new Error('timeout after commit');e.code='functions/deadline-exceeded';throw e;}
  return {data:{ok:true,code:payload.code,idempotent:true}};
 }};
 const data=state({eventAuthority:'official',communityQuickRegistration:false,stations:2,battleMode:'individual',playMode:'standard'});
 assert.equal(await h.api.createRoom(data),'BXH-AUTO5');
 assert.equal(calls.length,2);
 assert.deepEqual(calls[0],calls[1]);
 assert.equal(h.writes.length,0);
});
test('permission denied never retries or falls back to browser batch',async()=>{
 const h=harness(),calls=[];
 h.ctx.generateRoomCode=()=> 'BXH-AUTO6';
 h.ctx.userProfile={role:'staff',active:true,displayName:'Local Host'};
 h.ctx.AUTO_SEAT_ROOM_CREATE_ROLLOUT=true;
 h.ctx.functionsHandle={};
 h.ctx.fnx={httpsCallable:()=>async payload=>{
  calls.push(payload);
  const e=new Error('permission denied');e.code='functions/permission-denied';throw e;
 }};
 const data=state({eventAuthority:'official',communityQuickRegistration:false,stations:2,battleMode:'individual',playMode:'standard'});
 assert.equal(await h.api.createRoom(data),null);
 assert.equal(calls.length,1);
 assert.equal(h.writes.length,0);
});

for(const ladderMode of ['general','ranked'])for(const stations of [1,6])test(`actual staff public ${ladderMode} draft creates paired room with ${stations} courts`,async()=>{
 const {h,data,docs}=trustedIdleRoomFixture({visibility:'public',role:'staff',ladderMode,stations});
 assert.equal(await h.api.createRoom(data),'BXH-IDLE01');
 for(const [path,field]of [['tournaments/BXH-IDLE01','data'],['publicTournaments/BXH-IDLE01','bracketView']]){
  const doc=docs.get(path);assert.equal(doc.ladderMode,ladderMode);assert.equal(JSON.parse(doc[field]).meta.ladderMode,ladderMode);
 }
 const saved=docs.get('tournaments/BXH-IDLE01');assert.equal(saved.createdBy,'local-host');
 assert.deepEqual(saved.assignedStaffUids,['local-host']);assert.equal(Object.keys(saved.refereeSeatsV1.courts).length,stations);
 assert.equal(h.writes.length,0,'trusted create must not fall back to client writes');
});
test('callable failure retains only known room-create reasons and clears them on retry',async()=>{
 const {h,data,docs}=trustedIdleRoomFixture({visibility:'public',role:'staff',ladderMode:'ranked'});
 const real=h.ctx.fnx.httpsCallable;
 h.ctx.fnx.httpsCallable=()=>async()=>{throw Object.assign(new Error('unsupported-mode'),{code:'functions/failed-precondition'});};
 assert.equal(await h.api.createRoom(data),null);assert.equal(h.ctx.window.__BXH_LAST_ROOM_CREATE_REASON,'unsupported-mode');
 assert(!docs.has('tournaments/BXH-IDLE01'));assert.equal(h.writes.length,0);
 h.ctx.fnx.httpsCallable=()=>async()=>{throw Object.assign(new Error('secret server payload'),{code:'functions/internal'});};
 assert.equal(await h.api.createRoom(data),null);assert.equal(h.ctx.window.__BXH_LAST_ROOM_CREATE_REASON,null);
 h.ctx.window.__BXH_LAST_ROOM_CREATE_REASON='unsupported-mode';h.ctx.fnx.httpsCallable=real;
 assert.equal(await h.api.createRoom(data),'BXH-IDLE01');assert.equal(h.ctx.window.__BXH_LAST_ROOM_CREATE_REASON,null);
});

test('gated trusted official creation carries hidden listing in both payloads',async()=>{
 const h=harness(),calls=[];
 h.ctx.window.BXH_LOBBY_LISTING_V1=true;
 h.ctx.generateRoomCode=()=> 'BXH-AUTOL';
 h.ctx.userProfile={role:'staff',active:true,displayName:'Local Host'};
 h.ctx.AUTO_SEAT_ROOM_CREATE_ROLLOUT=true;
 h.ctx.functionsHandle={};
 h.ctx.fnx={httpsCallable:()=>async payload=>{calls.push(payload);return {data:{ok:true,code:payload.code}};}};
 const data=state({eventAuthority:'official',communityQuickRegistration:false,stations:2,battleMode:'individual',playMode:'standard'});
 data.lobbyListed=false;
 assert.equal(await h.api.createRoom(data),'BXH-AUTOL');
 assert.equal(calls[0].privatePayload.lobbyListed,false);
 assert.equal(calls[0].publicPayload.lobbyListed,false);
 assert.equal(calls[0].privatePayload.visibility,'public');
 assert.equal(calls[0].publicPayload.visibility,'public');
 assert.equal(h.writes.length,0);
});
test('gated hidden room creation cannot silently use unsupported legacy route',async()=>{
 const h=harness();
 h.ctx.window.BXH_LOBBY_LISTING_V1=true;
 h.ctx.AUTO_SEAT_ROOM_CREATE_ROLLOUT=false;
 h.ctx.userProfile={role:'staff',active:true,displayName:'Local Host'};
 const data=state({eventAuthority:'official',communityQuickRegistration:false,stations:2,battleMode:'individual',playMode:'standard'});
 data.lobbyListed=false;
 assert.equal(await h.api.createRoom(data),null);
 assert.equal(h.writes.length,0);
});
