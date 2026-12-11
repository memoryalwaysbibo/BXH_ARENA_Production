const { test, expect } = require('@playwright/test');
const crypto = require('node:crypto');

test('two courts preserve independent work and automatically return PASS after its prerequisite', async ({ page }) => {
  const externalFirebaseRequests=[];

  await page.route('**/*', async route=>{
    const url=new URL(route.request().url());
    const host=url.hostname;
    const blocked=
      host==='firestore.googleapis.com' ||
      host==='identitytoolkit.googleapis.com' ||
      host==='securetoken.googleapis.com' ||
      host.endsWith('.firebaseio.com') ||
      host.endsWith('.cloudfunctions.net');
    if(blocked){
      externalFirebaseRequests.push(url.toString());
      await route.abort('blockedbyclient');
      return;
    }
    await route.continue();
  });

  const run=Date.now().toString(36);
  const email=`multicourt.${run}@bxh-e2e.test`;
  const secret=crypto.randomUUID().replaceAll('-','')+'A9!';

  const response=await page.goto('/?bxh_e2e=1',{waitUntil:'domcontentloaded'});
  expect(response?.headers()['x-bxh-e2e-emulator']).toBe('1');

  await page.locator('[data-action="select-role-player"]').click();
  await page.locator('[data-action="player-goto-apply"]').click();
  // Complete cold cloud initialization before entering data; its render can
  // replace the signup form. Preserve all signup and emulator assertions.
  await page.waitForFunction(
    ()=>window.cloudAuth&&typeof window.cloudAuth.isReady==='function'&&window.cloudAuth.isReady(),
    null,{timeout:90000}
  );
  await page.locator('#apply-realname').fill('BOT 雙台測試');
  await page.locator('#apply-email').fill(email);
  await page.locator('#apply-password').fill(secret);
  await page.locator('#apply-password2').fill(secret);
  await page.locator('#apply-nickname').fill('BOT-MULTI');
  await page.locator('#apply-phone').fill('0900000000');
  await page.locator('#apply-agree').check();


  await page.locator('[data-action="player-apply-submit"]').click();

  await page.waitForFunction(() => {
    if (document.querySelector('.player-shell')) return true;
    const submit = document.querySelector('[data-action="player-apply-submit"]');
    return !!(submit && !submit.disabled);
  }, null, { timeout: 60000 });

  if (!(await page.locator('.player-shell').isVisible().catch(() => false))) {
    // Re-enter Auth from a clean state. Signing in an already-authenticated
    // account does not guarantee another observer event.
    await page.evaluate(async () => {
      if (window.cloudAuth && typeof window.cloudAuth.signOutUser === 'function') {
        await window.cloudAuth.signOutUser();
      }
    });
    await page.waitForFunction(() =>
      !!document.querySelector('[data-action="player-goto-login"]') ||
      !!document.querySelector('[data-action="select-role-player"]'),
      null,
      { timeout: 30000 }
    );
    if (await page.locator('[data-action="select-role-player"]').isVisible().catch(() => false)) {
      await page.locator('[data-action="select-role-player"]').click();
    }
    if (await page.locator('[data-action="player-goto-login"]').isVisible().catch(() => false)) {
      await page.locator('[data-action="player-goto-login"]').first().click();
    }
    await expect(page.locator('#player-login-email')).toBeVisible({ timeout: 30000 });
    await page.locator('#player-login-email').fill(email);
    await page.locator('#player-login-password').fill(secret);
    await page.locator('[data-action="player-email-signin"]').click();
  }

  await expect(page.locator('.player-shell')).toBeVisible({timeout:60000});

  await page.locator('[data-action="player-switch-tab"][data-tab="host"]').first().click();
  await page.locator('[data-action="community-create-open"]').click();
  await page.locator('#community-format').selectOption('single');
  await page.locator('[data-action="community-create-submit"]').click();
  await expect(page.locator('.community-room-notice')).toBeVisible({timeout:30000});

  const roomNavigation = page.getByRole('navigation', {name:'房間管理'});
  // Expand the community room to two courts through the actual settings UI.
  await roomNavigation.getByRole('button', {name:'房間設定',exact:true}).click();
  await page.locator('#cset-stations').fill('2');
  await page.locator('[data-action="community-save-settings"]').click();
  // The local station count changes before the settings transaction finishes.
  // Wait for the existing write gate to release before creating the roster.
  await page.waitForFunction(()=>Number(state.meta?.stations)===2&&!communitySettingsSaving&&!communitySettingsWriteGate,null,{timeout:30000});

  await expect(page.getByRole('region', {name:'房間總覽'})).toBeVisible();

  // Host + three on-site players = four-player field.
  await roomNavigation.getByRole('button', {name:'人員管理',exact:true}).click();
  // Re-entering People starts an owner roster catch-up. Its final render can
  // replace the quick-add editor, so finish that read before typing the fixture.
  await page.waitForFunction(() =>
    adminRosterCode === state.cloudCode && typeof adminRosterUnsub === 'function' &&
    Array.isArray(adminRegistrationsCache), null, {timeout:30000});
  await page.evaluate(async () => {
    const roomId=state.id, code=state.cloudCode, generation=adminRosterGeneration;
    let timer;
    try {
      await Promise.race([
        (async () => {
          let pending;
          do {
            pending=adminRosterSyncChain;
            await pending;
            if(state.id!==roomId || state.cloudCode!==code || adminRosterGeneration!==generation ||
              appPhase!=='community-room' || communityRoomActiveTab!=='people') throw Error('Roster context changed during fixture setup');
            if(adminRegistrationsError) throw Error('Initial roster synchronization failed: '+adminRegistrationsError);
          } while(pending!==adminRosterSyncChain);
        })(),
        new Promise((_,reject) => { timer=setTimeout(() => reject(Error('Initial roster synchronization timed out')),30000); })
      ]);
    } finally { clearTimeout(timer); }
  });
  await page.locator('[data-action="people-section"][data-section="tools"]').click();
  await page.locator('#quick-add-textarea').fill('Court A\nCourt B\nCourt C');
  await page.locator('[data-action="quick-add-players"]').click();
  await expect(page.getByText('確認新增現場訪客', {exact:true})).toBeVisible();
  await page.locator('[data-action="modal-confirm"]').click();

  await page.locator('[data-action="people-section"][data-section="confirmed"]').click();
  await expect(page.locator('.people-roster-table .people-col-name')).toHaveCount(4);

  await page.locator('[data-action="people-section"][data-section="bracket"]').click();
  await page.locator('[data-action="draw-bracket"]').click();
  const confirmDraw=page.locator('[data-action="modal-confirm"]');
  if(await confirmDraw.isVisible().catch(()=>false)) await confirmDraw.click();
  await page.waitForFunction(()=>Number(state.bracketSize)>0,null,{timeout:30000});
  await expect(page.locator('[data-action="start-tournament"]')).toBeVisible({timeout:30000});
  await page.locator('[data-action="start-tournament"]').click();
  await expect(page.locator('[data-action="modal-confirm"]')).toBeVisible({timeout:15000});
  await page.locator('[data-action="modal-confirm"]').click();

  // Stay on the roster screen until the asynchronous start commit completes.
  await page.waitForFunction(() => Boolean(state.startedAt), null, { timeout: 30000 });
  await roomNavigation.getByRole('button', {name:'裁判台',exact:true}).click();
  await expect(page.locator('#court-card-1')).toBeVisible({timeout:30000});
  await expect(page.locator('#court-card-2')).toBeVisible({timeout:30000});

  const initial=await page.evaluate(()=>({
    c1:state.courtAssignments?.court1?.currentMatchId||null,
    c2:state.courtAssignments?.court2?.currentMatchId||null
  }));
  expect(initial.c1).toBeTruthy();
  expect(initial.c2).toBeTruthy();
  expect(initial.c1).not.toBe(initial.c2);

  // Skip Court 1's current semifinal.
  await page.locator('#court-card-1 [data-action="skip-match"]').click();

  await page.waitForFunction(id=>{
    const m=state.matches.find(x=>x.id===id);
    return !!(m&&m.skippedAt&&!m.completed);
  },initial.c1,{timeout:30000});

  // Manual return may bypass PASS delay; without a manual request automatic return still waits.
  const row=page.locator('.pass-return-row').filter({has:page.locator(`[data-action="claim-skipped-match"][data-id="${initial.c1}"]`)});
  await row.locator('summary').click();
  const claimTo2=row.locator(`[data-action="claim-skipped-match"][data-id="${initial.c1}"][data-station="2"]`);
  await expect(claimTo2).toBeVisible({timeout:20000});
  await expect(claimTo2).toBeEnabled();
  await expect(row.getByText('等待 PASS 前置場次完成',{exact:true})).toBeVisible();
  const waiting=await page.evaluate(id=>({
    other:state.courtAssignments?.court2?.currentMatchId,
    original:state.courtAssignments?.court1?.currentMatchId,
    match:state.matches.find(x=>x.id===id)
  }),initial.c1);
  expect(waiting.other).toBe(initial.c2);
  expect(waiting.original).not.toBe(initial.c1);
  expect(waiting.match.passReturn.originStation).toBe(1);
  expect(waiting.match.passReturn.waitFor).toContain(initial.c2);
  expect(waiting.match.resumeQueuedAt).toBeFalsy();

  async function winCourt2Current(expectedCompleted){
    const card=page.locator('#court-card-2');
    const extreme=card.locator('[data-action="score"][data-side="A"][data-type="extreme"]:not([disabled])').first();
    await expect(extreme).toBeVisible({timeout:30000});
    await extreme.click();

    await page.evaluate(async()=>{
      if(typeof flushStationMatchMutations==='function')await flushStationMatchMutations();
    });

    const spin=card.locator('[data-action="score"][data-side="A"][data-type="spin"]:not([disabled])').first();
    await expect(spin).toBeVisible({timeout:20000});
    await spin.click({force:true});

    await expect(page.locator('[data-action="modal-confirm"]')).toBeVisible({timeout:15000});
    await page.locator('[data-action="modal-confirm"]').click();

    await page.waitForFunction(count=>
      state.matches.filter(m=>m&&!m.isBye&&m.completed).length>=count,
      expectedCompleted,{timeout:30000}
    );
    await page.evaluate(async()=>{
      if(typeof flushStationMatchMutations==='function')await flushStationMatchMutations();
      if(typeof flushCloudStateWrites==='function')await flushCloudStateWrites();
    });
  }

  await winCourt2Current(1);

  // Court 2 keeps its own work. Its completion releases PASS onto the original idle court.
  await page.waitForFunction(id=>state.courtAssignments?.court1?.currentMatchId===id,initial.c1,{timeout:30000});
  const resumed=await page.evaluate(id=>{
    const m=state.matches.find(x=>x.id===id);
    return {status:m?.status,station:m?.station,current:state.courtAssignments?.court1?.currentMatchId,
      skippedAt:m?.skippedAt,resumeQueuedAt:m?.resumeQueuedAt,passReturn:m?.passReturn,
      copies:Object.values(state.courtAssignments||{}).filter(c=>c.currentMatchId===id).length};
  },initial.c1);

  expect(resumed.current).toBe(initial.c1);
  expect(resumed.station).toBe(1);
  expect(resumed.status).toBe('in_progress');
  expect(resumed.skippedAt).toBeFalsy();
  expect(resumed.resumeQueuedAt).toBeFalsy();
  expect(resumed.passReturn.status).toBe('playing');
  expect(resumed.passReturn.assignedStation).toBe(1);
  expect(resumed.copies).toBe(1);

  expect(externalFirebaseRequests).toEqual([]);
});
