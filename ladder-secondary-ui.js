"use strict";
(function installLadderSecondaryUI(){
  if(window.__BXH_LADDER_SECONDARY_UI__) return;
  window.__BXH_LADDER_SECONDARY_UI__=true;
  if(typeof renderLadderLeaderboardPage!=="function") return;

  var originalRenderLadderLeaderboardPage=renderLadderLeaderboardPage;
  var originalLoadLadderAdminLogs=typeof loadLadderAdminLogs==="function"?loadLadderAdminLogs:null;
  var ladderSecondaryView="ranking";
  var ladderHistorySort="date-desc";
  var ladderHistoryLoading=false;
  var ladderHistoryError="";
  var ladderHistoryScope="";
  var ladderHistoryAttempted=false;
  var ladderHistoryRows=[];
  var ladderHistoryRequest=0;
  var ladderScoreMode="season";
  var ladderVisibleCount=10;

  function ladderScoreLabel(){
    return ladderScoreMode==="career"?"生涯":"季賽";
  }

  function ladderCareerTieKey(p){
    return [
      Number(p&&p.careerPoints||0),
      Number(p&&p.championCount||0),
      Number(p&&p.runnerUpCount||0),
      Number(p&&p.thirdPlaceCount||0),
      Number(p&&p.fourthPlaceCount||0),
      Number(p&&p.seasonPoints||0)
    ].join("|");
  }

  function rankCareerRows(players){
    var rows=(Array.isArray(players)?players:[]).map(function(p){return Object.assign({},p);});
    rows.sort(function(a,b){
      return (Number(b&&b.careerPoints||0)-Number(a&&a.careerPoints||0))
        || (Number(b&&b.championCount||0)-Number(a&&a.championCount||0))
        || (Number(b&&b.runnerUpCount||0)-Number(a&&a.runnerUpCount||0))
        || (Number(b&&b.thirdPlaceCount||0)-Number(a&&a.thirdPlaceCount||0))
        || (Number(b&&b.fourthPlaceCount||0)-Number(a&&a.fourthPlaceCount||0))
        || (Number(b&&b.seasonPoints||0)-Number(a&&a.seasonPoints||0));
    });
    var lastKey=null,lastRank=0;
    rows.forEach(function(p,i){
      var key=ladderCareerTieKey(p);
      if(i===0||key!==lastKey) lastRank=i+1;
      p.__rank=lastRank;
      lastKey=key;
    });
    return rows;
  }

  function ladderActiveRankingRows(){
    var source=(typeof ladderPublicData!=="undefined"&&ladderPublicData&&Array.isArray(ladderPublicData.players))
      ?ladderPublicData.players:[];
    var eligible=source.filter(function(p){
      return ladderScoreMode==="career"
        ?Number(p&&p.careerPoints||0)>0
        :Number(p&&p.seasonPoints||0)>0;
    });
    var local=typeof ladderLocationRows==="function"?ladderLocationRows(eligible):eligible;
    return ladderScoreMode==="career"
      ?rankCareerRows(local)
      :(typeof rankLadderRows==="function"?rankLadderRows(local):local);
  }

  var ladderSearchQuery="";
  var ladderSearchOpen=false;
  var ladderSearchDraft="";
  var ladderSearchEditorKey=null;
  var ladderSearchRenderPending=false;

  function ladderSearchRows(rows,query){
    var needle=String(query||"").trim().normalize("NFKC").toLowerCase();
    if(!needle)return [];
    return rows.filter(function(p){
      return String(p.playerName||p.publicName||"").normalize("NFKC").toLowerCase().includes(needle);
    });
  }

  function ladderSearchResultsHtml(adminMode){
    if(!ladderSearchQuery.trim())return "";
    if(typeof ladderPublicLoaded!=="undefined"&&!ladderPublicLoaded)return '<p role="status">'+escLocal((typeof ladderPublicError!=="undefined"&&ladderPublicError)||"正在讀取排行榜…")+'</p>';
    var notice=typeof ladderLocationNoticeHtml==="function"?ladderLocationNoticeHtml():"";
    if(notice)return notice;
    var rows=ladderSearchRows(ladderActiveRankingRows(),ladderSearchQuery);
    var scoreKey=ladderScoreMode==="career"?"careerPoints":"seasonPoints";
    if(!rows.length)return '<p role="status">目前榜單找不到符合名稱的玩家，請確認地區及賽季／生涯選項。</p>';
    window.BXHLadderTeamDisplay?.ensure(ladderPublicData,rows);
    return '<p role="status">找到 '+rows.length+' 位玩家</p><div class="rank-scroll ladder-rank-scroll-v2"><div class="ladder-search-rank-board">'+rows.map(function(p){
      return ladderRankingRowHtml(p,adminMode,scoreKey,null);
    }).join("")+'</div></div>';
  }

  function ladderSearchPanelHtml(adminMode){
    return '<details class="panel" data-ladder-name-search '+(ladderSearchOpen?'open':'')+'><summary style="font-weight:bold;cursor:pointer">排行榜名稱搜尋</summary><div style="margin-top:14px"><div class="field"><label for="ladder-name-query">排行榜玩家名稱</label><input id="ladder-name-query" maxlength="60" placeholder="輸入完整或部分榜上名稱" value="'+escLocal(ladderSearchDraft)+'"></div><button type="button" class="btn btn-primary" data-ladder-name-submit>搜尋</button><p class="hint">搜尋目前榜單的公開名稱與排名，不受私人名片搜尋設定影響。</p><div data-ladder-name-results>'+ladderSearchResultsHtml(adminMode)+'</div></div></details>';
  }

  function submitLadderNameSearch(){
    var input=document.getElementById("ladder-name-query");
    var results=document.querySelector("[data-ladder-name-results]");
    if(!input||!results)return;
    ladderSearchDraft=input.value;
    ladderSearchQuery=input.value.trim();
    ladderSearchOpen=true;
    ladderSearchEditorKey=null;
    rerender();
  }

  function ladderTierVisual(p){
    var points=Number(p&&p.seasonPoints||0);
    var base=typeof ladderTierFromPoints==="function"?ladderTierFromPoints(points):String(p&&p.rankTier||"未定級");
    var display=typeof ladderDisplayTier==="function"?ladderDisplayTier(p):base;
    var idx=(typeof LADDER_TIER_INDEX!=="undefined"&&LADDER_TIER_INDEX[base]!=null)?Number(LADDER_TIER_INDEX[base]):0;
    var legend=display==="BXH 傳說";
    var glyphs=["—","銅","銀","金","鉑","鑽","師","宗"];
    return {base:base,display:display,index:idx,legend:legend,glyph:legend?"★":(glyphs[idx]||"—")};
  }

  function ladderTierEmblemHtml(p){
    var tier=ladderTierVisual(p);
    var files=["unranked","bronze","silver","gold","platinum","diamond","master","grandmaster","legend"];
    var asset="assets/rank-badges/rank-"+(tier.legend?"legend":files[tier.index]||files[0])+".webp";
    return '<div class="ladder-tier-display" title="'+escLocal(tier.display)+'">'+
      '<span class="ladder-tier-emblem ladder-tier-emblem-'+tier.index+(tier.legend?' is-legend':'')+'" aria-hidden="true">'+
        '<span>'+escLocal(tier.glyph)+'</span>'+
        '<img src="'+asset+'" width="72" height="72" alt="" decoding="async" loading="eager" onload="this.parentNode.classList.add(\'is-loaded\')" onerror="this.remove()">'+
      '</span>'+
      '<span class="ladder-tier-name">'+escLocal(tier.display)+'</span>'+
    '</div>';
  }

  function ladderScoreSwitchHtml(){
    return '<div class="ladder-score-switch" role="tablist" aria-label="天梯積分類型">'+
      '<button type="button" role="tab" data-ladder-score-mode="season" class="'+(ladderScoreMode==="season"?"active":"")+'" aria-selected="'+(ladderScoreMode==="season"?"true":"false")+'">賽季</button>'+
      '<button type="button" role="tab" data-ladder-score-mode="career" class="'+(ladderScoreMode==="career"?"active":"")+'" aria-selected="'+(ladderScoreMode==="career"?"true":"false")+'">生涯</button>'+
    '</div>';
  }

  // Only change the name foreground and subtle glow, never font dimensions or badge artwork.
  (function installLadderNameRankColors(){
    if(typeof document==="undefined"||typeof document.getElementById!=="function"||typeof document.createElement!=="function"||!document.head||typeof document.head.appendChild!=="function") return;
    if(document.getElementById("bxh-ladder-name-rank-colors")) return;
    var style=document.createElement("style");
    style.id="bxh-ladder-name-rank-colors";
    style.textContent=
      '.ladder-rank-row-v2 .ladder-player-link.ladder-name-rank-1{color:#f4c85e;text-shadow:0 0 5px rgba(244,200,94,.24)}'+
      '.ladder-rank-row-v2 .ladder-player-link.ladder-name-rank-2{color:#d6dfe9;text-shadow:0 0 5px rgba(214,223,233,.20)}'+
      '.ladder-rank-row-v2 .ladder-player-link.ladder-name-rank-3{color:#dca077;text-shadow:0 0 5px rgba(220,160,119,.22)}'+
      '.ladder-rank-row-v2 .ladder-player-link.ladder-name-rank-4{color:#ee7b80;text-shadow:0 0 5px rgba(238,123,128,.22)}'+
      '.ladder-rank-row-v2 .ladder-player-link.ladder-name-rank-elite{color:#84c9f0;text-shadow:none}';
    (document.head||document.documentElement).appendChild(style);
  })();

  function ladderRankingRowHtml(p,adminMode,scoreKey,myUid){
      var rank=Number(p.__rank||0);
      var topClass=rank>=1&&rank<=3?" ladder-rank-top-"+rank:"";
      var titleName=p.equippedBadge&&p.equippedBadge.name==="審判者"?"裁決者":p.equippedBadge&&p.equippedBadge.name||"";
      var titleArtMap={
        "創世者":"assets/title-eternal-creator.webp",
        "裁決者":"assets/title-eternal-adjudicator.webp",
        "審判者":"assets/title-eternal-adjudicator.webp",
        "開拓者":"assets/title-limited-pioneer.webp",
        "諸神典藏者":"assets/title-limited-gods-collector.webp",
        "諸神收藏家":"assets/title-limited-gods-collector.webp",
        "S2總冠軍":"assets/title-limited-s2-champion.webp",
        "S3總冠軍":"assets/title-limited-s3-champion.webp",'一戰成名':'assets/title-limited-one-battle-fame-20261121.webp',
        "新銳獵人":"assets/title-common-rookie-hunter-v1.webp",
        "戰場熟面孔":"assets/title-rare-familiar-face-v1.webp",
        "初來乍到":"assets/title-common-first-checkin-v1.webp",
        "微光初現":"assets/title-common-online-time-1h-v1.webp",
  "星光漸明":"assets/title-common-online-time-10h-v1.webp",
  "流光刻痕":"assets/title-rare-online-time-50h-v1.webp",
  "百時星軌":"assets/title-rare-online-time-100h-v1.webp",
  "歲月銘刻":"assets/title-epic-online-time-500h-v1.webp",
  "千載流光":"assets/title-legendary-online-time-1000h-v1.webp",
        "月度獵人":"assets/title-rare-monthly-hunter-moon-phases-v2.webp",
        "七日常客":"assets/title-common-seven-day-guest-v1.webp",
        "三冠王":"assets/title-legendary-triple-crown-v3.webp",
        "二當家":"assets/title-limited-co-leader.webp",
        "三當家":"assets/title-limited-third-leader.webp",
        "BXH 工作人員":"assets/title-limited-bxh-staff.webp",
        "封測先鋒":"assets/title-limited-closed-beta.webp",
        "百戰磨練":"assets/title-milestone-100.webp",
        "雙生修羅":"assets/title-milestone-200.webp",
        "三途橫渡":"assets/title-milestone-300.webp",
        "四神俱滅":"assets/title-milestone-400.webp",
        "五嶽崩摧":"assets/title-milestone-500.webp",
        "六道輪迴":"assets/title-milestone-600.webp",
        "七星隕落":"assets/title-milestone-700.webp",
        "八荒血帝":"assets/title-milestone-800.webp",
        "九天終焉":"assets/title-milestone-900.webp",
        "千古不滅":"assets/title-milestone-1000.webp",
        "四強霸主":"assets/title-epic-top4-overlord.webp",
        "冠軍獵人":"assets/title-epic-champion-hunter.webp",
        "百日戰士":"assets/title-epic-hundred-day-warrior.webp",
        "準時回家":"assets/title-common-home-on-time-v2.webp",
        "開場即結束":"assets/title-rare-over-at-start-v2.webp",
        "誰能比我慘":"assets/title-epic-unluckiest-heartbreak-v5.webp",
        "晚點回家":"assets/title-common-home-later-v1.webp",
        "連勝之刃":"assets/title-rare-winning-blade-kai-v3.webp",
        "勢如破竹":"assets/title-epic-unstoppable-bamboo-v1.webp",
        "不敗傳說":"assets/title-legendary-undefeated-kai-v2.webp",
        "S1 賽季王者":"assets/title-legendary-season-king-s1-kai-v2.webp",
        "S1賽季王者":"assets/title-legendary-season-king-s1-kai-v2.webp",
        "初代戰士":"assets/title-epic-first-generation-warrior-v1.webp",
    "四方征戰":"assets/title-epic-four-venues-v1.webp",
        "八強逐鹿":"assets/title-rare-top8-zhulu-v1.webp",
        "初入鋒芒":"assets/title-rare-top16-first-edge-v2.webp",
        "八強壁壘":"assets/title-epic-top8-bastion-v2.webp",
    "初次開局":"assets/title-rare-first-match.webp",
        "整裝待發":"assets/title-common-ready-zhulu-v2.webp",
        "初次上陣":"assets/title-common-debut-zhulu-v2.webp",
        "對戰召集人":"assets/title-rare-host-3.webp",
        "賽事推手":"assets/title-rare-host-10.webp",
        "資深主辦":"assets/title-rare-host-20.webp",
        "競技場主":"assets/title-rare-host-30.webp"
      };
      var art=p.equippedBadge?titleArtMap[titleName]||"":"";
      var title=p&&p.equippedBadge
        ?'<span class="title-chip rarity-'+escLocal(p.equippedBadge.rarity||"common")+(art?' title-art-chip':'')+'" title="'+escLocal(titleName)+'">'+(art?'<img src="'+art+'" alt="'+escLocal(titleName)+'" decoding="async" onerror="this.onerror=null;this.src=this.src.slice(0,-5)+String.fromCharCode(46,112,110,103)">':escLocal(titleName))+'</span>'
        :"";
      var adminActions=adminMode
        ?'<div class="ladder-rank-admin-actions">'+
          '<button class="btn btn-ghost btn-sm" data-action="ladder-player-history" data-uid="'+escLocal(p.uid||"")+'">賽季歷史</button>'+
          ((typeof isAdminTierOrAbove==="function"&&isAdminTierOrAbove())?'<button class="btn btn-ghost btn-sm" data-action="ladder-adjust-select" data-uid="'+escLocal(p.uid||"")+'">更正積分</button>':"")+
        '</div>'
        :"";
      return '<article class="ladder-rank-grid ladder-rank-row-v2'+topClass+'"'+(p.uid===myUid?' id="ladder-my-row"':'')+'>'+
        '<div class="ladder-rank-position">NO.'+rank+'</div>'+
        '<div class="ladder-player-block">'+
          '<button class="ladder-player-link'+(rank===1?' ladder-name-rank-1':rank===2?' ladder-name-rank-2':rank===3?' ladder-name-rank-3':rank===4?' ladder-name-rank-4':rank>=5&&rank<=10?' ladder-name-rank-elite':'')+'" data-action="card-open" data-uid="'+escLocal(p.uid||"")+'" title="'+escLocal(p.playerName||p.publicName||"—")+'">'+escLocal(p.playerName||p.publicName||"—")+'</button>'+
          (window.BXHLadderTeamDisplay?.lineHtml(ladderPublicData,p.uid)||"")+
          title+
        '</div>'+
        '<div class="ladder-tier-cell">'+ladderTierEmblemHtml(p)+'</div>'+
        '<div class="ladder-points-cell"><strong>'+Number(p&&p[scoreKey]||0)+'</strong><span>PT</span></div>'+
        adminActions+
      '</article>';

  }

  function ladderRankingTableHtml(adminMode){
    if(typeof ladderPublicLoaded!=="undefined"&&!ladderPublicLoaded){
      return '<div class="empty-state" role="status">'+escLocal((typeof ladderPublicError!=="undefined"&&ladderPublicError)||"正在讀取天梯資料…")+'</div>';
    }
    var rows=ladderActiveRankingRows();
    var locationNotice=typeof ladderLocationNoticeHtml==="function"?ladderLocationNoticeHtml():"";
    if(locationNotice)return locationNotice;
    var myUid=typeof firebaseUser!=="undefined"&&firebaseUser&&firebaseUser.uid;
    var myIndex=myUid?rows.findIndex(function(p){return p.uid===myUid;}):-1;
    var mine=myIndex>=0?rows[myIndex]:null;
    var scoreKey=ladderScoreMode==="career"?"careerPoints":"seasonPoints";
    var myCard=myUid?'<div class="ladder-my-rank" aria-label="我的排名">'+
      '<div class="ladder-my-rank-label">我的排名 <span>'+escLocal(ladderScoreMode==="career"?"生涯":"賽季")+'</span></div>'+
      (mine?'<div class="ladder-my-rank-content"><strong>NO.'+Number(mine.__rank||0)+'</strong><span class="ladder-my-rank-name">'+escLocal(mine.playerName||mine.publicName||"—")+'</span>'+ladderTierEmblemHtml(mine)+'<span class="ladder-my-rank-points">'+Number(mine[scoreKey]||0)+' PT</span></div>'+
        '<button type="button" class="btn btn-ghost btn-sm" data-ladder-find-me>查看榜上位置</button>':
        '<div class="ladder-my-rank-empty">尚未上榜'+(typeof ladderLocationLabel==="function"?'（'+escLocal(ladderLocationLabel())+'）':'')+'</div>')+
    '</div>':"";
    if(!rows.length){
      return myCard+ladderEmptyRankingHtml(ladderScoreMode);
    }
    window.BXHLadderTeamDisplay?.ensure(ladderPublicData,rows.slice(0,ladderVisibleCount));
    var body=rows.slice(0,ladderVisibleCount).map(function(p){return ladderRankingRowHtml(p,adminMode,scoreKey,myUid);}).join("");
    return myCard+'<div class="rank-scroll ladder-rank-scroll-v2"><div class="ladder-rank-board-v2">'+
      '<div class="ladder-rank-grid ladder-rank-head-v2"><div>排名</div><div>玩家</div><div title="位階依目前賽季積分決定">本季位階</div><div title="'+(ladderScoreMode==="career"?"生涯積分":"賽季積分")+'">積分</div></div>'+
      body+
      (rows.length>10?'<div class="ladder-rank-more">'+
        (ladderVisibleCount<rows.length?'<button type="button" class="btn btn-ghost" data-ladder-more="next">再顯示 '+Math.min(20,rows.length-ladderVisibleCount)+' 位（剩餘 '+(rows.length-ladderVisibleCount)+' 位）</button>':'')+
        (ladderVisibleCount>10?'<button type="button" class="btn btn-ghost" data-ladder-more="collapse">收合至前 10 名</button>':'')+
      '</div>':'')+
    '</div></div>';
  }

  var strokeCollator=(function(){
    try{return new Intl.Collator("zh-Hant-u-co-stroke",{sensitivity:"base",numeric:true});}
    catch(e){return new Intl.Collator("zh-TW",{sensitivity:"base",numeric:true});}
  })();

  // Scroll the real vertical scroll container and verify that the row moved.
  // iOS Safari and the app's viewport restoration can ignore scrollIntoView().
  function ladderScrollToRankRow(row,attempt){
    if(!row||!row.isConnected)return;
    var root=document.scrollingElement||document.documentElement;
    var scroller=null;
    for(var el=row.parentElement;el&&el!==document.body&&el!==document.documentElement;el=el.parentElement){
      var style=window.getComputedStyle(el);
      if(/auto|scroll|overlay/.test(style.overflowY)&&el.scrollHeight>el.clientHeight+2){
        scroller=el;break;
      }
    }
    var rect=row.getBoundingClientRect();
    var box=scroller?scroller.getBoundingClientRect():{top:0,height:window.innerHeight};
    var viewportHeight=scroller?scroller.clientHeight:window.innerHeight;
    var delta=rect.top-box.top-(viewportHeight-rect.height)/2;
    var target=(scroller?scroller.scrollTop:(window.scrollY||root.scrollTop||0))+delta;
    var max=(scroller?scroller.scrollHeight-scroller.clientHeight:root.scrollHeight-window.innerHeight);
    target=Math.max(0,Math.min(Math.max(0,max),target));
    if(scroller){
      if(typeof scroller.scrollTo==="function")scroller.scrollTo({top:target,behavior:"auto"});
      else scroller.scrollTop=target;
    }else{
      window.scrollTo({top:target,behavior:"auto"});
    }
    window.setTimeout(function(){
      if(!row.isConnected)return;
      var current=row.getBoundingClientRect();
      var bounds=scroller?scroller.getBoundingClientRect():{top:0,bottom:window.innerHeight};
      var visible=current.top>=bounds.top+4&&current.bottom<=bounds.bottom-4;
      if(visible)return;
      if(attempt<2){ladderScrollToRankRow(row,attempt+1);return;}
      console.warn("[ladder-find-me] scroll target not visible", {attempts:attempt+1,scroller:scroller&&scroller.className});
      if(typeof showToast==="function")showToast("已找到排名，但無法自動捲動，請手動向下查看");
    },120);
  }

  function rerender(){
    try{
      if(typeof renderPreservingScroll==="function") renderPreservingScroll();
      else if(typeof render==="function") render();
    }catch(e){ console.warn("[ladder-secondary] render failed",e); }
  }

  function escLocal(value){
    if(typeof esc==="function") return esc(value);
    return String(value==null?"":value).replace(/[&<>"']/g,function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }

  function deltaOf(row){
    if(row&&row.delta!=null) return Number(row.delta)||0;
    return Number(row&&row.pointsEarned||0)||0;
  }

  function sortedLogs(logs){
    var currentSeason=(typeof ladderPublicData!=="undefined"&&ladderPublicData&&ladderPublicData.control&&ladderPublicData.control.currentSeason)||"S1";
    var rows=(Array.isArray(logs)?logs:[]).filter(function(row){
      return String(row&&row.seasonId||"")===String(currentSeason);
    }).slice(0,100);
    rows.sort(function(a,b){
      if(ladderHistorySort==="points-asc") return deltaOf(a)-deltaOf(b);
      if(ladderHistorySort==="points-desc") return deltaOf(b)-deltaOf(a);
      if(ladderHistorySort==="name-asc") return strokeCollator.compare(String(a&&a.playerName||""),String(b&&b.playerName||""));
      if(ladderHistorySort==="name-desc") return strokeCollator.compare(String(b&&b.playerName||""),String(a&&a.playerName||""));
      if(ladderHistorySort==="date-asc") return Number(a&&a.createdAtMs||0)-Number(b&&b.createdAtMs||0);
      return Number(b&&b.createdAtMs||0)-Number(a&&a.createdAtMs||0);
    });
    return rows;
  }

  function historyScope(){
    var uid=typeof firebaseUser!=="undefined"&&firebaseUser&&firebaseUser.uid||"";
    var admin=typeof isAdminTierOrAbove==="function"&&isAdminTierOrAbove();
    var season=(typeof ladderPublicData!=="undefined"&&ladderPublicData&&ladderPublicData.control&&ladderPublicData.control.currentSeason)||"";
    var epoch=typeof engagementSessionEpoch!=="undefined"?engagementSessionEpoch:0;
    return {uid:uid,admin:admin,season:season,key:[uid,admin?"admin":"player",season,epoch].join("|")};
  }

  function ensureHistory(force){
    var scope=historyScope();
    if(ladderHistoryScope!==scope.key){
      ladderHistoryScope=scope.key;
      ladderHistoryRequest++;
      ladderHistoryLoading=false;
      ladderHistoryAttempted=false;
      ladderHistoryError="";
      ladderHistoryRows=[];
      if(typeof ladderAdminLogs!=="undefined") ladderAdminLogs=[];
      if(typeof ladderAdminLogsLoaded!=="undefined") ladderAdminLogsLoaded=false;
    }
    if(!scope.uid||!scope.season) return;
    if(ladderHistoryLoading) return;
    if(ladderHistoryAttempted&&!force) return;
    ladderHistoryAttempted=true;
    if(!window.cloudSync||typeof window.cloudSync.getLadderTransactions!=="function"){
      ladderHistoryError="近期積分紀錄服務尚未就緒。";
      return;
    }
    ladderHistoryLoading=true;
    ladderHistoryError="";
    var request=++ladderHistoryRequest;
    var read=Promise.resolve().then(function(){return window.cloudSync.getLadderTransactions({seasonId:scope.season});});
    if(typeof ladderReadWithTimeout==="function") read=ladderReadWithTimeout(read,10000,"ladder-history");
    read.then(function(rows){
      if(request!==ladderHistoryRequest||scope.key!==historyScope().key) return;
      ladderHistoryRows=Array.isArray(rows)?rows:[];
      if(scope.admin&&typeof ladderAdminLogs!=="undefined") ladderAdminLogs=ladderHistoryRows;
      if(typeof ladderAdminLogsLoaded!=="undefined") ladderAdminLogsLoaded=true;
    }).catch(function(error){
      if(request!==ladderHistoryRequest||scope.key!==historyScope().key) return;
      console.warn("[ladder-secondary] history load failed",error);
      ladderHistoryError=String(error&&error.code||"").includes("permission-denied")
        ?"目前無法讀取積分紀錄，請重新登入；若仍失敗，請聯絡管理員。"
        :String(error&&error.message||"").includes("history-limit-reached")
          ?"本季紀錄超過單次查詢上限，請聯絡管理員核對。"
          :"近期積分紀錄讀取失敗，請點『重新整理』再試一次。";
    }).finally(function(){
      if(request!==ladderHistoryRequest||scope.key!==historyScope().key) return;
      ladderHistoryLoading=false;
      rerender();
    });
  }

  if(originalLoadLadderAdminLogs){
    loadLadderAdminLogs=function(force){
      ensureHistory(!!force);
    };
  }

  function subnavHtml(){
    return '<nav class="ladder-secondary-nav" aria-label="天梯二階選單">'+
      '<button type="button" class="'+(ladderSecondaryView==="ranking"?"active":"")+'" data-ladder-subview="ranking" aria-pressed="'+(ladderSecondaryView==="ranking"?"true":"false")+'"><span class="ladder-secondary-icon">🏆</span><span><strong>天梯積分排行</strong><small>排名・地區・牌位</small></span></button>'+
      '<button type="button" class="'+(ladderSecondaryView==="history"?"active":"")+'" data-ladder-subview="history" aria-pressed="'+(ladderSecondaryView==="history"?"true":"false")+'"><span class="ladder-secondary-icon">◷</span><span><strong>近期積分紀錄</strong><small>異動・玩家・日期</small></span></button>'+
    '</nav>';
  }

  function option(value,label){
    return '<option value="'+value+'" '+(ladderHistorySort===value?"selected":"")+'>'+label+'</option>';
  }

  function historyTableHtml(adminMode){
    var scope=historyScope();
    adminMode=!!adminMode&&scope.admin;
    var logs=ladderHistoryRows;
    var rows=sortedLogs(logs);
    var currentSeason=(typeof ladderPublicData!=="undefined"&&ladderPublicData&&ladderPublicData.control&&ladderPublicData.control.currentSeason)||"S1";
    var actorHead=adminMode?"<th>操作人</th>":"";
    var actorCell=function(row){return adminMode?"<td>"+escLocal(row.actorName||row.actorUid||"—")+"</td>":"";};
    var body=rows.map(function(row){
      var delta=deltaOf(row);
      var type=row.type==="event"?"賽事積分":row.type==="adjustment"?"手動更正":String(row.type||"—");
      var reason=escLocal(row.reason||row.eventName||"—");
      if(row.scoring){
        reason+='<br><small>V1｜'+(Number(row.scoring.effectiveCount)||0)+' 人 ×'+(Number(row.scoring.multiplier)||0).toFixed(3)+'｜'+(Number(row.scoring.basePoints)||0)+'＋'+(Number(row.scoring.weightedBonus)||0)+' 分</small>';
      }
      return "<tr>"+
        "<td>"+(row.createdAtMs?new Date(row.createdAtMs).toLocaleString("zh-TW"):"—")+"</td>"+
        "<td>"+escLocal(row.playerName||"—")+"</td>"+
        "<td>"+escLocal(type)+"</td>"+
        '<td class="'+(delta>=0?"ladder-history-plus":"ladder-history-minus")+'">'+(delta>0?"+":"")+delta+"</td>"+
        "<td>"+escLocal(row.seasonId||"—")+"</td>"+
        "<td>"+reason+"</td>"+
        actorCell(row)+
      "</tr>";
    }).join("");

    if(!scope.uid) body='<tr><td colspan="6">登入玩家帳號後，可查看自己的積分紀錄。</td></tr>';
    else if(!scope.season) body='<tr><td colspan="'+(adminMode?7:6)+'">'+escLocal((typeof ladderPublicError!=="undefined"&&ladderPublicError)||"正在讀取賽季資訊…")+'</td></tr>';
    else if(ladderHistoryError&&!rows.length) body='<tr><td colspan="'+(adminMode?7:6)+'">紀錄尚未讀取成功，請重新整理。</td></tr>';
    else if(ladderHistoryLoading&&!rows.length) body='<tr><td colspan="'+(adminMode?7:6)+'">正在讀取近期積分紀錄…</td></tr>';
    else if(!rows.length) body='<tr><td colspan="'+(adminMode?7:6)+'">目前沒有積分紀錄</td></tr>';

    return '<section class="panel ladder-history-panel">'+
      '<div class="panel-title"><span>'+escLocal(currentSeason)+'｜近期積分紀錄</span><button type="button" class="btn btn-ghost btn-sm" data-ladder-history-refresh '+(ladderHistoryLoading?"disabled":"")+'>'+(ladderHistoryLoading?"讀取中…":"重新整理")+'</button></div>'+
      '<div class="ladder-history-toolbar"><label><span>排序方式</span><select data-ladder-history-sort aria-label="近期積分紀錄排序">'+
        option("date-desc","日期｜晚 → 早")+
        option("date-asc","日期｜早 → 晚")+
        option("points-desc","積分｜大 → 小")+
        option("points-asc","積分｜小 → 大")+
        option("name-desc","姓名筆畫｜多 → 少")+
        option("name-asc","姓名筆畫｜少 → 多")+
      '</select></label></div>'+
      (ladderHistoryError?'<div class="auth-error">'+escLocal(ladderHistoryError)+'</div>':"")+
      '<div class="rank-scroll"><table class="rank-table ladder-history-table"><thead><tr><th>時間</th><th>玩家</th><th>類型</th><th>異動</th><th>賽季</th><th>原因／賽事</th>'+actorHead+'</tr></thead><tbody>'+body+'</tbody></table></div>'+
      '<div class="hint ladder-history-note">'+(scope.admin?'管理員可查看全體紀錄。':'登入後僅顯示自己的紀錄。')+' 僅顯示 '+escLocal(currentSeason)+' 最近 100 筆；舊賽季已封存，不會載入玩家手機。</div>'+
    '</section>';
  }

  var originalLadderLeaderboardTable=typeof ladderLeaderboardTable==="function"?ladderLeaderboardTable:null;
  if(originalLadderLeaderboardTable){
    ladderLeaderboardTable=function(_rows,adminMode){
      return ladderRankingTableHtml(!!adminMode);
    };
  }

  function decorateRankingTemplate(template){
    var panel=template.content.querySelector(".ladder-ranking-panel");
    var title=panel&&panel.querySelector(".panel-title");
    if(title){
      var location=typeof ladderLocationLabel==="function"?ladderLocationLabel():"全區總榜";
      var season=(typeof ladderPublicData!=="undefined"&&ladderPublicData&&ladderPublicData.control&&ladderPublicData.control.currentSeason)||"S1";
      title.classList.add("ladder-board-title-v2");
      title.innerHTML='<span class="ladder-board-heading">'+escLocal((ladderScoreMode==="career"?"生涯積分":season+" 賽季")+"｜"+location)+'</span>'+ladderScoreSwitchHtml();
    }
  }

  renderLadderLeaderboardPage=function(adminMode){
    if(ladderSecondaryView==="history") ensureHistory(false);
    var html=originalRenderLadderLeaderboardPage(!!adminMode);
    var template=document.createElement("template");
    template.innerHTML=html;

    Array.prototype.slice.call(template.content.querySelectorAll(".panel-title")).forEach(function(title){
      if((title.textContent||"").trim()==="最近積分紀錄"){
        var panel=title.closest(".panel");
        if(panel) panel.remove();
      }
    });

    var hero=template.content.querySelector(".ladder-hero");
    if(ladderSecondaryView==="ranking"){
      decorateRankingTemplate(template);
      var oldSearch=template.content.querySelector("#player-card-query");
      var oldPanel=oldSearch&&oldSearch.closest("details");
      if(oldPanel){
        var searchTemplate=document.createElement("template");
        searchTemplate.innerHTML=ladderSearchPanelHtml(!!adminMode);
        oldPanel.replaceWith(searchTemplate.content);
      }
      var filter=template.content.querySelector(".ladder-location-filter");
      if(filter) filter.insertAdjacentHTML("afterend",subnavHtml());
      else if(hero) hero.insertAdjacentHTML("afterend",subnavHtml());
      return template.innerHTML;
    }

    var output=document.createElement("div");
    var testPanel=template.content.querySelector(".test-ladder-panel");
    if(testPanel) output.appendChild(testPanel.cloneNode(true));
    if(hero) output.appendChild(hero.cloneNode(true));
    var navTemplate=document.createElement("template");
    navTemplate.innerHTML=subnavHtml()+historyTableHtml(!!adminMode);
    output.appendChild(navTemplate.content.cloneNode(true));
    return output.innerHTML;
  };

  // Only hold background repaint while the same authenticated ranking editor
  // is focused. A real navigation, role change or modal is never held.
  function ladderEditorContext(){
    if(typeof currentRenderViewportKey!=="function"||typeof currentAuthUid!=="function")return null;
    return JSON.stringify([currentAuthUid(),currentRenderViewportKey(),typeof userProfile!=="undefined"?userProfile?.role:null,typeof userProfile!=="undefined"?userProfile?.active:null,typeof engagementSessionEpoch!=="undefined"?engagementSessionEpoch:null]);
  }
  if(typeof render==="function"){
    var originalLadderEditorRender=render;
    render=function(){
      var field=document.getElementById("ladder-name-query");
      if(field&&document.activeElement===field&&ladderSearchEditorKey&&ladderSearchEditorKey===ladderEditorContext()&&
        !(typeof pendingModal!=="undefined"&&pendingModal)&&
        !(typeof mailboxContext==="function"&&mailboxContext().open)){
        ladderSearchRenderPending=true;
        return;
      }
      ladderSearchRenderPending=false;
      return originalLadderEditorRender.apply(this,arguments);
    };
  }
  document.addEventListener("focusin",function(event){
    if(event.target?.id==="ladder-name-query")ladderSearchEditorKey=ladderEditorContext();
  },true);
  document.addEventListener("input",function(event){
    if(event.target?.id==="ladder-name-query")ladderSearchDraft=event.target.value;
  },true);
  document.addEventListener("focusout",function(event){
    if(event.target?.id!=="ladder-name-query")return;
    ladderSearchEditorKey=null;
    if(ladderSearchRenderPending)setTimeout(function(){
      if(ladderSearchRenderPending&&document.activeElement?.id!=="ladder-name-query")rerender();
    },150);
  },true);

  document.addEventListener("toggle",function(event){
    if(event.target&&event.target.matches&&event.target.matches("[data-ladder-name-search]"))ladderSearchOpen=event.target.open;
  },true);
  document.addEventListener("keydown",function(event){
    if(event.key==="Enter"&&!event.isComposing&&event.keyCode!==229&&event.target&&event.target.id==="ladder-name-query"){
      event.preventDefault();submitLadderNameSearch();
    }
  },true);
  document.addEventListener("click",function(event){
    if(event.target&&event.target.closest&&event.target.closest("[data-ladder-name-submit]")){
      event.preventDefault();event.stopPropagation();submitLadderNameSearch();
    }
  },true);

  // Capture this action before other app-level delegated handlers can stop bubbling.
  document.addEventListener("click",function(event){
    var findMe=event.target&&event.target.closest?event.target.closest("[data-ladder-find-me]"):null;
    if(findMe){
      event.preventDefault();
      event.stopPropagation();
      var uid=typeof firebaseUser!=="undefined"&&firebaseUser&&firebaseUser.uid;
      var index=uid?ladderActiveRankingRows().findIndex(function(p){return p.uid===uid;}):-1;
      if(index<0){
        console.warn("[ladder-find-me] current UID not found in active ranking", {hasUid:!!uid, scoreMode:ladderScoreMode});
        if(typeof showToast==="function")showToast("目前榜單找不到你的排名，請確認賽季與地區篩選");
        return;
      }
      var targetCount=Math.max(ladderVisibleCount,index+1);
      if(targetCount>ladderVisibleCount){
        ladderVisibleCount=targetCount;
        // Update only the ranking board. Full app rerenders reset the viewport
        // and cause an obvious flash on mobile Safari.
        var board=document.querySelector(".ladder-rank-board-v2");
        if(board){
          var template=document.createElement("template");
          var adminMode=!!board.querySelector(".ladder-rank-admin-actions");
          template.innerHTML=ladderRankingTableHtml(adminMode);
          var updated=template.content.querySelector(".ladder-rank-board-v2");
          if(updated)board.innerHTML=updated.innerHTML;
          else rerender();
        }else rerender();
      }
      // The app can restore its previous viewport after rerender(). Do not
      // treat a highlight as evidence that the row was actually scrolled into view.
      var attempts=0;
      function focusMyRank(){
        var row=document.getElementById("ladder-my-row");
        if(!row||!row.isConnected){
          if(++attempts<12){requestAnimationFrame(focusMyRank);return;}
          if(typeof showToast==="function")showToast("無法定位榜上位置，請重新整理排行榜");
          return;
        }
        // Allow the app's viewport restoration to finish before moving the
        // actual scroll container (which may not be the document on mobile).
        requestAnimationFrame(function(){
          requestAnimationFrame(function(){
            if(!row.isConnected)return;
            row.classList.add("ladder-find-me-highlight");
            window.setTimeout(function(){if(row.isConnected)row.classList.remove("ladder-find-me-highlight");},2400);
            ladderScrollToRankRow(row,0);
          });
        });
      }
      requestAnimationFrame(focusMyRank);
      return;
    }
  },true);

  document.addEventListener("click",function(event){
    var more=event.target&&event.target.closest?event.target.closest("[data-ladder-more]"):null;
    if(more){
      event.preventDefault();
      event.stopPropagation();
      ladderVisibleCount=more.getAttribute("data-ladder-more")==="collapse"?10:ladderVisibleCount+20;
      rerender();
      return;
    }
    var scoreTab=event.target&&event.target.closest?event.target.closest("[data-ladder-score-mode]"):null;
    if(scoreTab){
      event.preventDefault();
      event.stopPropagation();
      var scoreMode=scoreTab.getAttribute("data-ladder-score-mode");
      if(scoreMode!=="season"&&scoreMode!=="career") return;
      if(ladderScoreMode!==scoreMode){
        ladderScoreMode=scoreMode;
        ladderVisibleCount=10;
        rerender();
      }
      return;
    }
    var tab=event.target&&event.target.closest?event.target.closest("[data-ladder-subview]"):null;
    if(tab){
      event.preventDefault();
      event.stopPropagation();
      var next=tab.getAttribute("data-ladder-subview");
      if(next!=="ranking"&&next!=="history") return;
      ladderSecondaryView=next;
      if(next==="history") ensureHistory(false);
      rerender();
      return;
    }
    var refresh=event.target&&event.target.closest?event.target.closest("[data-ladder-history-refresh]"):null;
    if(refresh){
      event.preventDefault();
      event.stopPropagation();
      if(typeof ladderAdminLogsLoaded!=="undefined") ladderAdminLogsLoaded=false;
      ensureHistory(true);
    }
  },true);

  document.addEventListener("change",function(event){
    if(event.target&&event.target.matches&&event.target.matches("#ladder-city-filter,#ladder-region-filter")) ladderVisibleCount=10;
    var select=event.target&&event.target.matches&&event.target.matches("[data-ladder-history-sort]")?event.target:null;
    if(!select) return;
    ladderHistorySort=select.value||"date-desc";
    rerender();
  },true);

  var style=document.createElement("style");
  style.textContent=
    ".ladder-secondary-nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:14px 0;}"+
    ".ladder-secondary-nav button{min-width:0;min-height:64px;padding:10px 12px;border:1px solid rgba(217,185,92,.2);border-radius:11px;background:rgba(18,19,21,.88);color:var(--metal);display:flex;align-items:center;justify-content:center;gap:9px;text-align:left;font:inherit;}"+
    ".ladder-secondary-nav button.active{border-color:var(--gold);background:linear-gradient(145deg,rgba(217,185,92,.16),rgba(217,185,92,.05));color:var(--ivory);box-shadow:0 0 0 1px rgba(217,185,92,.08) inset;}"+
    ".ladder-secondary-nav strong{display:block;color:inherit;font-size:14px;line-height:1.25;}"+
    ".ladder-secondary-nav small{display:block;margin-top:3px;color:var(--metal);font-size:10px;white-space:nowrap;}"+
    ".ladder-secondary-icon{font-size:19px;color:var(--gold);flex:0 0 auto;}"+
    ".ladder-history-toolbar{display:flex;justify-content:flex-end;margin:2px 0 12px;}"+
    ".ladder-history-toolbar label{display:flex;align-items:center;gap:8px;color:var(--metal);font-size:12px;font-weight:700;}"+
    ".ladder-history-toolbar select{min-width:210px;min-height:40px;padding:7px 34px 7px 11px;border:1px solid rgba(217,185,92,.32);border-radius:9px;background:#17181b;color:var(--ivory);font:inherit;}"+
    ".ladder-history-plus{color:#d9b95c;font-weight:800}.ladder-history-minus{color:#ff7474;font-weight:800}.ladder-history-note{margin-top:10px;}"+
    "@media(max-width:520px){.ladder-secondary-nav{gap:7px}.ladder-secondary-nav button{min-height:58px;padding:9px 8px;gap:7px}.ladder-secondary-nav strong{font-size:13px}.ladder-secondary-nav small{font-size:9px}.ladder-secondary-icon{font-size:17px}.ladder-history-toolbar{justify-content:stretch}.ladder-history-toolbar label{width:100%;justify-content:space-between}.ladder-history-toolbar select{flex:1;min-width:0;max-width:72%;}}";
  document.head.appendChild(style);

  var rankingStyle=document.createElement("style");
  rankingStyle.textContent=
    "#ladder-name-query{box-sizing:border-box;width:100%;min-height:44px;font-size:16px;padding:10px 12px;line-height:1.4;}"+
    ".ladder-board-title-v2{width:100%;margin-bottom:12px}.ladder-board-heading{min-width:0;flex:1 1 auto;}"+
    ".ladder-score-switch{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px;flex:0 0 auto;margin:0;padding:3px;border:1px solid rgba(217,185,92,.2);border-radius:10px;background:rgba(10,11,13,.72);}"+
    ".ladder-score-switch button{min-height:34px;min-width:58px;padding:0 10px;border:0;border-radius:7px;background:transparent;color:var(--metal);font:700 12px/1 var(--font-d);letter-spacing:.5px;}"+
    ".ladder-score-switch button.active{background:linear-gradient(145deg,rgba(217,185,92,.2),rgba(217,185,92,.07));color:var(--gold);box-shadow:inset 0 0 0 1px rgba(217,185,92,.28);}"+
    "@media(max-width:520px){.ladder-board-title-v2 .ladder-board-heading,.ladder-board-title-v2 .ladder-score-switch{flex-basis:100%}.ladder-board-title-v2 .ladder-score-switch{width:100%}}"+
    ".ladder-rank-scroll-v2{max-height:none;overflow:visible;}"+
    ".ladder-rank-more{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;padding:14px 8px;border-top:1px solid rgba(217,185,92,.2)}"+
    ".ladder-rank-board-v2{width:100%;min-width:0;}"+
    ".ladder-my-rank{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:16px;row-gap:11px;padding:15px 17px;margin:0 0 13px;border:1px solid rgba(217,185,92,.4);border-radius:12px;background:linear-gradient(120deg,rgba(217,185,92,.12),rgba(11,12,16,.72));}"+
    ".ladder-my-rank-label{grid-column:1/-1;font-size:14px;font-weight:900;color:var(--gold);white-space:nowrap}.ladder-my-rank-label span{margin-left:8px;color:var(--metal);font-size:12px}"+
    ".ladder-my-rank-content{display:flex;align-items:center;min-width:0;gap:10px}.ladder-my-rank-content>strong{font:900 16px var(--font-d);color:var(--gold);white-space:nowrap}.ladder-my-rank-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:800;font-size:16px}.ladder-my-rank-content .ladder-tier-display{flex-direction:row;gap:0;flex:none}.ladder-my-rank-content .ladder-tier-emblem{width:40px;height:40px;flex-basis:40px}.ladder-my-rank-content .ladder-tier-name{display:none}.ladder-my-rank-points{white-space:nowrap;color:var(--gold);font-weight:900;font-size:16px}.ladder-my-rank-empty{grid-column:1/-1;font-size:12px;color:var(--metal)}.ladder-my-rank .btn{white-space:nowrap}"+
    "#ladder-my-row{background:rgba(217,185,92,.08);box-shadow:inset 3px 0 var(--gold)}"+
    ".ladder-find-me-highlight{outline:2px solid var(--gold);outline-offset:-2px;transition:outline-color .3s}"+
    "@media(max-width:520px){.ladder-my-rank{column-gap:8px;padding:12px 10px}.ladder-my-rank-content{gap:5px}.ladder-my-rank-content>strong,.ladder-my-rank-name,.ladder-my-rank-points{font-size:13px}.ladder-my-rank-content .ladder-tier-emblem{width:30px;height:30px;flex-basis:30px}.ladder-my-rank .btn{font-size:11px;padding:7px}}"+
    "@media(max-width:350px){.ladder-my-rank{grid-template-columns:1fr}.ladder-my-rank .btn{justify-self:end}}"+
    ".ladder-rank-grid{display:grid;grid-template-columns:64px minmax(0,1fr) 96px 78px;gap:8px;align-items:center;min-width:0;}"+
    ".ladder-rank-head-v2{padding:0 8px 9px;color:var(--metal);font-size:16px;font-weight:800;border-bottom:1px solid rgba(255,255,255,.08);text-align:center;}"+
    ".ladder-rank-head-v2>div:nth-child(2){text-align:center;}"+
    ".ladder-rank-row-v2{position:relative;padding:11px 8px;border-bottom:1px solid rgba(255,255,255,.065);min-height:58px;}"+
    ".ladder-rank-row-v2:last-child{border-bottom:0;}"+
    ".ladder-rank-position{font-family:var(--font-d);font-size:16px;font-weight:900;color:var(--gold);text-align:center;white-space:nowrap;font-variant-numeric:tabular-nums;}"+
    ".ladder-rank-top-1 .ladder-rank-position{color:#f4cf67;text-shadow:0 0 10px rgba(244,207,103,.18);}"+
    ".ladder-rank-top-2 .ladder-rank-position{color:#d8dde5;}"+
    ".ladder-rank-top-3 .ladder-rank-position{color:#d9a574;}"+
    ".ladder-player-block{min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;text-align:center;}"+
    ".ladder-player-link{display:block;width:100%;max-width:100%;padding:0;border:0;background:transparent;color:var(--ivory);font:800 17px/1.25 var(--font-d);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;}"+
    ".ladder-player-team{display:block;max-width:100%;font-size:11px;line-height:1.3;color:var(--metal);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}"+
    ".ladder-player-link:focus-visible{outline:1px solid var(--gold);outline-offset:3px;border-radius:3px;}"+
    ".ladder-player-block .title-chip{display:block;max-width:100%;margin:0 auto;padding:2px 7px;font-size:9px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}"+
    ".ladder-player-block .title-chip.title-art-chip{width:155px;max-width:100%;padding:0;border:0;aspect-ratio:3/1;overflow:visible;line-height:0;}"+
    ".ladder-tier-cell{min-width:0;display:flex;justify-content:center;}"+
    ".ladder-tier-display{min-width:0;display:flex;align-items:center;justify-content:center;gap:6px;}"+
    ".ladder-tier-emblem{--tier-color:#a9adb5;--tier-edge:#545861;position:relative;display:grid;place-items:center;width:32px;height:36px;flex:0 0 32px;clip-path:polygon(50% 0,92% 15%,86% 72%,50% 100%,14% 72%,8% 15%);background:linear-gradient(155deg,var(--tier-color),#111 72%);filter:drop-shadow(0 3px 5px rgba(0,0,0,.34));}"+
    ".ladder-tier-emblem:before{content:'';position:absolute;inset:2px;clip-path:inherit;background:linear-gradient(155deg,rgba(255,255,255,.18),rgba(0,0,0,.58));border:1px solid var(--tier-edge);}"+
    ".ladder-tier-emblem span{position:relative;z-index:1;color:var(--tier-color);font:900 11px/1 var(--font-d);text-shadow:0 1px 3px #000;}"+
    ".ladder-tier-emblem-0{--tier-color:#a9adb5;--tier-edge:#545861}.ladder-tier-emblem-1{--tier-color:#d9a574;--tier-edge:#96653c}.ladder-tier-emblem-2{--tier-color:#d8dde5;--tier-edge:#9ca3ad}.ladder-tier-emblem-3{--tier-color:#ffd85b;--tier-edge:#a98a1e}.ladder-tier-emblem-4{--tier-color:#7de5d8;--tier-edge:#3e9188}.ladder-tier-emblem-5{--tier-color:#75d7ff;--tier-edge:#3588aa}.ladder-tier-emblem-6{--tier-color:#d69cff;--tier-edge:#8254a3}.ladder-tier-emblem-7{--tier-color:#ff6d77;--tier-edge:#ad3038}.ladder-tier-emblem.is-legend{--tier-color:#f4cf67;--tier-edge:#d9b95c;filter:drop-shadow(0 0 7px rgba(217,185,92,.28));}"+
    ".ladder-tier-name{min-width:0;color:var(--ivory);font-size:11px;font-weight:800;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}"+
    ".ladder-points-cell{display:flex;align-items:baseline;justify-content:center;gap:3px;white-space:nowrap;font-variant-numeric:tabular-nums;}"+
    ".ladder-points-cell strong{font-family:var(--font-d);font-size:13px;color:var(--gold);}"+
    ".ladder-points-cell span{font-size:9px;color:var(--metal);}"+
    ".ladder-rank-admin-actions{grid-column:1/-1;display:flex;justify-content:flex-end;gap:6px;padding-top:7px;margin-top:1px;border-top:1px dashed rgba(255,255,255,.055);}"+
    "@media(max-width:430px){.ladder-rank-grid{grid-template-columns:54px minmax(0,1fr) 78px 64px;gap:6px}.ladder-rank-head-v2{padding-left:3px;padding-right:3px;font-size:15px}.ladder-rank-row-v2{padding:9px 3px;min-height:54px}.ladder-rank-position{font-size:14px}.ladder-player-link{font-size:15px}.ladder-tier-display{gap:4px}.ladder-tier-emblem{width:28px;height:32px;flex-basis:28px}.ladder-tier-emblem span{font-size:10px}.ladder-tier-name{font-size:10px}.ladder-points-cell strong{font-size:12px}.ladder-points-cell span{font-size:8px}.ladder-rank-admin-actions{justify-content:stretch}.ladder-rank-admin-actions .btn{flex:1;min-width:0;}}"+
    ".ladder-tier-display{flex-direction:column;gap:2px}.ladder-rank-row-v2{min-height:98px}"+
    ".ladder-tier-emblem{width:72px;height:72px;flex:0 0 72px;clip-path:none;background-image:url('assets/ladder-gods-trial-transparent.png');background-size:300% 300%;background-repeat:no-repeat;filter:none}"+
    ".ladder-tier-emblem:before,.ladder-tier-emblem span{display:none}"+
    ".ladder-tier-emblem-0{background-position:0% 0%}.ladder-tier-emblem-1{background-position:50% 0%}.ladder-tier-emblem-2{background-position:100% 0%}"+
    ".ladder-tier-emblem-3{background-position:0% 50%}.ladder-tier-emblem-4{background-position:50% 50%}.ladder-tier-emblem-5{background-position:100% 50%}"+
    ".ladder-tier-emblem-6{background-position:0% 100%}.ladder-tier-emblem-7{background-position:50% 100%}.ladder-tier-emblem.is-legend{background-position:100% 100%;filter:none}"+
    "@media(max-width:430px){.ladder-rank-row-v2{min-height:88px}.ladder-tier-emblem{width:60px;height:60px;flex-basis:60px}.ladder-tier-name{font-size:10px}}"+
    ".ladder-tier-emblem{background-image:none!important;display:grid;place-items:center;overflow:hidden;clip-path:none;border-radius:12px;background-color:rgba(217,185,92,.1)}"+
    ".ladder-tier-emblem:before{display:none}.ladder-tier-emblem>span{display:block;font-size:13px}"+
    ".ladder-tier-emblem.is-loaded{background-color:transparent}.ladder-tier-emblem.is-loaded>span{display:none}"+
    ".ladder-tier-emblem>img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}";
  document.head.appendChild(rankingStyle);
})();
