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
    id: 'm1', bracket:'SE', station: 1, round: 0, seq: 0, updatedAt: 12, scoreA: 3, scoreB: 1,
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
  // No seat projection or live notification. The first post-confirmation read
  // still lacks the champion. Only a later room read sees the settled result.
  if(!invited){
    delete room.refereeSeatControl;
    window.cloudSync={...window.cloudSync,subscribePublic:()=>()=>{},getPublicTournamentFull:async()=>null};
  }
  let completedReads=0;
  window.scoreRequests = [];
  window.engagementService = {...window.engagementService, async ticketRoomOperation(p) {
    if (p.action !== 'ticket-room-score') {
      if(invited&&match.completed)throw Error('room-read-only');
      if(!invited&&match.completed&&++completedReads>=2){
        room.phase='done';room.championName=match.a.name;
      }
      return structuredClone(room);
    }
    window.scoreRequests.push(p);
    if (p.command === 'confirm') {
      match.completed = true;
      match.winnerId = match.a.id;
      match.canScore = false;
    } else {
      await new Promise(resolve => {window.ackScore = resolve;});
      match.scoreA++;
      match.updatedAt++;
    }
    return {ok: true, matchId: match.id, scoreA: match.scoreA, scoreB: match.scoreB, completed: !!match.completed};
  }};
  if (invited) {
    window.cloudSync={...window.cloudSync,subscribePublic(code,callback){
      window.sendResult=callback;return ()=>{window.sendResult=null;};
    }};
    return BXHCommerce.openTicketRefereeSession(room.code,1);
  }
  Object.assign(BXHCommerce.context(), {
    view: 'ticket-manage', ownedPtn: {code: room.code},
    roomManageOpen: true, ticketRoomOpen: true, ticketRoom: structuredClone(room)
  });
  activeTab = 'live';
  render();
}

async function verifyCompletedRoom(page,width) {
  await page.evaluate(() => {
    const c=BXHCommerce.context();
    const players=Array.from({length:31},(_,i)=>({id:'p'+(i+1),name:'選手'+(i+1)}));
    const order=BXHMatchUtils.seedOrder(32);
    let slots=order.map(n=>players[n-1]);
    const bracket=[];
    for(let round=0;slots.length>1;round++){
      const winners=[];
      for(let i=0;i<slots.length;i+=2){
        const a=slots[i],b=slots[i+1],winner=a||b;
        bracket.push({id:'m'+bracket.length,seq:bracket.length,round,bracket:'SE',station:1,
          isBye:!a||!b,completed:true,a,b,winnerId:winner.id,scoreA:a&&b?4:0,scoreB:0});
        winners.push(winner);
      }
      slots=winners;
    }
    c.ticketRoom={...c.ticketRoom,phase:'done',bracket,championName:slots[0].name,
      participants:players.map(p=>({name:p.name})),capacity:32,confirmedCount:31};
    activeTab='registrations';render();
  });
  await page.getByText('正取名單（31）',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-action="commerce-ticket-remove"]').count(),0);
  if(width<641){
    const cards=page.locator('.registration-mobile-card:visible');
    assert.equal(await cards.count(),31);
    await cards.last().locator('summary').click();
    assert.match(await cards.last().innerText(),/線上報名/);
  }else assert.equal(await page.locator('.registration-desktop-table:visible tbody tr').count(),31);
  await page.evaluate(()=>{activeTab='bracket';render();});
  await page.locator('[data-ticket-board] path[data-source-match]').first().waitFor({state:'attached',timeout:3500});
  await page.locator('.board-locate-self').click();
  const picker=page.locator('.board-self-picker');
  await picker.getByRole('searchbox').fill('31');
  await page.evaluate(()=>render());
  assert.equal(await picker.getByRole('searchbox').inputValue(),'31');
  await picker.getByRole('button',{name:'31 號｜選手31'}).click();
  await page.locator('.se-self-located').waitFor();
  const own=page.locator('.se-self-player').first();
  assert.equal(await own.locator('.seed-num').innerText(),'31');
  await own.click();
  await page.locator('.se-player-path-dialog[open]').getByText('選手31 的晉級路徑').waitFor();
  await page.getByRole('button',{name:'返回樹狀圖'}).click();
  await page.getByRole('button',{name:'裁判台 →'}).click();
  await page.getByText('結算成功').waitFor();
  assert.match(await page.locator('.ptn-finish').innerText(),/最終排名/);
  assert.equal(await page.locator('.ptn-finish dd').first().innerText(),'選手1');
  assert.equal(await page.locator('.ptn-finish dd').nth(1).innerText(),'選手2');
  await page.locator('.referee-court-switch [data-court="0"]').click();
  assert.equal(await page.locator('.referee-workstation-waiting').count(),2);
  assert.equal(await page.locator('.referee-workstation button:enabled').count(),0);
  assert.equal(await page.getByText('本台賽程已完成',{exact:true}).count(),2);
  assert.equal(await page.locator('.pass-return-tools').count(),2);
  console.log('PASS completed PTN room with 31 entrants and one bye',width+'px');
}

async function verifyLiveBracketRowSizes(page) {
  await page.evaluate(() => {
    const room = BXHCommerce.context().ticketRoom;
    room.phase = 'live';
    room.championName = null;
    const match = room.bracket.find(m => m.round === 1);
    Object.assign(match, {b: null, winnerId: null, completed: false, scoreA: 0, scoreB: 0});
    activeTab = 'bracket';
    render();
  });
  for (const [stage, zoom] of [[32, 0.83], [16, 1]]) {
    await page.locator('[data-action="set-board-stage"][data-stage="' + stage + '"]').click();
    await page.evaluate(zoom => setBoardZoom(zoom), zoom);
    const match = page.locator('.se-col[data-round="1"] .match-box').first();
    const rows = await match.locator('.mb-row').evaluateAll(rows => rows.map(row => ({
      hasPlayer: !!row.querySelector('.se-player-path-button'),
      height: row.getBoundingClientRect().height,
      scoreHeight: row.querySelector('.sc').getBoundingClientRect().height
    })));
    assert.deepEqual(rows.map(row => row.hasPlayer), [true, false]);
    assert.ok(rows[0].height > 0 && Math.abs(rows[0].height - rows[1].height) < 1,
      'A known player and pending opponent should have equal row heights at stage ' + stage);
    assert.ok(Math.abs(rows[0].scoreHeight - rows[1].scoreHeight) < 1,
      'Score cells should have equal heights at stage ' + stage);
  }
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
      assert.equal(await page.locator('.referee-workstation').count(),2);
      assert.equal(await page.locator('.referee-court-switch button').count(),3);
      assert.equal(await page.locator('.ref-court-maintenance details[open]').count(),0);
      const select=n=>page.locator('.referee-court-switch [data-court="'+n+'"]').click();
      await select(2);
      await page.locator('[data-ptn-station="2"]:only-child').waitFor({timeout:2500});
      assert.equal(await page.locator('[data-command="score"]').count(),0);
      await page.locator('.pass-return-tools summary').click();
      await page.getByText('目前沒有待打場次',{exact:true}).waitFor({timeout:2500});
      assert.equal(await page.locator('.referee-workstation .score-btns button:enabled').count(),0);
      // Compare the actual disabled scorer with the official idle state.
      assert.equal(await page.evaluate(()=>{
        const official=document.createElement('div');
        official.innerHTML=renderRefereeScorePanel(null,2);
        const ticket=document.querySelector('[data-ptn-station="2"]');
        return ['.ref-match-toolbar','.ref-vs-arena','.score-log','.ref-result-actions'].every(selector=>
          ticket.querySelector(selector).outerHTML===official.querySelector(selector).outerHTML);
      }),true);
      await select(0);
      await select(1);
      assert.equal(await page.locator('.referee-workstation').count(),1);
      assert.equal(await page.locator('.ref-seat-button').count(),3);
      assert.equal(await page.locator('.referee-workstation').evaluate(el=>el.style.getPropertyValue('--court-hue')),
        await page.locator('.referee-court-switch [data-court="1"]').evaluate(el=>el.style.getPropertyValue('--court-hue')));
      assert.equal(await page.evaluate(()=>scoreRequests.length),0);
      if(process.env.PTN_SCREENSHOT)await page.screenshot({path:process.env.PTN_SCREENSHOT+width+'.png',fullPage:true});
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
    if(role!=='referee'){
      await page.waitForFunction(()=>!BXHCommerce.context().loading&&!BXHCommerce.context().busy);
      await page.locator('.ptn-finish.is-settling strong').filter({hasText:'結算中'}).waitFor({timeout:3000});
      await page.locator('.ptn-finish strong').filter({hasText:'結算成功'}).waitFor({timeout:8000});
      assert.deepEqual(await page.locator('.ptn-finish dd').allTextContents(),['測試甲','測試乙']);
      assert.equal(await page.evaluate(()=>scoreRequests.filter(p=>p.command==='confirm').length),1);
      const podium=page.getByRole('dialog',{name:'王者榮耀・賽事最終排名'});
      await podium.waitFor({timeout:3500});
      assert.equal(await podium.locator('.hoc-champion-name').innerText(),'測試甲');
      assert.equal(await podium.locator('.hoc-rank-silver .hoc-rank-name').innerText(),'測試乙');
      assert.equal(await podium.locator('.hoc-rank-bronze').count(),0);
      await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:async obj=>{window.shared=obj;}}));
      await podium.getByLabel('分享賽事').click();
      assert.equal(await page.evaluate(()=>window.shared.url),'https://arena.test/?code=PTN-TST001&entry=result');
      await podium.getByText('查看賽事紀錄').click();
      assert.match(await podium.locator('ol').innerText(),/4 : 1/);
      await podium.getByText('再次播放慶祝動畫').click();
      await podium.locator('.celebration-fx > *').first().waitFor({state:'attached'});
      await podium.getByText('關閉排名畫面').click();
      await podium.waitFor({state:'hidden'});
      await page.evaluate(()=>render());
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
      assert.equal(await podium.count(),0);
      await page.getByText('查看王者榮耀').click();
      await podium.getByText('查看完整對戰表').click();
      await page.waitForFunction(()=>activeTab==='bracket');
      await verifyCompletedRoom(page,width);
      await verifyLiveBracketRowSizes(page);
    }else{
      await page.getByText('計分已關閉，等待公開賽果。').waitFor({timeout:4000});
      await page.evaluate(()=>window.sendResult({id:'fixture-id',cloudCode:'PTN-TST001',archiveStatus:'completed',
        settlementPhase:'completed',championId:'a',players:[{id:'a',name:'甲'},{id:'b',name:'乙'}],
        matches:[{bracket:'SE',round:0,completed:true,a:{playerId:'a'},b:{playerId:'b'},winnerId:'a',scoreA:4,scoreB:1}]},15));
      await page.locator('.ptn-podium .hoc-champion-name').waitFor({timeout:4000});
      assert.equal(await page.locator('.ptn-podium .hoc-champion-name').innerText(),'甲');
      await page.keyboard.press('Escape');
      await page.locator('.ptn-podium').waitFor({state:'detached'});
      assert.equal(await page.locator('[data-command="score"]').count(),0);
    }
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
