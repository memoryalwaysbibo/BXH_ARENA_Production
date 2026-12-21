(function(){
// Core P1E — pure title display/classification utilities.
// Keep this module side-effect free: no DOM, Firebase, storage, or app-state access.
function titleArtworkPath(name,rarity){
  const key=String(name||'');
  const map={
    '創世者':'assets/title-eternal-creator.webp',
    '裁決者':'assets/title-eternal-adjudicator.webp',
    '審判者':'assets/title-eternal-adjudicator.webp',
    '開拓者':'assets/title-limited-pioneer.webp',
    '聖夜典藏者':'assets/title-limited-winter26.webp',
    '諸神典藏者':'assets/title-limited-gods-collector.webp',
    '諸神收藏家':'assets/title-limited-gods-collector.webp',
    'S2總冠軍':'assets/title-limited-s2-champion.webp',
    'S3總冠軍':'assets/title-limited-s3-champion.webp','一戰成名':'assets/title-limited-one-battle-fame-20261121.webp',
    '新銳獵人':'assets/title-common-rookie-hunter-v1.webp',
    '戰場熟面孔':'assets/title-rare-familiar-face-v1.webp',
    '初來乍到':'assets/title-common-first-checkin-v1.webp',
    '微光初現':'assets/title-common-online-time-1h-v1.webp',
    '星光漸明':'assets/title-common-online-time-10h-v1.webp',
    '流光刻痕':'assets/title-rare-online-time-50h-v1.webp',
    '百時星軌':'assets/title-rare-online-time-100h-v1.webp',
    '歲月銘刻':'assets/title-epic-online-time-500h-v1.webp',
    '千載流光':'assets/title-legendary-online-time-1000h-v1.webp',
    '月度獵人':'assets/title-rare-monthly-hunter-moon-phases-v2.webp',
    '七日常客':'assets/title-common-seven-day-guest-v1.webp',
    '三冠王':'assets/title-legendary-triple-crown-v3.webp',
    '二當家':'assets/title-limited-co-leader.webp',
    '三當家':'assets/title-limited-third-leader.webp',
    'BXH 工作人員':'assets/title-limited-bxh-staff.webp',
    '封測先鋒':'assets/title-limited-closed-beta.webp',
    '百戰磨練':'assets/title-milestone-100.webp',
    '雙生修羅':'assets/title-milestone-200.webp',
    '三途橫渡':'assets/title-milestone-300.webp',
    '四神俱滅':'assets/title-milestone-400.webp',
    '五嶽崩摧':'assets/title-milestone-500.webp',
    '六道輪迴':'assets/title-milestone-600.webp',
    '七星隕落':'assets/title-milestone-700.webp',
    '八荒血帝':'assets/title-milestone-800.webp',
    '九天終焉':'assets/title-milestone-900.webp',
    '千古不滅':'assets/title-milestone-1000.webp',
    '四強霸主':'assets/title-epic-top4-overlord.webp',
    '冠軍獵人':'assets/title-epic-champion-hunter.webp',
    '百日戰士':'assets/title-epic-hundred-day-warrior.webp',
    '準時回家':'assets/title-common-home-on-time-v2.webp',
    '開場即結束':'assets/title-rare-over-at-start-v2.webp',
    '誰能比我慘':'assets/title-epic-unluckiest-heartbreak-v5.webp',
    '晚點回家':'assets/title-common-home-later-v1.webp',
    '連勝之刃':'assets/title-rare-winning-blade-kai-v3.webp',
    '勢如破竹':'assets/title-epic-unstoppable-bamboo-v1.webp',
    '不敗傳說':'assets/title-legendary-undefeated-kai-v2.webp',
    'S1 賽季王者':'assets/title-legendary-season-king-s1-kai-v2.webp',
    'S1賽季王者':'assets/title-legendary-season-king-s1-kai-v2.webp',
    '初代戰士':'assets/title-epic-first-generation-warrior-v1.webp',
    '四方征戰':'assets/title-epic-four-venues-v1.webp',
    '八強逐鹿':'assets/title-rare-top8-zhulu-v1.webp',
    '初入鋒芒':'assets/title-rare-top16-first-edge-v2.webp',
    '八強壁壘':'assets/title-epic-top8-bastion-v2.webp',
    '初次開局':'assets/title-rare-first-match.webp',
    '整裝待發':'assets/title-common-ready-zhulu-v2.webp',
    '初次上陣':'assets/title-common-debut-zhulu-v2.webp',
    '對戰召集人':'assets/title-rare-host-3.webp',
    '賽事推手':'assets/title-rare-host-10.webp',
    '資深主辦':'assets/title-rare-host-20.webp',
    '競技場主':'assets/title-rare-host-30.webp'
  };
  return Object.prototype.hasOwnProperty.call(map,key)?map[key]:'';
}
function titleDisplayName(name){return name==='審判者'?'裁決者':name;}
function onlineTimeArtworkPreviewHtml(canPreview){
  if(canPreview!==true)return '';
  const titles=[['微光初現',1,'一般'],['星光漸明',10,'一般'],['流光刻痕',50,'稀有'],['百時星軌',100,'稀有'],['歲月銘刻',500,'史詩'],['千載流光',1000,'傳說']];
  const artwork=(name)=>`<img src="${titleArtworkPath(name)}" alt="${name}稱號外觀預覽" width="768" height="270" style="display:block;width:100%;height:auto;max-width:768px;object-fit:contain;" loading="lazy" decoding="async" onerror="if(this.dataset.fallback==='png'){this.style.display='none';return;}this.dataset.fallback='png';this.src=this.src.slice(0,-5)+'.png'">`;
  return `<section class="panel" data-online-time-art-preview style="margin-top:18px;">
    <div class="panel-title">新稱號外觀預覽｜6 款</div>
    <p class="hint">最高管理員外觀驗收・全部永久</p>
    <p class="hint">此區僅預覽圖片，不代表已取得稱號；取得狀態與累積進度請以下方稱號圖鑑為準。</p>
    ${titles.map(([name,hours,tier],index)=>index===0?`<div data-online-title="online_time_${hours}h"><p><b>${name}</b>・${tier}｜永久・${hours} 小時</p>${artwork(name)}</div>`:`<details data-online-title="online_time_${hours}h" style="margin-top:14px;"><summary>${name}・${tier}｜永久・${hours} 小時</summary>${artwork(name)}</details>`).join('')}
  </section>`;
}
const TITLE_TIER_LABELS=Object.freeze({common:"一般",rare:"稀有",epic:"史詩",legendary:"傳說",eternal:"永恆",unrated:"待分級"});
const TITLE_LIMITED_LABELS=Object.freeze({none:"",event:"活動限定",season:"賽季限定",identity:"身分限定",unique:"唯一限定",launch:"開服限定",beta:"封測限定",legacy:"限定（舊制）"});
function titleRarityLabel(r){return r==="limited"?"待分級":TITLE_TIER_LABELS[r]||"一般";}
function titleTierValue(t){
  if(typeof t==="string")return t==="limited"?"unrated":(TITLE_TIER_LABELS[t]?t:"common");
  const explicit=String(t&&t.rarityTier||"");
  if(TITLE_TIER_LABELS[explicit])return explicit;
  const legacy=String(t&&t.rarity||"common");
  return legacy==="limited"?"unrated":(TITLE_TIER_LABELS[legacy]?legacy:"common");
}
function titleTierClass(t){const v=titleTierValue(t);return v==="unrated"?"limited":v;}
function titleTierLabel(t){return TITLE_TIER_LABELS[titleTierValue(t)]||"一般";}
function titleLimitedTypeValue(t){
  const explicit=String(t&&t.limitedType||"");
  if(Object.prototype.hasOwnProperty.call(TITLE_LIMITED_LABELS,explicit))return explicit;
  return t&&(t.isLimited===true||String(t.rarity||"")==="limited")?"legacy":"none";
}
// Display-only limited marker: eligibility remains the five-event achievement contract.
function titleLimitedLabel(t){
  if(t&&((t.id||t.titleId)==='first_exit_5'||t.displayLimitedLabel==='限定'))return '限定';
  return TITLE_LIMITED_LABELS[titleLimitedTypeValue(t)]||"";
}
function titlePermanentLabel(t){return t&&t.isPermanent===false?"期間制":"永久持有";}
function titleClassificationText(t){const tag=titleLimitedLabel(t);return titleTierLabel(t)+(tag?"｜"+tag:"")+"｜"+titlePermanentLabel(t);}
function titleClassificationHtml(t){
  const tier=titleTierValue(t),tag=titleLimitedLabel(t);
  return '<span class="rarity-badge rarity-'+esc(titleTierClass(t))+'">'+esc(titleTierLabel(t))+'</span>'+(tag?' <span class="rarity-badge title-limit-badge">'+esc(tag)+'</span>':'');
}
function formatTitleDisplay(realName,gameId,titleName,format,enabled=true){
  const real=String(realName||"").trim()||"玩家";
  const game=String(gameId||"").trim()||real;
  if(!enabled || !titleName) return `${real}${game!==real?`（${game}）`:""}`;
  if(format==="realname_title") return `${real}（${titleName}）`;
  if(format==="nickname_title") return `${game}（${titleName}）`;
  if(format==="realname_dash_nickname_title") return `${real}－${game}（${titleName}）`;
  return `${real}${game!==real?`（${game}）`:""}・${titleName}`;
}

// Uses the catalog projection already included in engagementSnapshot; expanding is read-free.
function titleHolderHtml(t){
  if(!t||t.isHidden===true||t.isPublic===false)return '';
  const eligible=t.limitedType==='unique'||Number(t.maxRecipients)===1||['creator','season_king','custom_09d92de7-47f8-4aec-bed3-3401c7f691f4'].includes(t.id);
  if(!eligible)return '';
  const label=t.id==='custom_09d92de7-47f8-4aec-bed3-3401c7f691f4'?'現任持有人':'擁有人';
  const s=t.holderSummary;
  let value='資料核對中';
  if(s?.schemaVersion===1&&s.status==='unawarded')value='尚未授予';
  if(s?.schemaVersion===1&&s.status==='owned'&&typeof s.holder?.name==='string'&&s.holder.name.trim()&&/^[A-Za-z0-9_-]{1,128}$/.test(s.holder.uid||'')){
    value='<button type="button" class="btn btn-ghost btn-sm" data-action="card-open" data-uid="'+esc(s.holder.uid)+'">'+esc(s.holder.name)+'</button>';
  }
  return '<div class="hint title-holder-summary" style="margin-top:8px"><b>'+label+'：</b>'+value+'</div>';
}

Object.assign(window.BXHTitleUtils||(window.BXHTitleUtils={}),{titleArtworkPath,titleDisplayName,titleHolderHtml,onlineTimeArtworkPreviewHtml,TITLE_TIER_LABELS,TITLE_LIMITED_LABELS,titleRarityLabel,titleTierValue,titleTierClass,titleTierLabel,titleLimitedTypeValue,titleLimitedLabel,titlePermanentLabel,titleClassificationText,formatTitleDisplay,titleClassificationHtml});

})();
