const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const {setup,fn}=require('../helpers/settings-layout-fixture.cjs');
const index=fs.readFileSync('index.html','utf8');
const styles=(index.match(/<link\b[^>]*>/g)||[]).filter(tag=>tag.includes('rel="stylesheet"')&&!/href="https?:\/\//.test(tag)).join('\n');
test('settings modules, original fields and sticky actions fit the viewport',async({page,baseURL})=>{
  await page.route('**/*',route=>route.request().url().startsWith(baseURL)?route.continue():route.abort());
  const fixture=setup();
  await page.setContent('<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="'+baseURL+'/">'+styles+'</head><body><div class="stickytop"><header class="topbar"><div class="brandtext"><span class="t1">BXH ARENA</span><span class="t2">戰鬥陀螺賽事系統</span></div></header></div><main><div class="bracket-wm-wrap"><div class="bracket-wm-content">'+fixture.renderSettings()+'</div></div></main></body></html>');
  await page.addScriptTag({content:fn('bindSettingsLayoutNavigation')+'\nbindSettingsLayoutNavigation();'});
  const basic=page.locator('details[data-settings-section="basic"]');
  const name=page.locator('#f-name');
  await expect(name).toHaveValue('測試賽');
  await name.fill('未儲存的新名稱');
  await basic.locator(':scope > summary.settings-section-head').click();
  await expect(basic).not.toHaveAttribute('open','');
  await expect(name).toHaveValue('未儲存的新名稱');
  await page.locator('[data-settings-jump="basic"]').click();
  await expect(basic).toHaveAttribute('open','');
  await expect(name).toHaveValue('未儲存的新名稱');
  await expect(page.locator('.settings-toolbar [data-action="new-tournament-blank"]')).toHaveCount(0);
  const standard=page.locator('.settings-standard-options');
  await expect(standard).not.toHaveAttribute('open','');
  await expect(standard.locator('[data-action="set-registration-enabled"]')).toBeHidden();
  await expect(standard).toHaveAttribute('hidden','');
  await expect(standard).toHaveAttribute('inert','');
  await expect(standard).toBeHidden();
  await expect(page.locator('[data-settings-jump]')).toHaveCount(3);
  await expect(page.locator('.review-native-picker')).toHaveCount(5);
  await expect(page.locator('[data-action="settings-use-current-time"]').first()).toBeHidden();
  await expect(page.locator('.settings-section-num').first()).toHaveCSS('font-weight','900');
  const pickerMetrics=await page.locator('.review-native-picker').evaluateAll(wrappers=>{
    const name=getComputedStyle(document.querySelector('#f-name'));
    return wrappers.map(w=>{
      const skin=getComputedStyle(w),input=w.querySelector('input'),b=w.getBoundingClientRect(),i=input.getBoundingClientRect();
      return {height:b.height,bg:skin.backgroundColor===name.backgroundColor,border:skin.borderColor===name.borderColor,radius:skin.borderRadius===name.borderRadius,contained:i.right<=b.right+1&&i.left>=b.left-1,lineHeight:getComputedStyle(input).lineHeight};
    });
  });
  for(const m of pickerMetrics){expect(m.height).toBe(44);expect(m.bg&&m.border&&m.radius&&m.contained).toBe(true);expect(m.lineHeight).toBe('42px');}

  await expect(page.locator('[data-settings-jump="template"]')).toHaveCount(0);
  const template=page.locator('.settings-template-compact');
  await expect(template).not.toHaveAttribute('open','');
  await expect(template.locator('[data-action="event-template-toggle"]')).toBeHidden();
  await template.locator('summary').click();
  await expect(template.locator('[data-action="event-template-toggle"]')).toBeVisible();
  await template.locator('summary').click();
  await expect(page.locator('[data-settings-jump="share"]')).toHaveCount(0);
  const extra=page.locator('.settings-extra-tools');
  await expect(extra).toHaveAttribute('hidden','');
  await expect(extra).toHaveAttribute('inert','');
  await expect(extra).toBeHidden();
  for(const action of ['open-share-modal','cloud-copy-code','export-data','import-data','clear-data']){
    const control=extra.locator('[data-action="'+action+'"]');
    await expect(control).toHaveCount(1);
    await expect(control).toBeHidden();
  }
  await expect(extra.locator('#import-file-input')).toHaveCount(1);
  await expect(page.locator('[data-action="save-meta"]')).toHaveCount(1);
  await expect(page.locator('[data-action="open-registration-publish-preview"]')).toHaveCount(1);
  await page.evaluate(()=>window.scrollTo(0,0));
  const metrics=await page.evaluate(()=>({
    width:document.documentElement.clientWidth,
    scrollWidth:document.documentElement.scrollWidth,
    barBottom:document.querySelector('.settings-save-bar').getBoundingClientRect().bottom,
    actionPosition:getComputedStyle(document.querySelector('.settings-save-bar')).position,
    setupHeaderHeight:document.querySelector('[data-settings-section="basic"]').getBoundingClientRect().top-document.querySelector('.settings-toolbar').getBoundingClientRect().top,
    navButtonHeight:Math.min(...[...document.querySelectorAll('[data-settings-jump]')].map(el=>el.getBoundingClientRect().height)),
    viewportHeight:innerHeight,
    clipped:[...document.querySelectorAll('.settings-layout-body input:not([type=hidden]):not([type=file]),.settings-layout-body select')].filter(el=>{
      const r=el.getBoundingClientRect(),parent=el.closest('.settings-layout-section').getBoundingClientRect();
      return r.width>0&&(r.right>parent.right+2||r.left<parent.left-2);
    }).map(el=>el.id)
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width+2);
  expect(metrics.clipped).toEqual([]);
  expect(metrics.barBottom).toBeLessThanOrEqual(metrics.viewportHeight+2);
  expect(metrics.actionPosition).toBe('fixed');
  expect(metrics.navButtonHeight).toBeGreaterThanOrEqual(43);
  if(metrics.width>360&&metrics.width<=720)expect(metrics.setupHeaderHeight).toBeLessThanOrEqual(190);
  // The rail stays visible while the operator scrolls, without hiding the last controls.
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  const bottom=await page.evaluate(()=>document.querySelector('.settings-save-bar').getBoundingClientRect().bottom);
  expect(bottom).toBeLessThanOrEqual(metrics.viewportHeight+2);
});
