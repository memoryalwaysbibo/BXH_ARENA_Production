'use strict';
const ladderRow=require('./helpers/ladder-title-row.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const source=fs.readFileSync(path.join(__dirname,'..','ladder-secondary-ui.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'..','modules','main-app','core.js'),'utf8');
const titleUtils=fs.readFileSync(path.join(__dirname,'..','modules','main-app','title-utils.js'),'utf8');
const cloud=fs.readFileSync(path.join(__dirname,'..','modules','cloud','cloud-runtime.js'),'utf8');

assert(source.includes('var ladderScoreMode="season";'), 'season mode must be the default');
assert(source.includes('data-ladder-score-mode="season"'), 'season score tab missing');
assert(source.includes('data-ladder-score-mode="career"'), 'career score tab missing');
assert(source.includes('function rankCareerRows(players)'), 'career ranking function missing');
assert(source.includes('Number(b&&b.careerPoints||0)-Number(a&&a.careerPoints||0)'), 'career points must drive career ranking');
assert(source.includes('ladderScoreMode==="career"?"careerPoints":"seasonPoints"'), 'score column must switch data source');
assert(source.includes('function ladderTierEmblemHtml(p)'), 'BXH tier emblem renderer missing');
assert(source.includes('ladder-tier-emblem is-legend')===false, 'legend class should be composed dynamically, not hardcoded');
assert(source.includes("tier.legend?' is-legend':''"), 'BXH legend emblem state missing');
assert(source.includes('class="ladder-player-block"'), 'player info block missing');
assert(source.includes('class="title-chip rarity-'), 'equipped title must remain under player name');
assert(ladderRow('諸神典藏者').includes('<img src="'+'assets/title-limited-gods-collector.webp'+'"'), '諸神典藏者'+' ladder rendering');
assert(source.includes('grid-template-columns:64px minmax(0,1fr) 96px 78px'), 'desktop/mobile-safe four-column grid missing');
assert(source.includes('grid-template-columns:54px minmax(0,1fr) 78px 64px'), 'narrow iPhone four-column grid missing');
assert(source.includes('ladder-board-heading'), 'board title must display the active score mode and location');
assert(source.includes('grid-column:1/-1'), 'admin actions must be preserved without adding a fifth data column');
assert(source.includes('.ladder-rank-scroll-v2{max-height:none;overflow:visible;}'), 'ranking must grow beyond the shared 420px list limit');
assert(source.includes('assets/ladder-gods-trial-transparent.png'), 'transparent Gods trial badges must be used');
assert(source.includes('width:72px;height:72px;flex:0 0 72px'), 'desktop emblems must retain square proportions');
assert(source.includes('width:60px;height:60px;flex-basis:60px'), 'mobile emblems must retain square proportions');
assert(source.includes('.ladder-tier-emblem.is-legend{background-position:100% 100%'), 'legend must use the ninth badge');
assert(html.includes('function ladderBadgeHtml(p)'), 'shared tier badge renderer missing');
assert(html.includes('<div class="guest-tier">${ladderBadgeHtml(p)}</div>'), 'guest leaderboard must show tier badges');
assert(html.includes('<div class="guest-player-mobile-badge">${ladderBadgeHtml(p)}</div>'), 'mobile guest leaderboard must show tier badges');
assert(html.includes('class="value small profile-tier-badge">${ladderBadgeHtml(l)}'), 'player profile must show tier badge');
assert(titleUtils.includes("'諸神典藏者':'assets/title-limited-gods-collector.webp'"), 'Gods Collector artwork must support its production Rare rarity');
for(const [name,file] of [['整裝待發','title-common-ready-zhulu-v2.webp'],['初次上陣','title-common-debut-zhulu-v2.webp']]){
  assert(titleUtils.includes("'"+name+"':'assets/"+file+"'"), name+' artwork missing from title catalog');
  assert(ladderRow(name).includes('<img src="'+'assets/'+file+'"'), name+' ladder rendering');
  assert(fs.existsSync(path.join(__dirname,'..','assets',file)), name+' artwork asset missing');
  assert(fs.existsSync(path.join(__dirname,'..','assets',file.replace(/\.webp$/,'.png'))), name+' PNG fallback missing');
}
for(const [name,file] of [['百戰磨練','title-milestone-100.webp'],['雙生修羅','title-milestone-200.webp'],['三途橫渡','title-milestone-300.webp'],['四神俱滅','title-milestone-400.webp'],['五嶽崩摧','title-milestone-500.webp'],['六道輪迴','title-milestone-600.webp'],['七星隕落','title-milestone-700.webp'],['八荒血帝','title-milestone-800.webp'],['九天終焉','title-milestone-900.webp'],['千古不滅','title-milestone-1000.webp'],['四強霸主','title-epic-top4-overlord.webp'],['冠軍獵人','title-epic-champion-hunter.webp'],['百日戰士','title-epic-hundred-day-warrior.webp'],['初次開局','title-rare-first-match.webp'],['資深主辦','title-rare-host-20.webp'],['賽事推手','title-rare-host-10.webp'],['競技場主','title-rare-host-30.webp'],['封測先鋒','title-limited-closed-beta.webp']]){
  assert(titleUtils.includes("'"+name+"':'assets/"+file+"'"), name+' artwork missing from title catalog');
  assert(ladderRow(name).includes('<img src="'+'assets/'+file+'"'), name+' ladder rendering');
  assert(fs.existsSync(path.join(__dirname,'..','assets',file)), name+' artwork asset missing');
  assert(fs.existsSync(path.join(__dirname,'..','assets',file.replace(/\.webp$/,'.png'))), name+' PNG fallback missing');
}
assert(source.includes('String(row&&row.seasonId||"")===String(currentSeason)'), 'recent history must be isolated to the current season');
assert(source.includes('舊賽季已封存，不會載入玩家手機'), 'history archive boundary disclosure missing');
assert(cloud.includes('fx.orderBy("createdAt","desc")'), 'history query must be ordered on the server');
assert(cloud.includes('fx.limit(200)'), 'history query must be bounded before download');
assert(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').includes('ladder-secondary-ui.js?v=14.3.15'), 'ladder asset cache-bust version must match release');

console.log('PASS ladder ranking v2 layout / season-career modes');
