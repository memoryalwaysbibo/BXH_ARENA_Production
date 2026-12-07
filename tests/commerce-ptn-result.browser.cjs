'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

// Serve the real entry point and its local assets. The browser has no network
// access to Firebase: each role receives only its synthetic room projection.
const root = path.resolve(__dirname, '..');
const base = 'https://arena.test';
async function installRoom(role) {
  firebaseUser = {uid: role};
  userProfile = {
    active: true, role: 'player',
    partnerOrganizer: role === 'referee' ? null : {
      status: 'active', organizationId: 'fixture', expiresAtMs: Date.now() + 86400000
    }
  };
  const invited = role === 'referee';
  activeMode = invited ? 'player' : 'partner_organizer';
  currentRole = invited ? 'player' : 'admin';
  appPhase = invited ? 'player-center' : 'app';
  activeTab = 'referee';
  syncEngagementIdentity();

  const match = {
    id: 'm1', station: 1, round: 0, seq: 0, updatedAt: 12, scoreA: 3, scoreB: 1,
    a: {id: 'a', name: '測試甲'}, b: {id: 'b', name: '測試乙'},
    canScore: true, standardControls: true, status: 'in_progress'
  };
  const room = {
    ok: true, code: 'PTN-TST001', roomId: 'fixture-id', name: '隔離測試',
    phase: 'live', stations: 2, eligibleCount: 2, bracket: [match],
    canAssignDelegate: role === 'owner',
    refereeSeatControl: {version: 1, courts: {1: {revision: 7, main: {uid: 'referee', name: '受邀主裁'}}}}
  };
  if (!invited) room.courtControl = {
    version: 1, courts: [{station: 1, currentMatchId: 'm1'}, {station: 2, currentMatchId: null}], detached: []
  };
  window.scoreRequests = [];
  window.engagementService = {...window.engagementService, async ticketRoomOperation(p) {
    if (p.action !== 'ticket-room-score') return structuredClone(room);
    window.scoreRequests.push(p);
    if (p.command === 'confirm') {
      match.completed = true;
      match.canScore = false;
    } else {
      await new Promise(resolve => {window.ackScore = resolve;});
      match.scoreA++;
      match.updatedAt++;
    }
    return {ok: true, matchId: match.id, scoreA: match.scoreA, scoreB: match.scoreB, completed: !!match.completed};
  }};
  if (invited) return BXHCommerce.openTicketRefereeSession(room.code, 1);
  Object.assign(BXHCommerce.context(), {
    view: 'ticket-manage', ownedPtn: {code: room.code},
    roomManageOpen: true, ticketRoomOpen: true, ticketRoom: structuredClone(room)
  });
  activeTab = 'live';
  render();
}

async function verify(browser, role, width) {
  const page = await browser.newPage({viewport: {width, height: 900}, serviceWorkers: 'block'});
  try {
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== base) return route.abort();
      const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep)) return route.abort();
      try { await route.fulfill({path: file}); }
      catch { await route.abort(); }
    });
    await page.goto(base);
    await page.waitForFunction(() => typeof render === 'function' && typeof BXHCommerce === 'object');
    await page.evaluate(installRoom, role);
    if (role !== 'referee') {
      await page.locator('.live-summary-chip').filter({hasText: '決賽'}).waitFor();
      if (width < 641) {
        await page.locator('.live-court-switch-btn[data-court="2"]').click();
        assert.equal(await page.locator('[data-live-court="2"]').getAttribute('data-selected'), 'true');
      } else {
        assert.equal(await page.locator('.live-court-card:visible').count(), 2);
      }
      await page.evaluate(() => {activeTab = 'referee'; render();});
    }
    await page.locator('[data-command="score"][data-side="A"][data-finish="spin"]').first().click();
    assert.equal(await page.getByRole('dialog').count(), 0);
    await page.evaluate(() => window.ackScore());
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    assert.match(await dialog.innerText(), /測試甲/);
    assert.equal(await page.evaluate(() => scoreRequests.filter(p => p.command === 'confirm').length), 0);
    await dialog.getByRole('button', {name: '確認比分並送出結果'}).click();
    await page.waitForFunction(() => scoreRequests.filter(p => p.command === 'confirm').length === 1);
    console.log('PASS PTN score acknowledgement and confirmation', role, width + 'px');
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox']});
  try {
    await verify(browser, 'owner', 390);
    await verify(browser, 'delegate', 1280);
    await verify(browser, 'referee', 390);
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
