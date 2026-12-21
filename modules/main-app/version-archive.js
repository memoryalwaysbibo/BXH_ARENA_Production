const VERSION_HISTORY = [
  {version:"v14.3.42",date:"2026/10/29",timezone:"Asia/Taipei",title:"候補抽選設定鎖定提示",updateLevel:"patch",added:[],changed:["候補抽選管理中的報名名額與時間顯示停用原因","停用抽選期間不可變更的報到規則按鈕","抽選尚未完成時，停用房間設定儲存與發布並顯示原因"],fixed:["避免抽選進行中仍能點擊儲存，直到送出才被雲端拒絕"],publicSummary:"抽選管理中的設定清楚顯示鎖定原因，完成抽選後恢復基本資料儲存。"},
  {version:"v14.3.41",date:"2026/10/29",timezone:"Asia/Taipei",title:"移除樹狀圖重新抽籤",updateLevel:"patch",added:[],changed:["樹狀圖移除重新抽籤入口與事件處理，避免查看配對時直接重抽"],fixed:[],publicSummary:"移除樹狀圖的重新抽籤功能。"},
  {version:"v14.3.40",date:"2026/10/29",timezone:"Asia/Taipei",title:"抽籤單次操作自動確認",updateLevel:"patch",added:[],changed:["抽籤遇到暫時讀取或寫入失敗時，自動有限次重試同一份配對","雲端配對核對短暫未一致時持續等待，不要求再次點擊上傳"],fixed:["首次提交過早顯示失敗，需手動再次上傳才能完成"],publicSummary:"抽籤自動完成暫時失敗重試與雲端確認。"},
  {version:"v14.3.39",date:"2026/10/29",timezone:"Asia/Taipei",title:"抽籤上傳等待提示",updateLevel:"patch",added:[],changed:["抽籤自動顯示資料上傳中與進度提示至少兩秒，完成後自動顯示成功或失敗"],fixed:[],publicSummary:"抽籤後清楚提示等待，無須手動確認上傳。"},
  {version:"v14.3.38",date:"2026/10/28",timezone:"Asia/Taipei",title:"抽籤上傳流程簡化",updateLevel:"patch",added:[],changed:["抽籤顯示上傳中、上傳成功或上傳失敗；失敗只保留單一重試操作","重試沿用原配對，雲端版本衝突時自動同步最新資料"],fixed:[],publicSummary:"簡化抽籤上傳與重試流程。"},
  {version:"v14.3.37",date:"2026/10/28",timezone:"Asia/Taipei",title:"商城與人工轉帳訂單基礎",updateLevel:"feature",added:["商城分類、商品照片與說明頁面","個人選單新增我的訂單","最高管理員新增商品、訂單與收款對帳管理"],changed:["付款確認與商品交付分開記錄，保留重試與退款紀錄"],fixed:[],security:["購買資格與確認收款由後端核實；商城初期維持未開放購買"],publicSummary:"商城基礎介面上線；商品及付款尚未開放。"},
  {version:"v14.3.34",date:"2026/10/20",timezone:"Asia/Taipei",title:"個人歷史整合與獵人執照 2.1",updateLevel:"minor",added:["個人總覽整合獵人旅程、正式戰績與可展開的生涯賽事紀錄","獵人執照 2.1 採最近 20 場有效對戰，顯示目前階級與歷史回算最高階級"],changed:["我的賽程集中顯示參賽中資訊；個人資料頁作為歷史查閱入口","已核對的測試賽獨立保留，從正式戰績與執照計算排除"],fixed:["讀取失敗可重試，部分資料缺失時暫停階級判定","手機里程碑縮排及長賽事名稱旁的展開提示"],security:[],publicSummary:"個人歷史集中查閱；生涯最高標示為歷史回算，永久授階將另行接入。"},
  {version:"v14.3.32",date:"2026/10/07",timezone:"Asia/Taipei",title:"玩家房間名單同步修復",updateLevel:"patch",added:[],changed:["快速報名名單由伺服器同步並保留報到資料"],fixed:["一般玩家房主可即時收到正備取名單，並可手動重試同步","離開房間或切換帳號時停止舊名單讀取，避免舊結果覆蓋目前畫面"],security:[]},
  {version:"v14.3.31",date:"2026/10/06",timezone:"Asia/Taipei",title:"玩家房間快速報名",updateLevel:"patch",added:["玩家一般房間可勾選立即開放報名，人數上限留空即不限人數"],changed:["報名時間與備取移至進階選填設定；已填人數上限包含參賽中的房主與現場選手","本人與兒童代報名共用快速報名規則，未填取消期限時可於開賽前取消"],fixed:["設定儲存等待雲端確認，失敗不套用報名變更，完成後可再次儲存"],security:[]},
  {version:"v14.3.23",date:"2026/10/04",timezone:"Asia/Taipei",title:"團體隊長與裁判介面完全分流",updateLevel:"patch",added:[],changed:["裁判台只顯示雙方排陣檢視、公開、退回與計分操作","玩家端僅隊長顯示本隊排陣選單"],fixed:["修正同時具有隊長與裁判身分時，裁判台仍出現本隊排陣提交表單，造成模式看似顛倒"],security:[]},
  {version:"v14.3.22",date:"2026/10/04",timezone:"Asia/Taipei",title:"團體賽模式分流與即時戰況",updateLevel:"minor",added:["團體賽新增隊伍樹狀總覽與即時戰況切換","公開觀賽訂閱團體生命、目前出場者與判定紀錄"],changed:["玩家模式只顯示觀賽資訊與隊長本隊排陣；裁判模式集中排陣公開與計分操作","團體裁判台不再與玩家對戰表共用同一畫面"],fixed:["修正團體賽缺少樹狀圖","修正其他裝置必須手動刷新才能看到最新生命與判定"],security:["公開即時資料只包含已公開排陣與比賽狀態，不開放寫入"]},
  {version:"v14.3.21",date:"2026/10/04",timezone:"Asia/Taipei",title:"團體戰按鍵式判定",updateLevel:"patch",added:["左右隊伍各自提供轉停、爆裂、擊飛、極限四種直接判定按鈕","團體賽操作失敗時保留後端原因代碼供現場排錯"],changed:["移除勝方與判定下拉選單，改為單次按鍵操作"],fixed:["修正 Callable 錯誤細節在前端封裝時遺失，導致所有異常只顯示泛用訊息"],security:[]},
  {version:"v14.3.20",date:"2026/10/04",timezone:"Asia/Taipei",title:"團體戰雙命計分板補完",updateLevel:"patch",added:["排陣公開後立即顯示雙方上場選手、剩餘生命與最近判定"],changed:["團體戰計分控制改為手機友善雙欄計分板","已公開的團體比分可供觀賽者同步查看"],fixed:["修正第一筆判定前計分狀態為空而只顯示勝方與判定選單","團體賽後端錯誤改顯示裁判可理解的中文訊息"],security:[]},
  {version:"v14.3.19",date:"2026/10/04",timezone:"Asia/Taipei",title:"iPhone Google 綁定 redirect 備援",updateLevel:"patch",added:["iPhone／PWA 封鎖彈出視窗時改用整頁 Google redirect"],changed:["redirect 返回後重新核對原帳號 UID、資格與 Google 信箱"],fixed:["修復 auth/popup-blocked 讓 Google 帳號無法綁定"],security:[]},
  {version:"v14.3.18",date:"2026/10/04",timezone:"Asia/Taipei",title:"玩家登入按鈕文案修復",updateLevel:"patch",added:[],changed:["登入驗證期間明確顯示狀態並停用登入按鈕"],fixed:["修復玩家登入畫面的登入按鈕文字因 HTML 屬性插值錯位而消失"],security:[]},
  {version:"v14.3.17",date:"2026/10/03",timezone:"Asia/Taipei",title:"雙敗來源圖與名次修正",updateLevel:"patch",added:["通用敗部 dead-source 傳遞與勝敗部交錯場序","雙敗季軍、殿軍自動結算"],changed:["真人對戰一律保留人工輸入比分","勝部冠軍一勝奪冠、敗部冠軍需連勝兩場"],fixed:["修復非滿編雙敗賽事的敗部永久空缺卡死","修復雙敗制無法產生季軍與殿軍"],security:[]},
  {version:"v14.3.16",date:"2026/10/03",timezone:"Asia/Taipei",title:"C6BATA 敗部單房救援",updateLevel:"patch",added:["BXH-C6BATA 專用 source graph Dry Run 與救援交易"],changed:["敗部結構性空缺可安全旁路到下一場","形成真人對戰後停止，保留人工輸入比分"],fixed:["修復 C6BATA 敗部因永久空缺來源而卡死"],environment:"Production",deployStatus:"C6BATA room rescue",firebaseImpact:"單房交易只填參賽槽位；不修改比分、winnerId、loserId 或已完成場次",securityRulesImpact:"無",permissionImpact:"僅 Super Admin",publicSummary:"C6BATA 的結構性空缺可旁路；真人對戰仍由管理員依紀錄輸入比分。"},
  {version:"v14.3.15",date:"2026/10/01",timezone:"Asia/Taipei",title:"天梯歷史紀錄防當機與賽季隔離",updateLevel:"patch",added:[],changed:["近期積分紀錄只顯示目前 S1 並限制最新 100 筆","Firestore 直接依時間索引只下載最新 200 筆，不再把完整歷史集合載入手機"],fixed:["修復玩家點進歷史資料時因全量下載造成手機凍結或頁面被關閉","S0 歷史保持封存，不再混入 S1 近期紀錄"],environment:"Production",deployStatus:"Ladder history stability hotfix",firebaseImpact:"唯讀查詢最佳化；無刪除、無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"天梯歷史頁改為輕量化讀取目前賽季，避免手機當機。"},
  {version:"v14.3.14",date:"2026/10/01",timezone:"Asia/Taipei",title:"復原獵人檔案歷史生涯資料",updateLevel:"patch",added:[],changed:["獵人執照、生涯統計、能力分析與對戰紀錄重新納入既有可信歷史對戰"],fixed:["修復正式啟動截止條件將歷史獵人資料隱藏後顯示 LV.1、0 XP、0 場的問題"],environment:"Production",deployStatus:"Historical Hunter profile restored",firebaseImpact:"無刪除、無重建；沿用既有可信賽事與報名來源",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"獵人檔案保留既有生涯資料，正式上線後的新對戰會繼續累加。"},
  {version:"v14.3.0",date:"2026/09/27",timezone:"Asia/Taipei",title:"工作人員（活動）權限",updateLevel:"major",added:["活動主辦可依單一活動邀請工作人員（活動）","站內信接受或拒絕邀請","活動協助、報到、裁判與主裁職務","活動裁判可納入 Court 分配"],changed:["活動主辦與活動工作人員均不可刪除已保存的活動或房間","活動主辦授權失效時，其活動工作人員同步失去操作權限"],fixed:["活動工作人員與 BXH 正規工作人員權限來源完全分離","撤銷權限只停用操作，不刪除活動、房間或歷史資料"],environment:"Production / HTML + Firebase",deployStatus:"Frontend event staff workspace",firebaseImpact:"需搭配 eventStaffService 與 Firestore Rules v13.40.4",securityRulesImpact:"新增活動範圍授權與父權限連動驗證",permissionImpact:"新增工作人員（活動）",publicSummary:"活動主辦現在可為個別活動邀請工作人員，受邀者確認後才取得該活動權限。"},
  {version:"v14.2.40",date:"2026/09/26",timezone:"Asia/Taipei",title:"賽事抽獎多品項",updateLevel:"minor",added:["抽獎與維護可新增最多 20 個獎品品項","每個品項可獨立設定中獎人數","多品項抽獎結果依品項分組顯示"],changed:["同一次多品項抽獎不重複得獎","棄領補抽沿用原品項"],fixed:["補足原本只能設定單一獎品的限制"],environment:"Production / HTML + Firebase",deployStatus:"Frontend multi-prize raffle UI",firebaseImpact:"需搭配 Tournament Operations multi-prize backend",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"賽事抽獎可一次建立多個獎品品項，並為每項設定獨立數量。"},
  {version:"v14.2.38",date:"2026/09/26",timezone:"Asia/Taipei",title:"裁判台當局失誤判定",updateLevel:"minor",added:["正常判定模式左右選手各新增失誤按鈕，顯示當局 0/2、1/2 狀態","同一位選手當局第 2 次失誤時，系統自動讓對手 +1 分並記錄為對手失誤得分"],changed:["任何正常得分成立後自動開始新一局並清除雙方當局失誤","撤銷上一筆可先撤銷尚未形成得分的失誤；若撤銷失誤判分，會恢復判分前的失誤狀態","本局重賽、選手晉級替換與安全比分重設都會清空當局失誤"],fixed:[],environment:"Production / HTML + Firebase",deployStatus:"Frontend referee two-fault scoring rule",firebaseImpact:"賽事 match JSON 新增 faultActions 暫存欄位；第二次失誤仍寫入既有 log/score 結構",securityRulesImpact:"無",permissionImpact:"沿用既有裁判台／桌次權限",publicSummary:"裁判台新增失誤判定：同一局失誤兩次，對手自動獲得 1 分。"},
  {version:"v14.2.37",date:"2026/09/26",timezone:"Asia/Taipei",title:"Header Logo 快速重新整理",updateLevel:"patch",added:["固定 Header 左上 BXH Logo 改為重新整理按鈕"],changed:["點擊 Logo 會以 cache-bust 重新載入目前頁面並重新建立雲端同步，完成後顯示已讀取最新資訊","所有共用 Header 的 Logo 採相同操作與無障礙標籤"],fixed:[],environment:"Production / HTML + Firebase",deployStatus:"Frontend header refresh control",firebaseImpact:"無資料結構變更；重新載入後沿用既有 Firebase session 與訂閱流程",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"左上 BXH Logo 現在可以直接重新整理頁面並讀取最新資訊。"},
  {version:"v14.2.36",date:"2026/09/26",timezone:"Asia/Taipei",title:"裁判台計分介面 V2｜黑金強化版",updateLevel:"minor",added:["裁判台正常計分模式新增黑金主戰卡視覺、得分鍵圖示、主控交換鍵與結果操作分層"],changed:["場次狀態改為精簡控制台","雙方選手卡、姓名與分數重新建立視覺層級","四種得分鍵改為單欄大觸控鍵並保留既有文字與分值","最新得分改膠囊紀錄，撤銷獨立成整列操作","本局重賽降為副操作，確認比賽結果升為金色主 CTA","四台桌面 compact 模式維持既有密度規格"],fixed:[],environment:"Production / HTML + Firebase",deployStatus:"Frontend referee score panel V2",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"裁判台正常計分介面升級為黑金主控台風格；操作流程與計分邏輯不變。"},
  {version:"v14.2.35",date:"2026/09/26",timezone:"Asia/Taipei",title:"工作人員指派專用雲端同步",updateLevel:"patch",added:["工作人員指派改用專用 Firestore transaction，僅更新 assignedStaffUids 與私人賽事狀態"],changed:["指派操作會等待伺服器讀回驗證成功後才顯示完成","保留既有裁判台必要 UID，避免工作人員名單更新誤移除裁判權限","權限拒絕與真正網路異常分流顯示，不再把單次寫入失敗一律標成 LINK ERROR"],fixed:["修正每次指派工作人員後 BXH LIVE LINK 誤顯示雲端連線異常，但重新整理後資料其實已存在的假斷線現象","修正舊流程未 await saveState()，畫面先顯示成功但雲端仍在背景寫入的時序問題"],environment:"Production / HTML + Firebase",deployStatus:"Frontend staff assignment sync hotfix",firebaseImpact:"無新增集合；沿用 tournaments.assignedStaffUids，改為專用 transaction",securityRulesImpact:"無；沿用既有 admin update 規則",permissionImpact:"無擴權；仍限 admin／super_admin 執行工作人員指派",publicSummary:"工作人員指派改成獨立原子同步並等待雲端確認；單次指派不再讓整個 LIVE LINK 誤判斷線。"},
  {version:"v14.2.34",date:"2026/09/26",timezone:"Asia/Taipei",title:"裁判台下一場 fallback 補完",updateLevel:"patch",added:[],changed:["上方精簡下一場卡補齊雙方已確定、等待晉級、等待安排、本台完成四種狀態","下一場只有一位選手確定時顯示已知選手 VS 待定，通知按鈕維持停用"],fixed:["修正 active scoring 移除底部重複卡後，下一場尚未完全產生時整段資訊消失"],environment:"Production / HTML + Firebase",deployStatus:"Frontend referee next-match fallback fix",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"裁判台下一場資訊不再因等待晉級而消失；未確定時會顯示待定狀態。"},
  {version:"v14.2.33",date:"2026/09/26",timezone:"Asia/Taipei",title:"裁判台下一場精簡整合",updateLevel:"patch",added:[],changed:["下一場改為裁判叫號區內的精簡雙列資訊，場次、人名、通知狀態與通知準備集中在同一視線區","移除正常計分與簡易判定底部重複的下一場卡片","更新 court-call-ui 資源版本，避免 iPhone／PWA 沿用舊快取"],fixed:["修正新版裁判叫號 UI 已部署但行動裝置仍可能載入舊 court-call-ui.js 的快取問題"],environment:"Production / HTML + Firebase",deployStatus:"Frontend referee compact next-match + cache bust",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"裁判台下一場資訊集中到上方叫號區，不再上下重複，並強制更新行動端 JS 資源。"},
  {"version":"v14.2.32","date":"2026/09/26","timezone":"Asia/Taipei","title":"AI 工作人員第二層權限修復","updateLevel":"patch","added":[],"changed":["AI 協助建立相關操作在全域權限分派器中改依 AI 專屬角色 Gate 判斷"],"fixed":["修正工作人員雖看得到 AI 協助建立按鈕，點擊後仍被 ADMIN_TIER_ONLY_ACTIONS 擋下並顯示無權限"],"environment":"Production","firebaseImpact":"無","securityRulesImpact":"無","permissionImpact":"僅 AI 協助建立 action 對有效 staff 放行；其他 admin-tier 操作維持原權限","publicSummary":"工作人員現在可真正開啟並操作 AI 協助建立，不再被第二層前端權限阻擋。"},
  {"version":"v14.2.31","date":"2026/09/26","timezone":"Asia/Taipei","title":"AI 協助建立開放管理員與工作人員","updateLevel":"patch","added":["有效的管理員與工作人員可使用 AI 文案與海報協助建立"],"changed":["移除 Restricted Beta 的 admin 白名單限制；staff 正式納入 AI 開房權限","AI 仍只產生草稿，必須由房主審核後自行儲存／發布"],"fixed":["修正後端已開放 admin／staff、但正式前端仍以舊 Beta Gate 阻擋的權限不一致"],"environment":"Production","firebaseImpact":"後端 Functions PR #38 已合併；前端權限與後端對齊","securityRulesImpact":"無","permissionImpact":"有效 super_admin、admin、staff 可用；player／guest／test／frozen／disabled／deleted 不可用","publicSummary":"管理員與工作人員現在可使用 AI 協助建立賽事。"},
  {"version":"v14.2.30","date":"2026/09/26","timezone":"Asia/Taipei","title":"心情小棧共鳴與單層回覆","updateLevel":"minor","added":["每則心情新增愛心共鳴，可再次點擊取消","新增單層展開回覆與回覆數量"],"changed":["留言與回覆管理操作收進省空間的 ⋯ 選單","回覆跟隨主留言 24 小時生命週期，且不進入上方跑馬燈"],"fixed":[],"environment":"Production / HTML + Firebase","deployStatus":"Frontend ready after moodStation backend","firebaseImpact":"沿用 moodStationMessages；新增 heart/reply 欄位，由 Callable 管理","securityRulesImpact":"無；不新增 client-side Firestore 寫入","permissionImpact":"登入玩家可共鳴／回覆；本人與管理員可移除","publicSummary":"心情小棧加入 ❤️ 共鳴與 💬 單層回覆，手機版維持精簡。"},

  {"version":"v14.2.29","date":"2026/09/25","timezone":"Asia/Taipei","title":"家庭代報名報到狀態同步修復","updateLevel":"patch","added":["新增家庭代報名同步回歸測試，涵蓋 registrationId 變更、同家長多名子女與取消其中一名子女"],"changed":["家庭代報名名單同步改以 familyPlayerId 優先辨識同一位子女；一般玩家再以 registrationId／guardian UID 相容比對","線上名單同步只更新報名身分資料，不再因 registrationId 重建而把既有現場報到狀態改回未報到"],"fixed":["修正子女帳號完成報到後，管理端自動同步或產生對戰表前同步時可能重新變成未報到","修正同一家長有多位子女時，已取消的子女可能因共用 guardian UID 而殘留在 roster"],"environment":"Production / HTML + Firebase","deployStatus":"Frontend family roster identity hotfix","firebaseImpact":"無資料結構變更；沿用既有 registrations 與 players.checkedIn","securityRulesImpact":"無","permissionImpact":"無","publicSummary":"家庭代報名改用穩定的子女身分比對；已報到狀態不會再被線上名單同步洗回未報到。"},

  {"version":"v14.2.28","date":"2026/09/25","timezone":"Asia/Taipei","title":"P7.14 大廳海報縮圖","updateLevel":"minor","added":["海報解析草稿可選擇發布後於大廳卡片顯示縮圖","僅發布成功後透過房主授權上傳壓縮縮圖"],"changed":["大廳卡片有封面時顯示海報小圖，無封面時維持原版"],"fixed":[],"environment":"Production / Restricted Beta","firebaseImpact":"房間私有 coverPath 與公開 coverUrl；Storage room-covers","securityRulesImpact":"無；只由受權限限制的 Callable 寫入","permissionImpact":"僅原房主與 AI 開房 Beta 管理員可上傳","publicSummary":"上傳海報解析後，房主可讓大廳卡片展示海報縮圖。"},
  {"version": "v14.2.27", "date": "2026/09/25", "timezone": "Asia/Taipei", "title": "P7.13.1 海報校對與錯誤定位", "updateLevel": "patch", "added": ["回去檢查直接定位與標示第一個缺漏欄位；每項問題可個別前往修正", "混合文字拆出報名時間與管道，缺日期須房主確認", "北京場地名稱疑似錯字提供未勾選的校正建議"], "changed": ["賽事報到、開賽及報名設定支援每分鐘，不再將 21:10 捨棄或取整"], "fixed": ["空白報到時間不再被選擇器補成午夜 00:00"], "environment": "Production / Restricted Beta", "firebaseImpact": "無資料遷移", "securityRulesImpact": "無", "permissionImpact": "沿用既有權限", "publicSummary": "海報時間可精確到分鐘；缺漏欄位直接定位，報名與報到維持分開。"},
  {"version":"v14.2.26","date":"2026/09/25","timezone":"Asia/Taipei","title":"P7.13 海報輔助開房","updateLevel":"minor","added":["AI 協助建立可上傳 JPG／PNG 海報並加上補充文案","海報辨識文字、獎品與警告保留於預覽；僅套入草稿"],"changed":["來源更換、取消或切換帳號／房間時捨棄過期回應","保留公版勾選與房主人工審核"],"fixed":["海報來源警告持續出現在審核閘門，不因關閉預覽而遺失"],"environment":"Production / Restricted Beta","deployStatus":"P7.13 frontend integration","firebaseImpact":"沿用獨立海報解析 Callable；無資料遷移","securityRulesImpact":"無","permissionImpact":"沿用 Restricted Beta 白名單","publicSummary":"上傳海報即可擷取活動資訊、套入原有草稿；房主確認後才儲存或發布。"},
  {"version":"v14.2.25","date":"2026/09/25","timezone":"Asia/Taipei","title":"P7.12.1 導航防呆與複製地址","updateLevel":"patch","added":["導航視窗新增完整地址與複製地址","多個地圖連結需房主確認，不自動選擇"],"changed":["Google 保留主辦提供的連結；Apple 僅依地址建立路線","只有店名時不推測目的地；導航視窗獨立於資訊卡，避免手機裁切"],"fixed":["修正清空場地後舊地址回填","修正僅填地址時被存成店名","加強 Maps URL 主機、路徑與安全格式檢查"],"environment":"Production / Event Info V2","deployStatus":"P7.12.1 navigation hardening","firebaseImpact":"沿用 eventInfo.venue；無資料移轉或新增集合","securityRulesImpact":"無","permissionImpact":"無","publicSummary":"場地導航可查看並複製完整地址；清空地址不再恢復舊值，缺地址不會自動導航到同名店家。"},
  {version:"v14.2.24",date:"2026/09/25",timezone:"Asia/Taipei",title:"P7.12 結構化場地與雙地圖導航",updateLevel:"minor",added:["賽事設定將活動地點拆分為場地／店家名稱、活動地址、Google Maps 連結與導航開關","玩家賽事詳情的地址旁新增小型「🧭 導航」選單，可開啟 Google Maps 或 Apple 地圖","AI 開房會從原始文案自動辨識 maps.app.goo.gl／Google Maps 連結並帶入場地草稿","即使沒有 Google Maps 連結，只要有地址也能自動產生 Google／Apple 導航"],changed:["舊版 meta.location 仍由場地名稱＋地址自動產生，維持歷史紀錄、搜尋、賽事列表與舊功能相容","公開 eventInfo 僅白名單輸出場地名稱、地址、合法 Google Maps URL 與導航開關"],fixed:[],environment:"Production / Event Info V2",deployStatus:"Frontend venue/navigation layer",firebaseImpact:"沿用 eventInfo.venue；無新增 collection",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"賽事場地改為結構化資料，玩家可直接從地址旁選擇 Google Maps 或 Apple 地圖導航。"},
  {version:"v14.2.23",date:"2026/09/25",timezone:"Asia/Taipei",title:"P7.11C AI 智慧修正建議",updateLevel:"minor",added:["AI 草稿套用後新增「AI 智慧修正建議」卡片，可逐項勾選並一鍵確認套用","建議明確區分「原文資訊」與「系統建議」，避免把推算值偽裝成原始活動內容","可補開始報到、需要報到、開賽時間、報名開放／截止、正取名額與報名費","原文缺少報到開始時間但已有開賽時間時，可建議開賽前 30 分鐘開始報到；原文缺少開賽時間但有報到結束時間時，可建議以報到結束作為開賽時間"],changed:["所有系統推算值都必須由房主勾選並按「確認並套用」才會進入草稿","套用建議後會重新執行 AI 審核閘門，不直接儲存或發布"],fixed:[],environment:"Production / AI Create Restricted Beta",deployStatus:"Frontend suggestion layer",firebaseImpact:"無新增資料集合或 Rules 變更",securityRulesImpact:"無",permissionImpact:"沿用 AI Create Restricted Beta 權限",publicSummary:"AI 開房現在不只指出缺漏，也能提出可確認的一鍵修正方案；推算值會清楚標示，不會自行修改房間。"},
  {version:"v14.2.22",date:"2026/09/25",timezone:"Asia/Taipei",title:"P7.11B BXH 賽事公版 CMS",updateLevel:"minor",added:["賽事設定新增「套用 BXH 賽事公版」勾選，官方新房間預設勾選","公版包含比賽規則、注意事項、BXH 賽事／法律定位，並保存每場賽事的版本快照","最高管理員可直接在 ARENA 編輯並發布新版公版；一般管理員只能套用／取消套用","公開賽事詳情新增公版版本與三個可展開內容區塊"],changed:["公版更新不會回寫已發布賽事；歷史房間固定使用當時 snapshot","公開鏡像只輸出 eventInfo.standardTemplate 的安全白名單，不公開 AI source 或其他私人 Event Info V2 欄位"],fixed:[],environment:"Production / Event Info V2",deployStatus:"Frontend + eventTemplateService",firebaseImpact:"新增 server-managed systemSettings/bxhEventTemplate 與 eventTemplateAudit；房間私有 state 保存 standardTemplate snapshot",securityRulesImpact:"無；公版寫入僅透過 Admin SDK Callable",permissionImpact:"super_admin 可修改公版；admin 僅能選擇是否套用",publicSummary:"BXH 賽事可直接套用統一公版；公版本體只有最高管理員能修改，每場活動會保留當時版本。"},
  {version:"v14.2.21",date:"2026/09/24",timezone:"Asia/Taipei",title:"P7.11A Event Info V2 底層骨架",updateLevel:"patch",added:["新增 bxh.event-info.v2 結構化賽事資訊影子模型：basic／schedule／venue／registration／prizes／content／standardTemplate／source","新增 Legacy Adapter，可將既有 state.meta 安全同步至 Event Info V2，並預留 V2 回寫既有 meta 的顯式轉接器"],changed:["現階段 legacy state.meta 仍為唯一執行期權威；Event Info V2 僅在儲存快照前同步，不改變既有比賽、報名、裁判、天梯與玩家顯示流程","既有 location 可保守拆分店家與地址；新模型已預留 Google Maps URL、導航開關、公版版本快照、獎品與 AI 來源"],fixed:[],environment:"Production / Compatibility Layer",deployStatus:"P7.11A shadow model only",firebaseImpact:"私有賽事 JSON state 新增 eventInfo；無新增 Firestore collection、無公開欄位變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"ARENA 已建立新的結構化賽事資訊底座；目前畫面與比賽流程維持不變。"},
  {version:"v14.2.20",date:"2026/09/24",timezone:"Asia/Taipei",title:"AI 開房原文案自動帶入活動說明",updateLevel:"patch",added:["AI 套用賽事草稿時，若「活動說明（選填）」原本為空白，自動帶入房主貼給 AI 的完整原始活動文案","AI 套用預覽新增活動說明來源提示與原文案字數"],changed:["保留原始文案的換行、Emoji、規則與補充資訊，避免 AI 結構化後活動說明呈現空白","若房主已手動填寫活動說明，AI 不覆蓋既有內容"],fixed:[],environment:"Production / Restricted Beta",deployStatus:"Frontend AI Create draft mapping patch",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"AI 開房除了拆解欄位，也會把原始活動文案保留在活動說明；既有手動內容不會被覆蓋。"},
  {version:"v14.2.19",date:"2026/09/24",timezone:"Asia/Taipei",title:"AI 智能輔助開房 Restricted Beta",updateLevel:"minor",added:["最高管理員賽事設定頁新增「AI 協助建立 BETA」入口","可貼入 LINE、Threads、Facebook、Instagram 等活動文案，由後端 AI Parser 擷取賽事名稱、日期、地點、報到／開賽時間、名額、費用與組別等欄位","P7.10 Restricted Beta 僅開放 super_admin 與 allowlist admin；AI 僅產生草稿，不可自動建立或發布賽事"],changed:["AI 解析結果先通過後端 Schema Normalizer，再經前端 Schema 驗證後才可套入 settings／registration 草稿","缺少活動名稱或賽事名稱時不再由 AI 猜測；交由 Review Gate 阻擋並要求房主補填","event key 改由 Server 在模型未提供合法識別碼時自動生成"],fixed:["完成 P7.9 Live Shadow 9/9，Hard Failure 0、Quality Mismatch 0","修正 AI Shadow report artifact 路徑、nullable activity/event name、女性限制正規化與 event key fallback"],environment:"Production / Restricted Beta",deployStatus:"Backend Callable 已單函式部署；Frontend Restricted Beta 已上線",firebaseImpact:"新增 parseTournamentAnnouncementV1 Callable；AI 不直接寫 tournaments、publicTournaments 或 registrations",securityRulesImpact:"無",permissionImpact:"super_admin 可使用；admin 需 aiCreateBetaEnabled=true；staff/player/tester 不可使用",publicSummary:"最高管理員可在賽事設定頁使用 AI 協助建立活動草稿；AI 只填草稿，最後仍由房主人工確認與發布。"},
  {version:"v14.2.11",date:"2026/09/24",timezone:"Asia/Taipei",title:"賽事詳情第三區塊寬度統一／資訊列垂直間距減半",updateLevel:"patch",added:[],changed:["最下方報名操作區套用與賽事基本資訊、報名資訊相同的 tournament-info-panel 外框寬度與 padding 規格","3 欄資訊格維持左右間距不變，上下列間距由 6px 縮為 3px；窄螢幕由 5px 縮為 2.5px","若顯示本次報名資料區塊，也同步套用相同外框寬度規格"],fixed:["修正第三張報名卡片左右寬度與上方兩張卡片不一致","壓縮 3×3／3×2 資訊小卡上下空隙約 50%，降低賽事詳情頁垂直高度"],environment:"Production / HTML + Firebase",deployStatus:"Frontend tournament detail width/density refinement",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"賽事詳情三張主要卡片現在同寬；資訊小卡上下列間距縮小一半，畫面更緊湊。"},
  {version:"v14.2.10",date:"2026/09/24",timezone:"Asia/Taipei",title:"賽事詳情上下資訊區塊尺寸統一",updateLevel:"patch",added:[],changed:["賽事基本資訊與報名資訊改用同一 tournament-info-panel 外框規格，寬度、padding、圓角、邊框與背景完全一致","3×3 與 3×2 兩組資訊卡共用 tournament-info-grid；每張資訊卡固定相同高度、內距、標籤與數值對齊方式","參賽說明、活動說明與報名注意事項統一為相同 footer 結構與分隔線"],fixed:["修正手機版上方賽事資訊外框與下方報名資訊外框寬度觀感不一致","修正上下兩組資訊卡高度、文字基線與卡片節奏不同造成的視覺不整齊"],environment:"Production / HTML + Firebase",deployStatus:"Frontend tournament detail geometry normalization",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"賽事詳情上下兩區塊現在使用同一套外框與資訊卡尺寸；3×3、3×2 只差列數，不再像兩套元件。"},
  {version:"v14.2.9",date:"2026/09/24",timezone:"Asia/Taipei",title:"賽事詳情 3×3／3×2 高密度資訊排版",updateLevel:"patch",added:[],changed:["賽事基本資訊 9 項改為固定 3 欄 × 3 列；報名資訊 6 項改為固定 3 欄 × 2 列","手機版同步縮小資訊卡 padding、標籤字級、數值字級與卡片間距，保留所有原始欄位","活動對象說明、活動說明與報名注意事項降為次要資訊層級，減少垂直空間"],fixed:["改善公開賽事詳情原本 2 欄資訊卡造成頁面過長、需要大量下滑的問題","長地點、名額與時間內容允許在單一小卡內安全換行，避免撐寬版面"],environment:"Production / HTML + Firebase",deployStatus:"Frontend tournament detail density refinement",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"賽事詳情改成 3×3＋3×2 高密度資訊卡，手機首屏可看到更多內容，功能與欄位全部保留。"},
  {version:"v14.2.8",date:"2026/09/24",timezone:"Asia/Taipei",title:"我的賽程卡片／BXH CALL 資訊層級重整",updateLevel:"minor",added:["BXH CALL 叫號說明改為可展開收合，完整保留人工叫號、智慧 ETA、PASS 與估時規則","叫號主卡新增精簡的 Court／輪次／叫號時間標題列與玩家回覆膠囊"],changed:["我的賽程基本資料改為緊湊資訊頭：賽事名稱、日期時間地點、賽事代碼、正備取與參賽者集中排列","背景通知與鎖屏推播控制改成獨立精簡列，保留通知狀態與測試推播功能","智慧叫號狀態／戰鬥台／預估等待固定三欄扁平資訊卡；對戰提示與 ETA 說明降階處理","底部查看詳情／樹狀圖／報名鎖定操作列維持等寬等高規格"],fixed:["降低我的賽程卡片多層框線與重複文字造成的垂直高度與視覺負擔","改善 BXH CALL 開關、通知列、Court 卡與 ETA 區塊的主次層級"],environment:"Production / HTML + Firebase",deployStatus:"Frontend compact schedule / BXH CALL layout",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無；所有既有叫號、PASS、背景通知、推播測試、賽程操作功能完整保留",publicSummary:"我的賽程與 BXH CALL 改成更精簡的資訊層級；功能完整保留，但主畫面更短、更容易看懂現在是否該上場。"},
  {version:"v14.2.7",date:"2026/09/24",timezone:"Asia/Taipei",title:"我的賽程操作列規格統一／智慧叫號預設開啟",updateLevel:"patch",added:[],changed:["我的賽程卡片底部操作列改為等寬、等高、相同圓角規格；查看詳情、查看樹狀圖與報名鎖定狀態維持各自語意配色","BXH CALL 智慧叫號改為每場預設開啟；僅在玩家明確關閉該場叫號時保存關閉偏好"],fixed:["修正我的賽程底部按鈕與狀態標籤尺寸不一致造成的視覺失衡","避免玩家加入進行中賽事後因未手動開啟智慧叫號而漏看 ETA 提醒"],environment:"Production / HTML + Firebase",deployStatus:"Frontend schedule action sizing + smart call default",firebaseImpact:"無資料結構變更；智慧叫號偏好仍使用本機 localStorage",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"我的賽程底部操作列統一尺寸；BXH CALL 智慧叫號預設開啟，玩家仍可自行關閉。"},
  {version:"v14.2.6",date:"2026/09/24",timezone:"Asia/Taipei",title:"賽事大廳狀態優先順序調整",updateLevel:"patch",added:[],changed:["賽事大廳分類顯示順序調整為：比賽中 → 報名中 → 等待開始 → 結算中 → 已結束／已取消","僅調整分類呈現優先順序，不改變既有賽事狀態判定、資料分類與即時同步機制"],fixed:["讓玩家先看到正在進行與可立即報名的賽事，再看到等待開始與結算中的房間，降低操作優先級錯置"],environment:"Production / HTML + Firebase",deployStatus:"Frontend lobby status priority",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"賽事大廳排序改為比賽中、報名中、等待開始、結算中、已結束／已取消。"},
  {version:"v14.2.5",date:"2026/09/24",timezone:"Asia/Taipei",title:"賽事大廳工具列極簡化",updateLevel:"patch",added:[],changed:["賽事大廳移除常駐大型搜尋框、搜尋按鈕、篩選按鈕與說明副標","頁首改為賽事大廳＋小型搜尋／篩選入口＋小型刷新鍵","搜尋與日期／地區／賽制篩選保留原功能，僅在需要時展開；套用或清除後自動收合","手動刷新改為圖示按鈕並保留即時同步作為主要更新機制"],fixed:["大幅降低賽事大廳首屏工具區高度，讓比賽中／結算中等分類更快進入手機畫面"],environment:"Production / HTML + Firebase",deployStatus:"Frontend lobby compact toolbar",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"賽事大廳改為極簡工具列；搜尋篩選按需展開，刷新縮成小圖示。"},
  {version:"v14.2.4",date:"2026/09/24",timezone:"Asia/Taipei",title:"即時戰況 Live Dashboard／比分拉霸／智慧倒數",updateLevel:"minor",added:["即時戰況新增充能式全場進度條與單淘汰階段節點","每個戰鬥台的下一場沿用智慧叫號比分估時模型，顯示動態倒數","即時戰況新增單一小型手動刷新鍵，可重新抓取全場最新雲端資料","比分變動時只讓變動側數字做一次短暫拉霸式滾動"],changed:["全場資訊與戰鬥台資訊合併為單一 Live Dashboard；移除重複的即時戰鬥台標題與說明","戰鬥台改顯示 1號台／2號台，責任裁判與台號置於同一資訊列","下一場改為低視覺權重單列，避免搶過目前對戰與比分","複數戰鬥台僅各自顯示該台專屬資訊；全場名稱、參賽人數、階段與進度只顯示一次"],fixed:["避免多 Court 模式重複全場資訊造成手機頁面過長","避免下一場卡片比目前對戰更醒目"],environment:"Production / HTML + Firebase",deployStatus:"Frontend live dashboard refinement",firebaseImpact:"無資料結構變更；沿用既有 match／courtAssignments／eligiblePlayers 與智慧叫號 ETA 模型",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"即時戰況整合為一張全場進度＋多戰鬥台看板，比分會在變動時短暫滾動，下一場顯示智慧倒數。"},
  {version:"v14.2.3",date:"2026/09/24",timezone:"Asia/Taipei",title:"即時戰況概況卡極簡化",updateLevel:"patch",added:[],changed:["即時戰況原 7 格大型活動資訊 Dashboard 改為單張 Compact Live Summary","移除活動日期與重複的預計總場次／已完成場次獨立卡片；場次改合併為完成／總場次","完成率改為右上角輔助數字，正式參賽人數改為單一核心統計","活動地點與戰鬥台數量降為底部小字，分享按鈕同步縮小"],fixed:["降低即時戰況頁非必要資訊佔用，讓目前 Court 與即時排名更快進入手機首屏"],environment:"Production / HTML + Firebase",deployStatus:"Frontend compact live summary experiment",firebaseImpact:"無資料結構變更；沿用既有 eligiblePlayers 與 match 統計來源",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"即時戰況概況區縮成單張薄卡，保留狀態、賽名、完成進度、正式參賽與完成率。"},
  {version:"v14.2.2",date:"2026/09/24",timezone:"Asia/Taipei",title:"BXH CALL 2.0｜PASS 可用性提示優化",updateLevel:"patch",added:["叫號資料新增 PASS 可用性判定，玩家在操作前即可知道是否有同台同輪下一場可承接","PASS 不可用時顯示明確原因，不再讓玩家按下後才看到失敗"],changed:["叫號彈窗與我的賽程固定保留 PASS 按鈕；不可用時改為灰階停用並標示「後方無場次／非目前場次／已使用」","PASS 說明補充必須存在同台同輪下一場可承接"],fixed:["修正 2 人單場或同輪最後一場仍看似可按 PASS、造成操作像卡住的體驗"],environment:"Production / HTML + Firebase",deployStatus:"Frontend PASS availability UX + server-authoritative availability",firebaseImpact:"courtCallService list response 新增 passUnavailableReason；無新增集合",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"PASS 現在會在操作前直接判定是否可延後；後方無場次時按鈕會停用並說明原因。"},
  {version:"v14.2.1",date:"2026/09/24",timezone:"Asia/Taipei",title:"公開賽事詳情手機版精簡／報名成功快速返回",updateLevel:"patch",added:["報名成功卡新增「返回賽事列表」快捷鍵，不必再滑回頁面頂端","賽事詳情時間改為 MM/DD HH:mm 精簡格式，移除秒數與重複年份"],changed:["手機版賽事詳情品牌區、資訊面板、欄位卡片與間距全面縮減，提高首屏資訊密度","報名成功區操作改為返回／取消並列，窄螢幕自動改為單欄"],fixed:["避免正取名額與日期資訊因字串過長產生不必要的多行換行與超高卡片"],environment:"Production / HTML + Firebase",deployStatus:"Frontend compact tournament detail UX",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"公開賽事詳情手機版改得更緊湊；報名成功後可直接返回賽事列表。"},
  {version:"v14.2.0",date:"2026/09/24",timezone:"Asia/Taipei",title:"BXH CALL 2.0 Phase B2｜鎖屏／離開 ARENA Web Push",updateLevel:"minor",added:["新增 Firebase Messaging Service Worker，ARENA 切到 LINE／IG、背景分頁或關閉視窗後仍可接收人工叫號推播","新增裝置 Push 註冊與伺服器 Token Registry；同一裝置換帳號時會轉移 Token 所有權，避免舊帳號持續收到通知","iPhone 會辨識主畫面安裝狀態；未加入主畫面時提示先安裝再啟用鎖屏推播","新增「測試鎖屏推播」：按下後約 4 秒發送本人測試通知，方便直接驗證背景／鎖屏是否正常"],changed:["通知點擊會優先喚醒既有 ARENA 視窗並立即刷新 BXH CALL 狀態","Push 發送改在叫號交易成功後執行；推播失敗不會回滾比賽或 PASS 操作","Service Worker 自訂 notificationclick 於 Firebase Messaging 載入前註冊，避免 SDK 覆蓋點擊行為","Production Web Push 已改用 Firebase 專案專屬公開 VAPID key 取得 FCM Token"],fixed:["修正 Phase B2 callable 串接曾出現字面 \\n 造成 module 語法錯誤的候選版問題","修正 Push Token 可能跨帳號殘留的所有權邊界"],environment:"Production candidate / HTML + Firebase Messaging",deployStatus:"Backend live-verified; Production public VAPID key configured; frontend pending final RC + real-device verification",firebaseImpact:"新增 users/{uid}/courtCallPushTokens、users/{uid}/courtCallPushMeta（server-only）與 courtCallPushTokenOwners 所有權索引；新增 courtCallPushService callable",securityRulesImpact:"無前端直寫權限；Token 註冊與推播皆經 callable / Admin SDK",permissionImpact:"通知僅送給該場雙方選手與對應裁判／賽事負責人",publicSummary:"BXH CALL 進入 Phase B2：裁判叫號可透過 Web Push 送到背景與鎖屏；點通知會回到 ARENA 並同步目前場次。"},
  {version:"v14.1.0",date:"2026/09/24",timezone:"Asia/Taipei",title:"BXH CALL 2.0 Phase A｜前景叫號／一場 PASS／三方同步",updateLevel:"minor",added:["裁判人工叫號改為 ARENA 前景全域彈窗，玩家可直接回覆 OK／PASS","玩家、對手與裁判同步顯示回覆狀態與 PASS 結果","玩家登入 ARENA 後會在各頁持續輪詢本人正取賽事的人工叫號，不再綁定『我的賽程』或智慧 ETA 開關"],changed:["PASS 改為玩家自助立即生效，同台同輪自動延後 1 場，每人每賽事限一次","人工裁判叫號與智慧 ETA 分離；智慧叫號開關不再阻止裁判人工通知","人工叫號同步週期由 5 秒縮短至約 2–3 秒，未變更時不再重繪整個頁面"],fixed:["修正裁判已按『通知雙方選手』但玩家不在『我的賽程』或未開啟智慧叫號時完全看不到通知的問題"],environment:"Production / HTML + Firebase",deployStatus:"Frontend Phase A ready; Production courtCallService backend rollout",firebaseImpact:"沿用 courtCalls 集合；PASS 交易會同步更新 tournaments 與 publicTournaments 公開鏡像，不新增集合",securityRulesImpact:"無 Firestore Rules 變更；沿用 callable 權限驗證",permissionImpact:"沿用參賽玩家本人與該 Court 裁判權限",publicSummary:"BXH CALL 人工叫號升級：ARENA 前景任何頁面都能直接收到裁判叫號，玩家可回覆 OK 或使用一次 PASS 延後一場，雙方選手與裁判會同步看到狀態。"},
  {version:"v14.0.67",date:"2026/09/24",timezone:"Asia/Taipei",title:"樹狀圖決賽區標示與冠軍卡整合",updateLevel:"patch",added:["單淘汰樹狀圖最後兩場新增「冠亞」「季殿」場次標示","冠軍產生後於決賽區上方空白區顯示冠軍卡"],changed:["單淘汰樹狀圖原「冠軍賽／季軍賽」決賽標示調整為「冠亞／季殿」","單淘汰看板原本位於樹狀圖下方的獨立冠軍卡移入決賽區；未產生冠軍時不顯示待定卡"],fixed:[],environment:"Production / HTML + Firebase",deployStatus:"Frontend single-elimination finals presentation refinement",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"樹狀圖決賽區現在直接標示冠亞、季殿；冠軍產生後會在兩場決賽上方顯示冠軍卡。"},
  {version:"v14.0.66",date:"2026/09/24",timezone:"Asia/Taipei",title:"樹狀圖長按修正比分",updateLevel:"patch",added:["樹狀總覽已完成場次支援長按 1.5 秒開啟二階修正入口"],changed:["裁判台移除常駐的上一場修正／撤回區塊，釋放手機垂直空間","修正入口改為直接對指定已完成場次操作，不再侷限上一場","長按後先顯示場次與比分，再由「修正比分」進入安全撤回確認"],fixed:["保留既有後續賽程保護；後續場次已有實際得分或完成時仍會阻止回滾"],environment:"Production / HTML + Firebase",deployStatus:"Frontend bracket long-press correction entry",firebaseImpact:"無資料結構變更；沿用既有 correction transaction 與稽核欄位",securityRulesImpact:"無",permissionImpact:"僅有既有賽事操作＋對應戰鬥台權限者可啟動",publicSummary:"比分修正不再常駐裁判台；有權限的人可在樹狀圖長按已完成場次開啟修正。"},
  {version:"v14.0.65",date:"2026/09/24",timezone:"Asia/Taipei",title:"裁判台判定模式極簡切換",updateLevel:"patch",added:["裁判台判定模式改為單列左右切換控制"],changed:["標準計分／簡易判定在裁判台顯示簡化為「正常／簡單」","移除裁判台判定模式的大型說明卡與描述文字，保留既有判定邏輯與切換確認"],fixed:[],environment:"Production / HTML + Firebase",deployStatus:"Frontend referee scoring mode compact toggle",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"沿用既有判定模式設定權限",publicSummary:"裁判台的判定模式改成更省空間的「正常／簡單」左右切換。"},
  {version:"v14.0.64",date:"2026/09/24",timezone:"Asia/Taipei",title:"裁判台下一場高對比提示卡",updateLevel:"patch",added:["裁判台標準計分、簡易判定與等待晉級狀態全面改用與即時戰況一致的高對比下一場提示卡"],changed:["下一場資訊由單行灰字改為 badge＋場次資訊＋獨立選手名稱列","裁判台內的下一場選手名稱額外放大並提高字重，VS 與外框沿用該戰鬥台專屬色"],fixed:["改善裁判台手機畫面中下一場人名灰度過低、不易辨識的問題"],environment:"Production / HTML + Firebase",deployStatus:"Frontend referee next-match visibility enhancement",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"裁判台的下一場現在會以醒目的雙層提示卡顯示，選手名稱更大、更亮，並跟隨戰鬥台專屬色。"},
  {version:"v14.0.63",date:"2026/09/23",timezone:"Asia/Taipei",title:"即時戰況下一場提示卡強化",updateLevel:"patch",added:["即時戰鬥台的下一場改為獨立兩層提示卡，分離場次資訊與對戰選手","下一場標籤、外框、左側光條與 VS 重點色跟隨各戰鬥台專屬色"],changed:["手機版下一場資訊不再塞在單行灰字中；選手名稱提高字級與對比","等待晉級與本台完成狀態使用相同提示卡結構，資訊層級一致"],fixed:["改善即時戰況下一場資訊在手機上灰度過低、難以快速辨識的問題"],environment:"Production / HTML + Firebase",deployStatus:"Frontend live court next-match card emphasis",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"即時戰況的下一場現在會以高對比提示卡顯示，場次與對戰選手更醒目，並沿用各戰鬥台專屬色。"},
  {version:"v14.0.62",date:"2026/09/23",timezone:"Asia/Taipei",title:"裁判台上一場比分修正／結果撤回",updateLevel:"patch",added:["每個戰鬥台新增上一場快捷列，可直接修正上一場比分或撤回上一場結果重打","修正流程會以雲端 transaction 撤回勝負、Hunter Round 結果與下一輪尚未開打的晉級資料"],changed:["已確認場次不再允許用舊的直接加分／撤分捷徑繞過完整回滾；統一走安全修正流程"],fixed:["避免已完成場次只把 completed 改回 false、但 winner／loser／下一輪晉級仍殘留造成資料不一致"],environment:"Production / HTML + Firebase",deployStatus:"Frontend referee correction + transactional rollback",firebaseImpact:"無新增集合；沿用 tournaments／publicTournaments transaction，新增場次 correctionOpenedAt／correctionOpenedBy 稽核欄位",securityRulesImpact:"無",permissionImpact:"沿用既有裁判台與戰鬥台指派權限",publicSummary:"裁判送出結果後若發現錯誤，可在同一戰鬥台直接修正上一場；若後續相關比賽已實際得分，系統會阻止回滾避免破壞賽程。"},
  {version:"v14.0.61",date:"2026/09/23",timezone:"Asia/Taipei",title:"進行中場次依戰鬥台動態發光配色",updateLevel:"patch",added:["進行中的對戰框依戰鬥台編號自動套用不同發光色；戰鬥台增加時會自動產生新的辨識色，不需預先限制台數"],changed:["樹狀總覽與賽事清單共用戰鬥台動態色彩映射","進行中場次的外框與樹狀圖場次序號徽章同步使用該戰鬥台色彩"],fixed:[],environment:"Production / HTML + Firebase",deployStatus:"Frontend bracket active-match court-color glow",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"進行中的比賽現在會依戰鬥台顯示不同發光框；開幾台就自動產生幾種不同辨識色。"},
  {version:"v14.0.60",date:"2026/09/23",timezone:"Asia/Taipei",title:"對戰表刷新鍵權限／空表狀態修復",updateLevel:"patch",added:[],changed:["對戰表的手動刷新鍵改為所有已連線雲端賽事角色皆可使用，包含最高管理員、管理員與工作人員","尚未產生對戰表時仍保留刷新入口，不再因 bracketSize 尚未建立而隱藏"],fixed:["修正管理角色進入對戰表看不到刷新鍵","修正賽事尚未產生對戰表時刷新鍵被提前 return 隱藏"],environment:"Production / HTML + Firebase",deployStatus:"Frontend bracket refresh visibility hotfix",firebaseImpact:"無資料結構變更；沿用既有 joinRoom／joinRoomPublic 讀取流程",securityRulesImpact:"無",permissionImpact:"無新增資料權限；僅放寬既有刷新按鈕的 UI 顯示條件",publicSummary:"對戰表刷新鍵現在在管理端與尚未產生對戰表的狀態都會保留，可手動重新抓取最新雲端賽事資料。"},
  {version:"v14.0.59",date:"2026/09/23",timezone:"Asia/Taipei",title:"測試房／正式天梯結算前置分流",updateLevel:"patch",added:["新增結算路線分類：TEST-S1、測試不計分、正式 ranked、一般封存","系統 T001～T064 虛擬名單可在既有舊房自動辨識為測試資料"],changed:["正式天梯只在 eventAuthority=official 且非系統虛擬測試名單時執行","測試／虛擬玩家賽事完成後直接封存，不再撞正式天梯最低有效帳號驗證"],fixed:["修正 BXH-23DPJ8 類型房間因全為系統虛擬玩家卻進入正式天梯結算，造成完成賽事卡在結算中","正式 ranked 有效帳號不足時改顯示明確原因，仍維持至少兩位有效 BXH 帳號的防污染限制"],environment:"Production / HTML + Firebase",deployStatus:"Frontend settlement routing hotfix",firebaseImpact:"新增賽事狀態稽核欄位 settlementRoute／syntheticTestRoster；不新增集合",securityRulesImpact:"無",permissionImpact:"無擴張；正式積分規則維持不變",publicSummary:"測試虛擬名單不再誤走正式天梯；正式積分賽仍必須至少兩位有效 BXH 玩家帳號。"},
  {version:"v14.0.58",date:"2026/09/23",timezone:"Asia/Taipei",title:"裁判分配競態同步修復",updateLevel:"patch",added:["裁判分配儲存前先排空既有一般雲端寫入佇列"],changed:["裁判分配欄位改由專用 transaction 作為權威來源；一般 pushUpdate 只保留雲端最新裁判設定，不再以舊快照回寫","重新進房時桌次限制同時支援 true 與 false 的頂層權威值"],fixed:["修正一般狀態同步與裁判分配 transaction 互相踩寫，造成 stale-assignment、儲存後勾選被還原或公開鏡像顯示舊裁判","修正頂層桌次限制為 false 時，重新進房仍可能沿用 data 內舊 true 值"],environment:"Production / HTML + Firebase",deployStatus:"Frontend referee assignment race hotfix",firebaseImpact:"無新增集合或欄位；調整既有 refereeStation* 欄位同步責任",securityRulesImpact:"無",permissionImpact:"沿用既有裁判分配權限",publicSummary:"修正裁判分配偶發無法儲存、儲存後被還原，以及雲端同步互相覆蓋的問題。"},
  {version:"v14.0.57",date:"2026/09/23",timezone:"Asia/Taipei",title:"結算卡住手動恢復入口",updateLevel:"patch",added:["結算中的 processing／ladder／archive／sync-pending 狀態新增「重新嘗試結算」入口"],changed:["保留既有自動封存；手動重試沿用 performAutoArchive 冪等流程，不建立第二套結算邏輯"],fixed:["避免賽事完成後若停在天梯結算中，因非 failed 狀態而沒有任何可操作的恢復入口"],environment:"Production / HTML + Firebase",deployStatus:"Frontend settlement recovery hotfix",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"沿用既有賽事操作權限",publicSummary:"賽事若長時間停在結算中，管理者可直接安全重試結算，不必等待系統自行恢復。"},
  {version:"v14.0.56",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人系統 10/1 正式啟動與歸零排程",updateLevel:"minor",added:["新增 2026/09/30 23:58（台灣時間）獵人成就與進度歸零排程","新增 2026/10/01 00:00 正式統計起點，正式上線後只計算起點以後的 Match、Round、分析、連勝與成就"],changed:["9/30 前的賽事與原始對戰紀錄完整保留，但不納入正式獵人數據","重置範圍限於 hunterAchievements 與 hunterAchievementProgress；帳號、個資、稱號、天梯、賽事與報名全部保留","重置採完成標記與重試機制，重複執行或未來年度排程不會再次清除"],fixed:["避免 10/1 正式啟動時沿用測試期間戰績、分析與已發徽章","避免刪除原始比賽資料後失去日後查核能力"],environment:"Production",deployStatus:"Scheduled reset + official Hunter cutoff",firebaseImpact:"9/30 23:58 清除獵人成就與進度子集合；保留原始賽事及稽核紀錄",securityRulesImpact:"無；重置僅由排程 Functions Admin SDK 執行",permissionImpact:"無新增前端權限",publicSummary:"獵人系統將於 10/1 從零正式啟動；測試期比賽保留供查核，但不計入正式戰績與成就。"},
  {version:"v14.0.55",date:"2026/09/23",timezone:"Asia/Taipei",title:"帳號管理緊湊列表／搜尋清除",updateLevel:"patch",added:["搜尋姓名／帳號欄新增獨立「清除」鍵，只清除關鍵字、不重設角色／狀態／活躍度／排序","手機帳號卡改為緊湊三欄摘要：勾選、身分資訊、狀態標籤同屏排列"],changed:["帳號卡上下 padding、卡片間距、文字行距與狀態 badge 間距同步壓縮","手機收合卡重新配置 Email、本名／遊戲 ID 與狀態標籤，減少無效垂直空間"],fixed:["改善大量帳號名單需要過度長距離滑動的問題","避免清除搜尋時必須手動逐字刪除關鍵字"],environment:"Production / HTML + Firebase",deployStatus:"Frontend account-management density patch",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"不變；帳號管理仍限 super_admin",publicSummary:"帳號管理列表更緊湊，同屏可看到更多帳號；搜尋新增一鍵清除且保留其他篩選條件。"},
  {version:"v14.0.54",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P6.7 永久成就發放",updateLevel:"minor",added:["新增伺服器權威 syncHunterAchievements：由本人報名紀錄與公開賽事鏡像重建成就，不接受瀏覽器提交的進度或達成結果","達標後永久寫入 hunterAchievements，並同步保存 hunterAchievementProgress 與 hunterAchievementAuditLogs","成就頁新增永久徽章狀態、發放閘門與本次新發數量"],changed:["27 個 Match、勝場、Round、連勝與完封節點由 preview-only 升級為可永久發放","資料讀取或身分解析不完整時只更新進度，永久發放閘門會保守暫停；重試成功後可自動補發","重複同步採交易與固定 Award ID，已領成就不會重複建立"],fixed:["封住前端偽造成就、重複發章、部分歷史讀取失敗仍誤發、Quick Decision 被當成 Round／完封證據等風險"],environment:"Production",deployStatus:"P6.7 permanent awards",firebaseImpact:"新增 users/{uid}/hunterAchievements、hunterAchievementProgress 與 hunterAchievementAuditLogs；僅 Cloud Functions Admin SDK 寫入",securityRulesImpact:"無前端寫入需求；永久 Award 由 Callable Functions 寫入",permissionImpact:"登入且啟用中的正式帳號可同步本人永久成就；測試帳號不發章",publicSummary:"獵人成就已可永久保存；系統會在可信歷史完整時自動發放，資料不完整則安全暫停並等待重試。"},
  {version:"v14.0.53",date:"2026/09/23",timezone:"Asia/Taipei",title:"帳號管理儲存確認鍵修復",updateLevel:"patch",added:["帳號卡片恢復獨立「儲存變更」按鈕","角色、測試身分與帳號啟用改為先暫存、確認後一次送出","送出前顯示實際變更差異"],changed:["本名確認狀態與帳號設定儲存完全分離，不再互相取代","未修改資料時儲存鍵維持停用，避免誤送"],fixed:["修復帳號已完成本名確認後管理控制區只剩「本名已確認」、缺少確認／儲存入口的回歸問題","避免下拉或核取方塊一變更就立即寫入帳號設定"],environment:"Production / HTML + Firebase",deployStatus:"Frontend account-management patch",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"不擴張；帳號修改仍僅限 super_admin",publicSummary:"帳號設定改回明確的修改→儲存→確認流程，本名確認狀態不再吃掉儲存鍵。"},
  {version:"v14.0.52",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P6.6 歷史回算／完整性驗證",updateLevel:"minor",added:["新增 Achievement Historical Integrity Audit：同步檢查原始 Match、canonical 去重、舊格式 fallback、Quick Decision、可信比分、Round 可分析性與 Evidence 可解析率","成就頁新增歷史回算檢查面板，揭露納入、排除與 fallback 狀態"],changed:["P6 成就回算標記為 derived_read_only：只讀重算，不補寫舊 Match、不自動發永久 Award","完整性拆成場次覆蓋、連勝時序、Round 覆蓋、Evidence 解析四個維度"],fixed:["封住重複 Match 灌高里程碑、舊資料缺時間戳影響連勝精度、無可信 Round／比分被誤當成就來源等風險"],environment:"Production feature branch",deployStatus:"P6.6 historical recalculation + integrity audit",firebaseImpact:"無；不補寫歷史資料、不新增集合、不發永久 Award",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"新增歷史回算檢查，可看到哪些舊資料被納入、保守排除或使用 fallback，並驗證成就來源是否仍可追溯。"},

  {version:"v14.0.51",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P6.5 成就 Evidence Chain UI",updateLevel:"minor",added:["所有 Match、Round、連勝與特殊里程碑卡片新增可展開 Evidence Chain，可直接核對構成進度／達成的來源","Match Evidence 顯示賽事、日期、對手、WIN／LOSS、可信比分、賽事輪次、Court 與 Match ID","Round Evidence 額外顯示 Round Event seq、得分類型、分值；連勝則依窗口順序顯示每一場 Match"],changed:["P6.2～P6.4 原本只顯示 Evidence 數量，現在可逐筆展開完整來源；未達標里程碑也能查看目前已累積的證據","Evidence resolver 若找不到來源會明確顯示 unresolved，不會把缺失來源當成已驗證證據","成就頁仍只讀 canonical Hunter records，不建立第二套 Evidence 資料或永久 Award"],fixed:["完成成就系統從規則→進度→Evidence Reference→玩家可核對來源的閉環","避免達成徽章只剩一個數字、無法確認是哪場比賽或哪個 Round 累積而成"],environment:"Production feature branch",deployStatus:"P6.5 Evidence UI only; no persistent awards",firebaseImpact:"無；純前端解析既有 Evidence Reference，不新增集合",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"成就卡現在可直接展開來源，查看構成里程碑的賽事、對手、Match 與 Round Event。"},

  {version:"v14.0.50",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P6.4 連勝／特殊紀錄",updateLevel:"minor",added:["成就分頁新增連勝紀錄：3 連勝、5 連勝、10 連勝，並顯示目前連勝與生涯最高連勝","新增客觀特殊里程碑「完封勝利」：首次完封、10 次完封、25 次完封；完封定義為可信比分且勝場 scoreAgainst=0","連勝成就保存第一個達標的 Match window Evidence；未達標時則使用目前最佳連勝窗口顯示進度來源"],changed:["連勝排序正式以 completedAt／confirmedAt 為優先；舊資料只有 eventDate 時使用穩定 fallback 排序，並在介面揭露 fallback 場數","Quick Decision 因具備可信 Match 勝敗結果，可計入連勝；但沒有可信比分，因此永遠不會計入完封勝利","Achievement evaluator 新增 maxWinStreak 專用處理，進度值取生涯最高連勝而非 Evidence 陣列長度的通用邏輯"],fixed:["避免跨賽事連勝因同時間戳或舊資料讀取順序不同而產生不穩定結果","避免 Quick Decision 被誤判為 0 失分勝利而灌入特殊里程碑"],environment:"Production feature branch",deployStatus:"P6.4 streak + objective special records; derived unlock only",firebaseImpact:"無；不新增集合、不寫入永久 Achievement Award",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"成就分頁新增 3／5／10 連勝與完封勝利里程碑；連勝可含判定勝，完封只採可信正式比分。"},

  {version:"v14.0.49",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P6.3 Round 型成就",updateLevel:"minor",added:["成就分頁新增 Round 型里程碑，依極限、擊飛、爆裂、轉停四種實際得分事件分組顯示","每種 Round 成就新增 10／25／50 次三階段；爆裂 50 次顯示「爆裂達人」，極限 50 次顯示「極限專精」","Round 成就顯示目前次數、目標、進度、衍生達成日期與已綁定 Round Evidence 數量"],changed:["Round Evidence 在成就核心中依時間與穩定 key 排序，確保 10／25／50 次里程碑的達成時間可重現","Round 型成就只計本人實際得分事件；被極限／被擊飛／被爆裂／被轉停不會增加成就進度","Quick Decision、analyzable=false、未知得分類型或分值不符 canonical POINT_TYPES 的事件全部排除"],fixed:["避免 Round 事件跨 Match 彙整時因來源順序不穩定造成里程碑達成時間漂移","補足 P6.2 只有 Match 型里程碑、尚無法呈現玩家實際得分方式累積成就的缺口"],environment:"Production feature branch",deployStatus:"P6.3 Round milestone UI + derived unlock only; no persistent awards",firebaseImpact:"無；不新增集合、不寫入永久 Achievement Award",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"成就分頁新增極限、擊飛、爆裂、轉停四種 Round 型里程碑；只採用完整可信的本人得分回合。"},

  {version:"v14.0.48",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P6.2 Match 型里程碑",updateLevel:"minor",added:["獵人檔案新增「成就」分頁，先公開 Match 型里程碑進度與衍生解鎖狀態","Match 里程碑新增：首場對戰、10 場、50 場、100 場；勝場里程碑新增：首勝、10 勝、25 勝、50 勝、100 勝","每張里程碑卡顯示目前值、目標值、進度條、尚差數量或達成時間，以及已綁定的 Match Evidence 數量"],changed:["P6.1 preview-only 引擎增加 locked／unlocked_derived 狀態；達標僅代表 canonical Match 已足以證明條件成立，不等同永久 Award 已寫入","成就分頁目前只呈現 category=match；P6.1 已存在的 Round 型規則保留在核心但不提前公開，等待 P6.3","Achievement Evidence 仍維持 reference-first；P6.2 只顯示來源數量，逐筆來源 UI 留給 P6.5"],fixed:["避免玩家看到單一 100 場／50 勝終點卻無中間進度節點；Match 生涯里程碑現在以同一份 canonical Match 歷史逐級顯示"],environment:"Production feature branch",deployStatus:"P6.2 Match milestone UI + derived unlock only; no persistent awards",firebaseImpact:"無；不新增集合、不寫入永久 Achievement Award",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"獵人檔案新增成就分頁，可查看對戰場次與勝場的階段里程碑；目前達成狀態由可信比賽紀錄即時計算。"},

  {version:"v14.0.47",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P6.1 成就核心",updateLevel:"minor",added:["新增 Achievement Core v1：成就規則定義、進度計算、達標時間與 Evidence Reference 全部由 canonical Hunter Match／Round 動態產生","首批規則先建立 100 場對戰、50 勝、爆裂達人 50 次、極限專精 50 次的進度模型；目前全部為 preview-only，不發章、不寫入資料庫","新增 Match / Round Evidence Reference 與 resolver，可由成就來源反查原始 canonical Match 與 Round Event"],changed:["Hunter Profile 載入完成後同步建立 achievementCore snapshot，後續 P6.2～P6.5 直接沿用，不另建第二套統計來源","Round 類成就只接受 analyzable=true、perspective=for、合法得分類型與正確分值的可信回合；Quick Decision 不會產生 Round 型進度","成就規則固定帶 ruleVersion，未來調整門檻時可保留舊版取得依據"],fixed:["先封住成就系統最容易出現的重複計算、舊比分污染、無來源發章與規則改版後無法追溯等風險"],environment:"Production feature branch",deployStatus:"P6.1 core only; preview progress, no awards",firebaseImpact:"無；不新增集合、不寫入 Achievement Award，只在前端記憶體建立進度快照",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"獵人檔案已建立可追溯的成就核心；目前只計算進度與來源，不會正式發放徽章。"},

  {version:"v14.0.46",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P5 統計口徑封版修正",updateLevel:"patch",added:["Hunter Profile 載入層新增 canonical Match 去重，所有獵人頁面統一先取得同一份唯一對戰集合","最終統計口徑檢查固定驗證：期間統計、P4 能力分析、P5 單場與 H2H 都沿用同一份 canonical Hunter Match／Round 資料"],changed:["生涯場次、P4 生涯能力分析、XP、期間統計、對戰紀錄與 H2H 改為從載入完成後的唯一 Match 集合出發","H2H 對手場次仍只統計可安全跨賽事識別的對手；辨識中、辨識失敗與僅本場識別維持獨立揭露，不要求 H2H 加總等於全部生涯場次"],fixed:["修正同一賽事若因重複 registration reference 被讀取兩次時，生涯總場次與 P4 生涯分析可能重複計算，但期間統計、XP 與 H2H 已去重而造成口徑不一致的風險"],environment:"Production consistency audit branch",deployStatus:"P5 statistical-caliber seal; no P6 features",firebaseImpact:"無；純前端載入後去重與驗證，不修改 Firestore 文件",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"獵人檔案 P5 完成統計口徑封版：所有總覽、能力、單場與 H2H 從同一份去重後 Match／Round 資料計算。"},

  {version:"v14.0.45",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P5 Round 完整性顯示修正",updateLevel:"patch",added:["單場攻防拆解新增完整性守門：只有 analyzable=true 才顯示四種得失分拆解","Round Timeline 新增完整性守門；Quick Decision 與 ledger 未通過驗證時不再顯示部分事件","對戰卡回合 chip 只顯示已通過完整 Round ledger 驗證的事件"],changed:["Quick Decision 單場詳細只顯示『沒有逐回合能力資料』，不再列出 0 分／0 回的假性攻防面板","Round 資料不完整的歷史 Match 改顯示『未通過完整性驗證』，避免部分事件被誤認為完整 Timeline","P5.2 單場明細與 P5.1/P4 使用相同 analyzable 信任邊界"],fixed:["修正 analyzable=false 但仍殘留 normalized round events 時，P5.2 可能顯示部分攻防拆解與完整 Timeline 的誤導","修正 Quick Decision 顯示四種 0 分統計，容易被誤認為實際戰型資料"],environment:"Production consistency audit branch",deployStatus:"P5 round-integrity UI fix only",firebaseImpact:"無；不修改 Firestore，只收斂前端顯示條件",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"只有通過完整回合驗證的對戰才會顯示逐回合攻防；判定模式與不完整歷史資料不再展示部分事件。"},

  {version:"v14.0.44",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P5 對手身份解析一致性修正",updateLevel:"patch",added:["P5.3 對手身份新增『辨識失敗』狀態，與『僅本場識別』正式分離","H2H 統計新增 unresolved 計數，可分辨身份真的無法跨場與本次解析失敗"],changed:["只有 playerCardService 正常回覆但沒有穩定 playerId 時才標記 event-only／僅本場識別","playerCardService 拋錯或回傳失敗時標記 unresolved，不寫入 identity cache，手動重新整理可再次解析","H2H 狀態列可同時顯示辨識中、辨識失敗與僅本場識別數量，不再三選一"],fixed:["修正暫時性網路/API 失敗被誤判成永久『僅本場識別』，導致 H2H 少算且無法辨識原因","避免解析失敗結果被 cache 後在同一工作階段持續排除對手"],environment:"Production consistency audit branch",deployStatus:"P5 identity-resolution consistency fix only",firebaseImpact:"無；只調整既有 playerCardService 回應的前端狀態分類",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"對手身份查詢失敗不再被誤當成無法跨賽事識別；系統會明確標示並允許重新整理後重試。"},

  {version:"v14.0.43",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P5 全鏈可信比分一致性修正",updateLevel:"patch",added:["新增 hunterRecordHasTrustedScore() 作為 P3～P5.6 唯一可信比分判定","新增 hunterRecordScoreText() 統一對戰卡、H2H 最近交手與單場詳細的比分顯示規則","期間統計補上可信比分場次，讓總得分／總失分的樣本來源可核對"],changed:["只有非 Quick Decision、analyzable=true、且 scoreFor/scoreAgainst 有效的 Match 才納入生涯／期間／H2H 得失分","舊 Quick Decision canonical Hunter record 強制 scoreA/scoreB=null，避免舊殘留數字被當成正式比分","Round ledger 不完整但仍帶有舊比分的歷史 Match 顯示『比分未驗證』，不再混入可信統計","H2H 若沒有任何可信比分，不再顯示 0/0 或淨 0，而顯示 —"],fixed:["修正舊 completed Match 無 Round Log 時雖被識別為 Quick Decision，仍可能把 scoreA/scoreB 帶入 Hunter record 的資料污染風險","修正 H2H 原本只判斷 score 非 null，可能把 Quick Decision／不可信歷史比分算入得失分","修正期間總得失分與 P4 Round 分析可能使用不同可信度資料來源的口徑不一致"],environment:"Production consistency audit branch",deployStatus:"P5 consistency fix only; no P6 features",firebaseImpact:"無；純前端 canonical record 與衍生統計修正，不修改既有 Firestore 文件",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"獵人檔案的比分統計改成只採用可由完整 Round ledger 驗證的對戰，判定模式與不完整歷史比分不再污染總分與 H2H。"},

  {version:"v14.0.42",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P5.6 對手檔案",updateLevel:"minor",added:["H2H 對手統計新增『對手檔案』工具列，可搜尋玩家名稱或穩定 Player ID","新增最近交手捷徑，依最後交手時間顯示最近 3 位可識別對手","新增常遇對手捷徑，依交手場次顯示前 3 位可識別對手","新增 H2H 排序：交手最多、最近交手、名稱"],changed:["對手搜尋與排序只作用在目前的一般／積分與期間篩選結果，不建立第二套資料","搜尋結果仍沿用 P5.4 H2H 與 P5.5 對手戰型分析卡片，所有數字維持單一來源","搜尋只比對公開名稱與穩定 playerId，不以姓名建立身份關聯"],fixed:["改善 H2H 對手數量增加後難以快速找到特定玩家或近期／常遇對手的使用問題"],environment:"Production frontend feature branch",deployStatus:"P5.6 opponent directory UX only",firebaseImpact:"無；純前端整理既有 H2H 暫態資料",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"H2H 新增最近交手、常遇對手、搜尋與排序，對手資料更容易查找。"},

  {version:"v14.0.41",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P5.5 對手戰型分析",updateLevel:"minor",added:["H2H 每位可識別對手新增四種進攻得分與四種防守失分分布","樣本達門檻後顯示『主要得分方式／主要失分方式』，未達門檻只呈現原始分布","對手分析門檻固定為至少 3 場可分析交手＋8 個有效回合，避免小樣本過度解讀"],changed:["對手戰型分析與 H2H 一樣受一般／積分與生涯／本季／本月／本週／今日篩選控制","Quick Decision 不進入對手戰型分析，只保留在 H2H 勝敗統計","分析只描述實際得失分分布，不產生宿敵、剋星或強弱標籤"],fixed:["補足 H2H 只能看勝敗與比分，無法知道面對特定玩家主要靠什麼得分、主要被什麼方式得分的資訊缺口"],environment:"Production frontend feature branch",deployStatus:"P5.5 opponent matchup analysis",firebaseImpact:"無；由既有 H2H Hunter Round records 暫態計算",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"H2H 現在能看出面對特定對手時的得分與失分方式分布，資料不足時不下結論。"},

  {version:"v14.0.40",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P5.4 H2H 對戰統計",updateLevel:"minor",added:["對戰紀錄新增 H2H 對手統計，僅聚合 P5.3 已確認穩定 playerId 的對手","每位可識別對手顯示交手場次、勝場、敗場、勝率、有效比分場次、總得分、總失分與淨得失分","H2H 顯示最近 5 場交手結果與賽事／比分，可展開核對來源","H2H 與對戰紀錄既有一般／積分、期間篩選同步"],changed:["Quick Decision 只計入 H2H 勝敗，不納入得失分加總","僅本場識別、辨識中的對手不加入跨賽事 H2H；介面會顯示排除數量","H2H 不使用姓名作為 identity key，姓名只作顯示"],fixed:["補足 P5.3 已能識別同一對手但尚未提供跨賽事交手勝率與累積戰績的功能缺口"],environment:"Production frontend feature branch",deployStatus:"P5.4 H2H aggregation; stable identities only",firebaseImpact:"無；完全由本人 Hunter records 暫態聚合，不新增集合、不寫回資料",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"獵人檔案現在能查看自己對已確認同一位玩家的歷史交手場次、勝敗與勝率。"},

  {version:"v14.0.39",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P5.3 對手身分識別層",updateLevel:"minor",added:["新增對手跨賽事身分解析：使用既有 playerCardService event-card，以賽事代碼＋賽內 player id 解析公開玩家編號","對戰紀錄顯示『跨賽事可識別／僅本場識別／辨識中』，讓後續 H2H 只使用可信穩定身分","單場對戰資料可直接開啟既有公開玩家名片，確認對手公開身份"],changed:["P5.3 不把 Firebase UID、registrationUid 或帳號識別欄位寫入 publicTournaments；穩定身份只在本人 Hunter Profile 記憶體中暫態解析","若公開名片服務回傳 playerId，才建立 cross-event identity；無公開名片或無 playerId 時維持 event-only","同名玩家永遠不自動合併；姓名只做顯示，不做跨賽事 identity key"],fixed:["補足 P5.2 雖有對手名稱與單場資料，但無法判定不同賽事的同名對手是否為同一人的身份地基"],environment:"Production frontend feature branch",deployStatus:"P5.3 identity-resolution only; H2H aggregation not yet enabled",firebaseImpact:"無新集合、無 publicTournaments schema 變更；只呼叫既有 playerCardService",securityRulesImpact:"無",permissionImpact:"無；沿用既有公開玩家名片隱私判定",publicSummary:"系統現在能在不公開 UID 的前提下辨識可公開的同一位對手，未能安全確認者仍只算單場。"},

  {version:"v14.0.38",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P5.2 單場對手資料深化",updateLevel:"minor",added:["對戰紀錄每張 Match 卡新增『查看本場對戰資料』展開區","單場明細顯示對手、WIN/LOSS、最終比分、賽事輪次、Court、Match ID 與資料可信狀態","新增單場四種進攻得分與四種防守失分拆解，不需切回能力分析頁查來源","單場明細直接顯示完整 Round Timeline，逐回合區分自己與對手得分"],changed:["P5.1 Evidence Chain 與 P5.2 對戰紀錄共用同一份 roundsPerspective，不建立新的對手統計資料","Quick Decision 仍顯示對手與勝敗，但明確標示無逐回合能力資料"],fixed:["補足對戰紀錄只有比分與簡短回合 chip、無法一次看完整單場攻防構成的資訊缺口"],environment:"Production frontend feature branch",deployStatus:"P5.2 single-match detail only; no cross-event H2H",firebaseImpact:"無；純前端衍生既有 Hunter Match record",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"每一場對戰現在都能展開查看對手、比分、單場攻防拆解與完整回合過程。"},

  {version:"v14.0.37",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P5.1 能力證據鏈",updateLevel:"minor",added:["進攻／防守八種能力統計可展開查看來源對戰，不再只顯示加總數字","每筆來源顯示賽事、對手、勝敗、最終比分、賽事輪次、Court 與該類型發生回合","每場來源可查看完整 Round Timeline，清楚標示自己得分與對手得分","新增資料可信標記：完整回合、舊資料身分相容、Quick Decision、Round 資料不完整"],changed:["P4 分析 bucket 除 points/events/share 外同步保留暫態 evidence reference；不建立第二套 Firestore 統計資料","Evidence Chain 直接由 P3 Hunter Match record + roundsPerspective 動態生成，最終可追溯到原始 match.log","能力統計卡改為可展開 evidence，防守失分可直接確認是哪位對手在哪個回合取得"],fixed:["解決能力頁只看到『被爆裂 4 分／2 回』卻無法確認失分來源的可追溯性缺口","避免使用者誤以為防守失分是由最終比分反推；現在可直接查看實際 against Round Event"],environment:"Production frontend feature branch",deployStatus:"P5.1 evidence-chain branch; derived UI only",firebaseImpact:"無；不新增集合、不複製能力統計，只使用既有 Hunter Match / Round 資料",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"能力數字現在可一路展開到對手與每一個實際回合，進攻與失分來源都能自行核對。"},

  {version:"v14.0.36",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P5 成長層與期間統計",updateLevel:"minor",added:["獵人執照正式啟用獵人等級與 XP 成長條，等級只代表累積經驗，不代表實力","XP v1：每完成 1 場 Match +10、每個有效回合 +2、每參加 1 個有完成對戰的賽事 +20；全部由 P3 可信資料即時計算，不重複入帳","獵人總覽新增生涯／本季／本月／本週／今日統計切換，統一顯示賽事數、對戰、勝敗、勝率、淨得失分、有效回合與期間能力分"],changed:["獵人等級與 P4 綜合評分正式分離：Level 是經驗，Rating 是能力","期間統計與 P4 使用同一份 Match / Round 篩選來源，避免各頁數字口徑不同","XP 會先以 event + match key 去重，避免重複讀取同一場資料造成等級灌水"],fixed:["舊賽事若無法安全辨識本人，仍不計入 XP 或期間統計，避免同名誤綁造成虛假成長"],environment:"Production frontend feature branch",deployStatus:"P5 growth branch; derived data only",firebaseImpact:"無；XP／Level 由既有 Hunter records 動態推導，不新增集合、不寫回玩家文件",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"獵人執照正式有等級與 XP，並可切換生涯／季／月／週／日查看完整統計；等級代表經驗，綜合評分代表能力。"},

  {version:"v14.0.35",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P4 能力分析引擎",updateLevel:"minor",added:["八角能力圖正式接入真實 Round 資料，顯示極限／擊飛／爆裂／轉停與四種失分分布","新增 P4 綜合評分：可分析樣本達門檻後，以 60% 對戰勝率＋40% 得分效率計算 0–100 分","新增主要優勢、次要優勢、主要弱點與戰型判定，全部由實際回合資料推導","能力分析支援生涯／本季／本月／本週／今日切換"],changed:["綜合評分至少需要 3 場可分析對戰與 8 個有效回合；不足時只顯示原始統計，不產生評分或戰型結論","雷達圖以 50% 分布占比作為視覺滿格，外圈數字仍顯示實際分布百分比，避免平均型資料圖形過小","獵人總覽的綜合評分改由 P4 引擎供應；獵人等級仍保留給後續成長制度"],fixed:["能力分析不納入 quick decision 或沒有可信 Round ledger 的對戰，避免簡易判定污染能力值"],environment:"Production frontend feature branch",deployStatus:"P4 analysis branch; no new Firestore collection",firebaseImpact:"無；只分析 P3 已讀取的本人 Match / Round 資料",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"獵人檔案現在可用真實回合資料產生八角能力分析與綜合評分；資料不足時不硬算。"},

  {version:"v14.0.34",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P3 對戰紀錄接線",updateLevel:"minor",added:["玩家獵人檔案可讀取本人已完成的公開賽事 Match，顯示對手、勝敗、比分、輪次與逐回合得失分","新增生涯聚合：對戰場次、勝敗、勝率、總得分、總失分、淨得失分與有效回合","對戰紀錄新增一般／積分類型篩選、期間篩選與手動重新整理"],changed:["P3 以本人 registration 與賽內 player id 優先交叉比對；舊資料僅在同場唯一同名時降級相容，避免同名玩家誤串戰績","公開對戰鏡像補上安全的 resultMethod、completedAt、confirmedAt 與 ladderMode，並保留 quick decision 的 null 比分","進入獵人檔案時子頁籤預設修正為獵人總覽，不再沿用舊 general key"],fixed:["修正獵人檔案 P1 點入時可能因舊 general 子頁籤值而誤落到對戰紀錄","避免 quick decision 在公開鏡像被 0:0 誤判為可分析的標準比分"],environment:"Production frontend feature branch",deployStatus:"P3 branch; player-facing Hunter Match history wired to existing public tournament mirrors",firebaseImpact:"不新增集合；沿用 publicTournaments + 本人 registrations 讀取，公開 bracketView 僅增加安全對戰欄位",securityRulesImpact:"無",permissionImpact:"無擴權；玩家只讀公開賽事鏡像與本人 registration",publicSummary:"獵人檔案開始顯示真實對戰紀錄與生涯勝敗／得失分；能力評分與八角圖留待 P4。"},

  {version:"v14.0.33",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P2 回合資料核心",updateLevel:"minor",added:["正式定義 Hunter Round Schema v1 與 BXH 4 分制 scoring version","每次有效得分回合新增穩定 eventId、seq、schema version，保留 side/type/points/t 相容欄位","新增回合帳本驗證：逐回合加總必須與最終比分完全一致才允許比分模式結算","比分模式完成時保存 hunterData 驗證摘要；判定模式明確標記為不可做回合能力分析","新增 canonical Hunter Match Record builder，供 P3 對戰紀錄與玩家聚合層使用"],changed:["既有 match.log 正式升格為 Hunter 回合原始資料來源，無需建立第二套重複 Round 儲存","撤銷得分與重賽仍沿用既有流程，新的回合事件格式保持向下相容"],fixed:["避免比分畫面與回合事件帳本不一致時仍被封存，導致未來八角圖／攻防統計失真"],environment:"Production frontend feature branch",deployStatus:"P2 data-core only; no new Firestore collection and no player-facing aggregation yet",firebaseImpact:"沿用 tournaments/publicTournaments 既有 matches.log；不新增集合、不搬移歷史資料",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"建立獵人檔案的可信回合資料核心；每次極限、擊飛、爆裂、轉停都成為可驗證的能力分析原始事件。"},

  {version:"v14.0.32",date:"2026/09/23",timezone:"Asia/Taipei",title:"獵人檔案 P1 框架",updateLevel:"minor",added:["玩家主選單『我的戰績』升級為『獵人檔案』","獵人檔案新增二階頁籤：獵人總覽、能力分析、對戰紀錄","獵人總覽新增獵人執照、生涯數據框架與現有天梯資料橋接","能力分析預留生涯／本季／本月／本週／今日、八角能力圖、進攻得分、防守失分與分析結論","對戰紀錄預留一般／積分與時間篩選框架"],changed:["原一般對戰／積分對戰／歷史紀錄三分頁改為獵人檔案資訊架構","尚未接線資料改顯示『—／資料累積中／尚未載入』，避免誤判玩家沒有紀錄"],fixed:["移除歷史紀錄尚未實作時固定顯示無資料的誤導"],environment:"Production frontend feature branch",deployStatus:"P1 UI framework only; no Firestore schema or scoring changes",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"建立 BXH HUNTER PROFILE 獵人檔案第一階段框架；保留既有天梯資料，能力評價與 Match／Round 於後續階段接線。"},

  {version:"v14.0.31",date:"2026/09/23",timezone:"Asia/Taipei",title:"單列報到燈號／人員操作選單",updateLevel:"patch",added:["正取與待報到名單的報到狀態改為可直接點擊的燈號按鈕","每位選手新增 ⋯ 操作選單，移備取與刪除收進選單"],changed:["手機版每位選手壓成單一水平列：編號、姓名、報到狀態、操作選單","未報到顯示灰色熄燈；已報到顯示高亮亮燈","點未報到直接完成報到；再次點已報到會詢問是否取消報到","手機版來源標籤移出主列，改在 ⋯ 選單中顯示"],fixed:["大幅降低 50～100 人名單的垂直高度，避免報到頁需要長距離捲動"],environment:"Production / HTML + Firebase",deployStatus:"Frontend compact attendance roster UX",firebaseImpact:"無資料結構變更；沿用 players.checkedIn 與既有雲端同步",securityRulesImpact:"無",permissionImpact:"無；報到狀態仍受既有賽事操作與鎖定規則限制",publicSummary:"人員名單改成一人一列；點灰色未報到即可報到，已報到亮燈，再點一次會詢問是否取消；低頻操作收進 ⋯。"},
  {version:"v14.0.30",date:"2026/09/23",timezone:"Asia/Taipei",title:"手機人員名單操作區排版修正",updateLevel:"patch",added:[],changed:["手機版正取／待報到／備取名單改為卡片式表格排版","操作按鈕在手機版固定置於選手資料下方並平均分配寬度","『移至備取』按鈕文字縮短為『移備取』"],fixed:["修正手機窄螢幕操作欄被來源／報到欄擠壓，造成按鈕與文字重疊","避免已結束賽事停用按鈕在右側窄欄堆疊"],environment:"Production / HTML + Firebase",deployStatus:"Frontend responsive roster UI",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"人員管理在手機上改為更清楚的選手卡片排列，報到、移備取與刪除不再擠在右側。"},
  {version:"v14.0.29",date:"2026/09/23",timezone:"Asia/Taipei",title:"人員管理二階化／正備取原子聯動",updateLevel:"minor",added:["人員管理新增二階選單：正取、待報到、備取、新增／同步、工作人員、賽事編排","備取區可指定玩家升正取；正取選手可移至備取","正取已滿時可直接固定加開 8 名後升正取，加開次數不限","正備取異動加入伺服器讀回驗證，私人賽事、公開鏡像、報名文件與本場 roster 必須一致才顯示成功"],changed:["線上正備取異動改用同一 Firestore transaction，同步 capacity、confirmedCount、waitlistCount、registration 狀態、tournaments.data 與 publicTournaments.bracketView","線上選手刪除改走聯動取消，不再只從本機 roster 移除","人員管理長頁面改為一次只顯示一個二階區塊"],fixed:["避免人員管理名額已更新但賽事大廳、玩家報名狀態或其他管理裝置仍停在舊數字","避免正取轉備取後仍殘留在公開參賽 roster"],environment:"Production / HTML + Firebase",deployStatus:"Frontend roster control + atomic Firestore roster mutation",firebaseImpact:"沿用 tournaments/publicTournaments/registrations；私人 tournament state 新增 waitlistPlayers 僅保存現場／報到狀態陰影，不新增集合",securityRulesImpact:"無規則檔變更；沿用既有管理者賽事與報名 transaction 權限",permissionImpact:"僅既有賽事管理權限可異動；已產生對戰表或已開賽後鎖定",publicSummary:"人員管理改為精簡二階選單；正備取可以互轉，滿額時可每次加開 8 人，並同步所有賽事與報名畫面。"},
  {version:"v14.0.28",date:"2026/09/23",timezone:"Asia/Taipei",title:"裁判工作站恢復／獨立台次推進／臨時換場",updateLevel:"minor",added:["裁判工作站本機恢復：切去錄影或 iOS 回收頁面後，重新載入可回到原賽事、原 Court 與目前場次","裁判台新增「申請換場」；可切到對戰表點選尚未開始且選手已確定的場次進行交換","換場使用既有 Firestore transaction 讀取最新賽事後再交換，避免多裁判同時操作時以舊畫面覆蓋新結果"],changed:["單淘汰多戰鬥台不再被整輪／tier 全域柵欄綁住；同一 Court 完成本台目前階段後，只要後續場次兩位選手已確定即可直接接續","換場會把目標場次調到目前 Court，原場次回到目標場次原本的 Court 佇列；不改正式場次編號"],fixed:["修正某一台已完成但必須等待其他 Court 同階段全部結束，才會出現下一場可執行賽事的僵化排程","避免裁判切相機錄影後若瀏覽器被系統回收，重新載入只能回到一般頁面而需重新找 Court"],environment:"Production / HTML + Firebase",deployStatus:"Frontend referee resilience + transactional court scheduling",firebaseImpact:"無新增集合；沿用 tournaments/publicTournaments 與既有 mutateMatchTransaction",securityRulesImpact:"無",permissionImpact:"不擴權；換場仍受既有賽事操作權及 Court 指派限制",publicSummary:"多 Court 可各自往前跑；選手臨時無法出賽時可從對戰表挑另一場換入，裁判切去錄影後也能恢復原工作站。"},
  {version:"v14.0.27",date:"2026/09/23",timezone:"Asia/Taipei",title:"結算參賽人數統計修正",updateLevel:"patch",added:[],changed:["進行中／結算中摘要與賽後中心統一使用正式參賽名單計數"],fixed:["修正報到資料實際存於 players.checkedIn，但摘要誤讀 registrations.checkinStatus 導致已報到顯示 0","修正取消／未報到玩家仍留於歷史 roster 時被 state.players.length 算入正式參賽人數；要求報到的賽事改以已報到玩家／實際對戰表參賽者為準"],environment:"Production / HTML + Firebase",deployStatus:"Frontend settlement statistics",firebaseImpact:"無資料結構變更；既有賽事重新整理即可套用新統計",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"結算頁的已報到與正式參賽人數現在以實際參賽名單統計，取消或未報到者不再被誤算。"},
  {version:"v14.0.26",date:"2026/09/23",timezone:"Asia/Taipei",title:"賽事全分頁上下文列壓縮",updateLevel:"patch",added:["玩家／遊客進入賽事後，所有主分頁共用同一條精簡賽事上下文列","賽事狀態與房間代碼上移至主分頁上方，房間代碼維持整顆可點擊複製"],changed:["移除賽事內每個分頁重複的『玩家模式／遊客觀賽模式、V14、返回身分選擇』灰色資訊列","玩家唯讀提示改為精簡模式標籤；返回身分選擇移入右上帳號選單","公開觀賽／玩家唯讀的返回按鈕、賽事狀態、房間代碼整合在同一列"],fixed:["空的全域 context 容器不再保留 margin，真正釋出各分頁首屏垂直空間"],environment:"Production / HTML + Firebase",deployStatus:"Frontend shared tournament context UX",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"賽事各分頁移除重複灰色模式區塊，狀態與房間代碼改放上方共用列，手機首屏更緊湊。"},
  {version:"v14.0.25",date:"2026/09/23",timezone:"Asia/Taipei",title:"公開觀賽工具列精簡／對戰表手動刷新",updateLevel:"patch",added:["公開觀賽對戰表新增手動刷新鍵，可直接重新讀取目前賽事的雲端資料"],changed:["公開瀏覽模式的中間工具列改為與管理者相同的精簡 HUD；正常連線時不再重複顯示『雲端已同步』","賽事代碼改為可直接點擊複製，移除獨立『複製代碼』與『切換賽事』按鈕；切換賽事沿用既有返回賽事大廳／身分入口"],fixed:["提供即時監聽未及更新時的手動重新讀取入口，刷新時直接向 Firestore 取得目前賽事最新資料並以權威狀態套用"],environment:"Production / HTML + Firebase",deployStatus:"Frontend public watch UX + manual refresh fallback",firebaseImpact:"無資料結構變更；刷新僅重新讀取既有 tournaments/publicTournaments 文件",securityRulesImpact:"無",permissionImpact:"無新增權限；公開觀賽仍只讀 publicTournaments",publicSummary:"公開觀賽介面更精簡；對戰表新增刷新鍵，遇到畫面未即時更新時可手動抓取最新賽況。"},
  {version:"v14.0.24",date:"2026/09/22",timezone:"Asia/Taipei",title:"本人／兒童雙軌報名入口",updateLevel:"patch",added:["一般公開賽事新增獨立本人報名與兒童報名入口","本人已報名後仍可繼續替家庭選手報名"],changed:["賽事詳細頁改讀取同帳號的所有有效家庭報名","兒童報名只列出尚未報名的家庭選手"],fixed:["修正本人報名後報名入口被取消按鈕取代，導致同帳號無法再替孩子報名"],environment:"Production / HTML + Firebase",deployStatus:"Frontend family registration UX",firebaseImpact:"無資料結構變更；沿用既有 familyRegistration callable",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"同一帳號可分別替本人與孩子報名同一場賽事；本人已報名後兒童報名入口仍會保留。"},
  {version:"v14.0.23",date:"2026/09/22",timezone:"Asia/Taipei",title:"賽果自動封存／更正權限收斂",updateLevel:"patch",added:["最終賽果完成後自動進入結算與封存，不再要求最高管理員再次確認"],changed:["封存失敗時僅提供重試，不再跳出二次確認視窗","已封存賽事的解除封存與結果更正入口僅最高管理員可使用"],fixed:["避免一般管理人員誤解除已完成賽事封存狀態"],environment:"Production / HTML + Firebase",deployStatus:"Frontend tournament lifecycle UX",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"最高管理員保留歷史賽事更正權；賽果完成後封存改為自動流程",publicSummary:"比賽結果確認完成後會自動封存；只有最高管理員可以解除封存並更正歷史結果。"},
  {version:"v14.0.22",date:"2026/09/22",timezone:"Asia/Taipei",title:"近期積分排序介面精簡",updateLevel:"patch",added:[],changed:["近期積分紀錄僅保留單一排序方式選單"],fixed:["移除舊版重複排序器，避免兩組排序同時出現並互相覆蓋"],environment:"Production / HTML + Firebase",deployStatus:"Frontend ladder UX cleanup",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"近期積分紀錄現在只保留一組排序選單，操作更直覺。"},
  {version:"v14.0.21",date:"2026/09/22",timezone:"Asia/Taipei",title:"天梯二階選單／近期積分紀錄",updateLevel:"patch",added:["天梯頁新增天梯積分排行與近期積分紀錄二階切換","近期積分紀錄新增積分、姓名筆畫、日期排序"],changed:["近期積分紀錄改為獨立頁籤，不再塞在排行榜最底部","玩家模式隱藏操作人欄位，管理模式保留完整稽核資訊"],fixed:["修正玩家模式無法看到近期積分紀錄入口"],environment:"Production / HTML + Firebase",deployStatus:"Frontend ladder UX",firebaseImpact:"無資料結構變更；沿用 ladderTransactions 讀取",securityRulesImpact:"無",permissionImpact:"依既有 ladderTransactions 讀取權限顯示",publicSummary:"天梯排行與近期積分紀錄可直接切換，並支援多種排序。"},
  {version:"v14.0.20",date:"2026/09/22",timezone:"Asia/Taipei",title:"活躍積分補發／地區篩選修復",updateLevel:"patch",added:["正式賽事完成後由可信後端發放真實對戰與房主完賽活躍積分","每小時安全回溯已完成賽事，補發觸發器部署前漏掉的紀錄"],changed:["活躍積分以玩家、賽事與對戰唯一鍵防止重複發放","玩家中心與訪客天梯共用都市／地區連動行為"],fixed:["修正完成正式賽事後未增加真實對戰與房主活躍積分","修正選擇台南市等都市後，所在地區選單仍停在請先選擇都市"],environment:"Production / HTML + Firebase Functions",deployStatus:"Frontend + trusted activity settlement",firebaseImpact:"沿用 activityPointLedgers、activityPointWallets 與 activityDaily；新增冪等完賽紀錄",securityRulesImpact:"無前端直寫權限變更",permissionImpact:"正式有效對戰及非測試房主由後端自動發放",publicSummary:"完成正式賽事後會自動取得活躍積分；都市與地區篩選恢復正常連動。"},
  {version:"v14.0.19",date:"2026/09/22",timezone:"Asia/Taipei",title:"手機建立賽事捲動與返回修復",updateLevel:"patch",added:["建立一般賽事頁頂端新增固定可達的返回我的房間按鈕"],changed:["建立賽事長表單改為獨立的手機安全捲動容器","加入 iOS 慣性捲動、垂直觸控與動態視窗高度防護"],fixed:["修正 iPhone 建立一般賽事頁只能回彈、無法向下滑到提交與返回按鈕","避免使用者只能依賴瀏覽器上一頁離開"],environment:"Production / HTML + Firebase",deployStatus:"Frontend mobile scroll hotfix",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"修正手機建立一般賽事頁無法下滑，並補上頂端返回入口。"},
  {version:"v14.0.18",date:"2026/09/22",timezone:"Asia/Taipei",title:"報名成功／現場報到流程整合",updateLevel:"minor",added:["玩家報名成功後顯示完整結果卡：賽事、參賽者、正備取、現場報到與費用提醒","純現場賽事也能先建立無帳號玩家，再逐一完成報到"],changed:["報名完成後自動捲動至結果，不必自行往下尋找","取消報名改為次要危險操作，不再成為結果頁唯一醒目按鈕","報到規則不再依賴是否啟用線上報名；線上與現場新增玩家共用同一套報到名單"],fixed:["修正純現場賽事設定需要報到時，現場新增玩家卻看不到報到按鈕","補足報名成功後未提示現場繳費與報到的流程缺口"],environment:"Production / HTML + Firebase",deployStatus:"Frontend registration/check-in UX",firebaseImpact:"沿用既有 players.checkedIn 與報名資料，不新增欄位",securityRulesImpact:"無",permissionImpact:"玩家仍不能自行修改報到；僅既有賽事管理權限可確認報到",publicSummary:"報名成功後會清楚顯示下一步；線上與現場玩家皆可先進入待報到名單，繳費後由工作人員確認報到。"},
  {version:"v14.0.16",date:"2026/09/22",timezone:"Asia/Taipei",title:"完整對戰表 PNG／相簿儲存流程",updateLevel:"patch",added:["匯出完整對戰表改為 PNG File 分享；支援裝置時直接開啟系統分享面板","iPhone 可由分享面板直接選『儲存影像』加入照片相簿","不支援檔案分享的瀏覽器自動退回 PNG 下載"],changed:["按鈕文字由『匯出完整對戰表』改為『儲存完整對戰表』"],fixed:["避免 iPhone 匯出後只能到檔案 Downloads 再手動搬移"],environment:"Production / HTML + Firebase",deployStatus:"Frontend export UX patch",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"完整對戰表仍輸出 PNG；iPhone 會優先開啟系統分享面板，可直接選儲存影像加入照片相簿。"},
  {version:"v14.0.15",date:"2026/09/22",timezone:"Asia/Taipei",title:"經典賽程樹連接線",updateLevel:"patch",added:[],changed:["樹狀圖改為標準 tournament bracket 連接方式：來源卡片中央出發、共用垂直主線、再由中央水平接入下一場中央","連接線統一淺灰白、直角、無勝方發光與無上下跳動"],fixed:["移除依 A/B 槽位或勝利者列產生的不規則毛毛蟲視覺"],environment:"Production / HTML + Firebase",deployStatus:"Frontend bracket visual patch",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"樹狀圖連接線改成經典標準賽程樹樣式，與參考圖一致地從卡片中央規則連接。"},
  {version:"v14.0.14",date:"2026/09/22",timezone:"Asia/Taipei",title:"樹狀圖連接線中線化／場次序號黑金化",updateLevel:"patch",added:[],changed:["樹狀圖往下一場的連接線固定從整個對戰卡垂直中點出發，不再從勝利者列出發","場次序號改為黑底、金字、金框並提高對比"],fixed:["改善勝方位於上／下列時連接線上下跳動造成的毛毛蟲感與不規則視覺"],environment:"Production / HTML + Firebase",deployStatus:"Frontend bracket visual patch",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"樹狀圖連接線改由卡片中線出發，場次序號改黑金高對比，整體更整齊易讀。"},
  {version:"v14.0.13",date:"2026/09/22",timezone:"Asia/Taipei",title:"樹狀圖正式場次序號",updateLevel:"patch",added:["樹狀圖每一場正式比賽左側新增場次序號","場次序號沿用 displayMatchNumber 正式連號，可直接供未來叫號使用"],changed:["各輪左右間距小幅增加，新增專用序號 gutter","維持原本對戰卡寬度與 Challonge 高密度布局"],fixed:["避免高密度樹狀圖過度緊貼，無空間辨識第幾場比賽"],environment:"Production / HTML + Firebase",deployStatus:"Frontend bracket UX patch",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"樹狀圖每場比賽前方新增正式場次編號，並稍微增加輪次間距，方便現場直接用『第幾場』叫號。"},
  {version:"v14.0.12",date:"2026/09/22",timezone:"Asia/Taipei",title:"會員抽獎管理工具列重整",updateLevel:"patch",added:["會員抽獎管理新增獨立管理工具區，篩選與管理動作分組"],changed:["移除管理端大膠囊背景與自由換行按鈕排列","手機改為規則化 Grid：全部活動／我的活動一組，建立活動／重新整理／掃碼核銷一組","按鈕高度、圓角、邊框與字級統一"],fixed:["修正會員抽獎管理在手機上背景框變形、建立活動掉到第二列左側及按鈕高低不一"],environment:"Production / HTML + Firebase",deployStatus:"Frontend raffle management UX patch",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"會員抽獎管理工具列重新排版，手機版不再出現歪斜膠囊與亂跳按鈕。"},
  {version:"v14.0.11",date:"2026/09/22",timezone:"Asia/Taipei",title:"測試天梯說明預設收合",updateLevel:"patch",added:["測試天梯 TEST-S1 改為可展開／收合"],changed:["測試天梯說明、重新整理、空狀態與排行榜內容預設不直接佔用天梯首屏","只有展開後才載入測試天梯資料，減少不必要讀取"],fixed:["改善管理員天梯頁首屏被低頻測試資訊占用過多空間"],environment:"Production / HTML + Firebase",deployStatus:"Frontend ladder UX patch",firebaseImpact:"無資料結構變更；測試天梯改為展開時才讀取",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"測試天梯改為預設收合，需要時再展開查看，正式天梯資訊更優先。"},
  {version:"v14.0.10",date:"2026/09/22",timezone:"Asia/Taipei",title:"管理員全域工具列精簡",updateLevel:"patch",added:["管理員內容區改為單列狀態 HUD","賽事代碼晶片可直接點擊複製","雲端連線異常時才顯示重試入口","抽獎與維護新增系統診斷區"],changed:["正常狀態移除重複的『雲端已同步』文字，改由 Header 的 BXH LIVE LINK 統一呈現","全域列移除複製代碼、切換賽事、測試雲端連線三個低頻按鈕","切換賽事集中至賽事管理中心；雲端測試集中至抽獎與維護"],fixed:["減少管理員各分頁重複固定工具列佔用手機首屏高度"],environment:"Production / HTML + Firebase",deployStatus:"Frontend admin UX patch",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"管理員全域工具列精簡為狀態與賽事代碼；低頻操作移回賽事管理與系統診斷，手機首屏更聚焦工作內容。"},
  {version:"v14.0.9",date:"2026/09/22",timezone:"Asia/Taipei",title:"玩家我的賽程／唯讀樹狀圖往返",updateLevel:"patch",added:["玩家『我的賽程』活動卡新增『查看樹狀圖』入口","玩家樹狀圖頂端新增『← 返回我的賽程』往返按鈕"],changed:["玩家樹狀圖固定使用 publicTournaments 公開安全鏡像，維持唯讀，不開放裁判、計分或管理操作","未產生對戰表時顯示『樹狀圖尚未產生』停用按鈕，避免進入空白頁"],fixed:["玩家從我的賽程進入對戰表後返回時，正確回到『我的賽程』而非賽事大廳首頁"],environment:"Production / HTML + Firebase",deployStatus:"Frontend player navigation patch",firebaseImpact:"無資料結構變更；只讀既有 publicTournaments",securityRulesImpact:"無",permissionImpact:"不擴張；玩家僅能瀏覽公開安全鏡像",publicSummary:"玩家可直接從我的賽程查看唯讀樹狀圖，並一鍵返回原本的我的賽程頁。"},
  {version:"v14.0.8",date:"2026/09/22",timezone:"Asia/Taipei",title:"裁判台／對戰表快速往返",updateLevel:"patch",added:["裁判台新增「← 對戰表」快速返回按鈕","對戰表新增「裁判台 →」快速前往按鈕"],changed:["官方賽事沿用既有 switch-tab 權限流程；玩家一般賽事沿用 community-switch-room-tab，不新增第二套路由"],fixed:["減少現場裁判在裁判台與對戰表之間需返回上層再切分頁的操作步驟"],environment:"Production / HTML + Firebase",deployStatus:"Frontend navigation patch",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"不擴張；按鈕僅在原本具裁判台存取權限的管理／房主情境顯示",publicSummary:"裁判台與對戰表新增雙向快速切換，現場查表與判定可一鍵往返。"},
  {version:"v14.0.7",date:"2026/09/22",timezone:"Asia/Taipei",title:"Challonge 高密度樹狀圖改版",updateLevel:"minor",added:["樹狀圖新增左側種子／選手編號欄","BYE 輪空不再保留整格高度","以實際比賽最多輪次作為密度排列基準"],changed:["手機樹狀圖改為高密度卡片、極小輪次欄距與緊湊上方控制列","Round 標題改為扁平深灰欄，連線縮細並縮短","上方標題、工具列、狀態圖例與分享按鈕同步壓縮"],fixed:["改善 34/47 人進 64 籤時因大量 BYE 造成巨大垂直空洞","改善場次上下距離及輪次左右間距過大"],environment:"Production / HTML + Firebase",deployStatus:"Frontend UI overhaul",firebaseImpact:"無資料結構變更",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"BXH ARENA 樹狀圖改為接近 Challonge 的高密度對戰表，場次更緊湊、玩家編號置於姓名左側。"},
  {version:"v14.0.6",date:"2026/09/22",timezone:"Asia/Taipei",title:"樹狀對戰表密度優化",updateLevel:"patch",added:["手機樹狀看板改為單列可橫向滑動的緊湊工具列","參考 Challonge 縮短輪次欄距、卡片高度與第一輪垂直間距"],changed:["看板標題、狀態、圖例與控制列整體壓縮，讓樹狀圖更早進入可視區","手機看板可視高度提高，減少上方控制區占用"],fixed:["改善大尺寸賽程樹間距過大、50% 縮放仍浪費大量空間的問題"],environment:"Production / HTML + Firebase",deployStatus:"Frontend UI density patch",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"樹狀對戰表改為更接近 Challonge 的緊湊密度，上方工具列與各輪間距明顯縮小。"},
  {version:"v14.0.5",date:"2026/09/22",timezone:"Asia/Taipei",title:"重設對戰表入口修復",updateLevel:"patch",added:["人員管理的對戰表區新增明確『重設對戰表』按鈕","重設只清除抽籤與對戰編排，保留玩家、報到與線上報名資料"],changed:["開賽前重設對戰表會解除舊版遺留的 rosterLocked，允許重新調整測試／正式名單"],fixed:["修正介面提示要求『先重設對戰表』但實際沒有提供重設入口的死路"],environment:"Production / HTML + Firebase",deployStatus:"Frontend hotfix",firebaseImpact:"重設後同步既有 tournament state，不新增欄位",securityRulesImpact:"無",permissionImpact:"沿用目前賽事操作權限；開賽後不可重設",publicSummary:"補回開賽前的重設對戰表入口，讓主辦可調整名單後重新抽籤。"},
  {version:"v14.0.4",date:"2026/09/22",timezone:"Asia/Taipei",title:"更新提示循環修復",updateLevel:"patch",added:["版本更新按鈕點擊後立即進入更新中狀態並移除提示","更新導向同時加入 build 與 force cache-busting 參數","短時間 CDN 舊頁回應時加入 15 秒重複提示冷卻"],changed:["首頁內建 build、APP_VERSION 與 version.json 改為同一發行版本"],fixed:["修正 version.json 已是新 build、但 index.html 仍宣告舊 build，造成按下『立即更新』後提示無限再次出現"],environment:"Production / HTML + Firebase",deployStatus:"Frontend hotfix",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"無",publicSummary:"修正更新提示按下後不消失、反覆要求更新的問題。"},
  {version:"v14.0.2",date:"2026/09/21",timezone:"Asia/Taipei",title:"正式積分結算可靠性修復",updateLevel:"patch",added:["正式積分賽改由受信任的 Cloud Function 統一結算","結算失敗保留後端實際原因供管理員判斷"],changed:["前端只傳送賽事代碼，分數一律由後端依已儲存賽果重新計算","結算成功後同步保存完整天梯結果"],fixed:["修正多人積分賽在前端 Firestore transaction 因權限或帳號狀態整批回滾","重試採冪等處理，不會重複加分"],environment:"Production / HTML + Firebase",deployStatus:"需同步部署 settleLadderTournament Function",firebaseImpact:"新增正式天梯後端結算 Callable Function",securityRulesImpact:"不需變更",permissionImpact:"僅啟用中的 admin／super_admin 可執行",publicSummary:"修正正式積分賽完成後無法結算與封存的問題。"},
  {version:"v14.0.1",date:"2026/09/21",timezone:"Asia/Taipei",title:"S0 積分體驗版保護",updateLevel:"patch",added:["S0 體驗賽季辨識與說明","10/1 00:00 自動切換 S1 的管理提示"],changed:["S0 賽事只累積體驗賽季分與牌位，不增加正式生涯積分、最高牌位或永久成就","S0 手動更正不影響生涯積分","S0 期間停用手動換季入口"],fixed:["避免體驗賽事被誤列為正式 S1 生涯成果"],environment:"Production / HTML + Firebase",deployStatus:"前端保護版；後端排程與資料遷移另行部署",firebaseImpact:"沿用既有天梯集合並辨識 isTrialSeason",securityRulesImpact:"無",permissionImpact:"不變",publicSummary:"S0 作為積分體驗版，10/1 S1 正式從 0 分開始。"},
  {version:"v14.0.0",date:"2026/09/19",timezone:"Asia/Taipei",title:"BXH ARENA 正式版上線",updateLevel:"major",added:["正式 Production 環境與 arena.bxh.com.tw","獨立 Production Firebase、Firestore Rules 與 Cloud Functions","Email/Password 正式登入與 Production 安全權限","正式賽事結束後雲端同步與自動封存"],changed:["由 Beta 測試環境正式切換至 Production 發行流程","Production 採 Beta 驗證後再升版的發布制度"],fixed:["完成正式環境部署、登入保持與核心賽事生命週期驗收"],environment:"Production / HTML + Firebase",deployStatus:"Official Release",firebaseImpact:"正式專案 bxh-arena",securityRulesImpact:"Production Rules v13.40.3",permissionImpact:"正式玩家自助申請固定為 player；Tester 僅保留 Beta 沙盒用途",publicSummary:"BXH ARENA 首次正式上線，正式環境、登入、賽事與封存流程完成部署。"},
  {version:"v13.39.0",date:"2026/09/16",title:"賽事結束流程重構",updateLevel:"feature",added:["分開顯示對戰完成、結算處理、天梯結算、封存同步與已完成","封存失敗保留明確原因並提供重試","封存狀態可追蹤、可重試且維持冪等"],changed:["最後一場完成後先保存結果，再處理積分與封存"],fixed:["修正完成後長時間停在結算中卻無法判斷原因"],environment:"HTML + Firebase",deployStatus:"Beta-only",firebaseImpact:"沿用既有賽事文件，新增結算中繼狀態",securityRulesImpact:"無",permissionImpact:"不變",publicSummary:"改善賽事結束、結算與封存流程。"},
  {version:"v13.37.0",date:"2026/09/16",title:"家庭選手代報名與賽事身分",updateLevel:"feature",added:["一般賽事可選本人或一位孩子報名","家庭選手獨立賽事紀錄、由家長接收叫號"],changed:["孩子以獨立選手編號進入裁判名單"],fixed:["孩子戰績不歸入家長積分"],environment:"HTML + Firebase",deployStatus:"見 RELEASE_v13.37.0.md",firebaseImpact:"familyRegistration、courtCallService",securityRulesImpact:"沿用既有報名取消與候補規則",permissionImpact:"僅家長替自己的孩子報名",publicSummary:"開放一般賽事代報名；積分賽、超額抽籤與帳號移交尚未開放。"},
  {version:"v13.36.0",date:"2026/09/16",title:"家庭選手資料",updateLevel:"feature",added:["會員資料新增孩子資料與獨立選手編號","編輯、封存與恢復，保留修改紀錄"],changed:[],fixed:[],environment:"HTML + Firebase",deployStatus:"見 RELEASE_v13.36.0.md",firebaseImpact:"familyPlayers 私有資料",securityRulesImpact:"預設拒絕客戶端存取",permissionImpact:"僅家長本人管理",publicSummary:"先建立孩子獨立資料；代報名與帳號移交尚未開放。"},
  {version:"v13.35.0",date:"2026/09/16",title:"領獎 QR 核銷與紀錄追蹤",updateLevel:"feature",added:["得獎者專屬領獎 QR 與手動輸入碼","相機掃碼後確認交付，保存核銷時間與人員","活動核銷人員授權與核銷紀錄"],changed:["手動核銷同步保存時間及操作人","多人同時核銷僅成功一次，補抽後原碼失效"],fixed:[],environment:"HTML + Firebase",deployStatus:"見 RELEASE_v13.35.0.md 與交接",firebaseImpact:"raffleClaimCodes 與核銷紀錄",securityRulesImpact:"沿用後端專用集合預設拒絕",permissionImpact:"主辦、最高管理員及活動授權核銷人員",publicSummary:"出示領獎 QR，由主辦確認交付，核銷紀錄可追溯。"},
  {version:"v13.34.0",date:"2026/09/16",title:"黑金拉霸與得獎揭曉",updateLevel:"feature",added:["雙龍黑金拉霸、三軸依序停止","得獎人姓名、玩家編號與獎品彈窗","手動下一位與自動播放、手機滿版回放"],changed:["紀錄回放沿用後端固定結果"],fixed:["取代簡易圖示輪播"],environment:"HTML + Firebase",deployStatus:"見 RELEASE_v13.34.0.md 與交接",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"沿用原活動查看權限",publicSummary:"黑金拉霸動畫與得獎人揭曉，支援逐位或自動回放。"},
  {version:"v13.33.0",date:"2026/09/16",title:"BXH CALL 裁判叫號與單次 PASS",updateLevel:"feature",added:["裁判通知雙方，選手回覆正在過去或申請稍候","裁判核准 PASS，同台同輪延後兩場、每人每賽事成功一次","待回補及兩場完成後再次叫號"],changed:["PASS 與一般跳過分開；已計分及不足兩場不可核准"],fixed:[],environment:"HTML + Firebase",deployStatus:"見 RELEASE_v13.33.0.md 與交接",firebaseImpact:"courtCalls 與 callRevision",securityRulesImpact:"阻止舊賽事快照覆寫 PASS",permissionImpact:"裁判按台分權；玩家只回覆本人場次",publicSummary:"裁判叫號與選手暫緩回報，裁判核准後同台延後兩場。"},
  {version:"v13.32.4",date:"2026/09/16",timezone:"Asia/Taipei",title:"賽事看板全螢幕與手機排版修正",updateLevel:"patch",added:["完整對戰表全螢幕與不支援瀏覽器的頁內滿版備援"],changed:["看板標題改顯示實際賽事名稱，移除重複工具列並整理手機操作","看板匯出完整內容，排除操作按鈕與視窗裁切"],fixed:["全螢幕 API 缺少時按鈕無反應","匯出圖片只保留固定高度視窗"],environment:"HTML + Firebase",deployStatus:"見 RELEASE_v13.32.4.md 與交接紀錄",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"不變",publicSummary:"改善整張對戰表的全螢幕瀏覽、手機排版及圖片匯出。"},
  {version:"v13.32.3",date:"2026/09/16",timezone:"Asia/Taipei",title:"手機 QR 儲存與活動分享辨識改善",updateLevel:"patch",added:["活動名稱及獎品分享文字、分享到 LINE","附活動名稱的 QR 圖片、系統圖片分享及長按儲存"],changed:["PNG 下載提示明確區分下載檔案與存入相簿"],fixed:["分享只有裸網址、手機下載誤認已存入相簿"],environment:"HTML + Firebase",deployStatus:"見 RELEASE_v13.32.3.md",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"沿用活動分享限制",publicSummary:"分享抽獎時帶上活動資訊，QR 圖片可長按儲存或分享。"},
  {version:"v13.32.2",date:"2026/09/16",timezone:"Asia/Taipei",title:"抽獎活動分享網址與 QR Code",updateLevel:"feature",added:["已公布抽獎活動提供分享網址、QR Code 與 PNG 下載"],changed:["草稿與 TEST 活動不提供公開分享入口"],fixed:[],environment:"HTML + Firebase",deployStatus:"部署及驗收見 RELEASE_v13.32.2.md 與交接紀錄",firebaseImpact:"無",securityRulesImpact:"無",permissionImpact:"沿用活動讀取及參加權限",publicSummary:"透過活動網址或 QR 直接查看抽獎，登入後返回原活動參加。"},
  {version:"v13.32.1",date:"2026/09/16",timezone:"Asia/Taipei",title:"抽獎建立權限與管理入口修正",updateLevel:"patch",added:["管理介面新增會員抽獎管理分頁","工作人員可建立並管理自己的會員抽獎"],changed:["玩家與公開介面僅保留瀏覽、參加及查看結果；管理者切換玩家模式亦不顯示主辦工具","管理與玩家操作狀態隔離，保留 Tester 本人 TEST 活動限制"],fixed:["修正主辦工具出現在玩家頁面及工作人員被排除的問題"],environment:"HTML + Firebase",deployStatus:"部署與驗收見 RELEASE_v13.32.1.md 及交接文件",firebaseImpact:"無資料迁移",securityRulesImpact:"沿用後端存取",permissionImpact:"建立權限為有效 staff/admin/super_admin；Tester 僅本人 TEST 活動",publicSummary:"調整會員抽獎權限與入口，玩家介面專注參加及查看結果。"},
  {version:"v13.32.0",date:"2026/09/16",timezone:"Asia/Taipei",title:"獨立會員抽獎系統",updateLevel:"feature",added:["會員抽獎、資格條件、票券報名與取消退票","主辦確認名單手動開獎、後端定時開獎、站內信與系統公告","固定結果拉霸回放、領獎／棄領／補抽及封存紀錄"],changed:["抽獎資料獨立於賽事，不計勝敗、天梯或參賽場數"],fixed:[],environment:"HTML + Firebase",deployStatus:"部署與實測狀態見 RELEASE_v13.32.0.md 及交接文件",firebaseImpact:"新增 raffleEvents、rafflePublic、raffleMemberships、raffleJobs、raffleAnnouncements，串接 userItems 與站內信",securityRulesImpact:"新增資料只經 Callable 與排程後端存取",permissionImpact:"主辦管理自己的活動；Tester 只能管理自己的 TEST 活動",publicSummary:"新增獨立會員抽獎與票券資格，支援現場及線上自動開獎。"},
  {version:"v13.31.0",date:"2026/09/16",timezone:"Asia/Taipei",title:"我的道具基礎系統",updateLevel:"feature",added:["玩家中心新增我的道具分頁、道具資料與分頁歷程","最高管理員搜尋玩家並發放道具，同步寄送站內信","發放請求保留至確認成功，斷線與刷新可重試同一筆"],changed:["道具按發放批次分開保存來源與期限，綁定帳號不可轉讓"],fixed:[],environment:"HTML + Firebase",deployStatus:"部署與測試證據請見 RELEASE_v13.31.0.md；手機及登入實測另列",firebaseImpact:"新增 userItems/{uid}/lots 與 events、inventoryOperations；原子寫入既有站內信",securityRulesImpact:"沿用預設拒絕，新增資料僅後端存取",permissionImpact:"玩家只能查看自己的道具；發放僅限最高管理員，Tester 無發放權限",publicSummary:"新增我的道具、發放通知與歷程；抽獎扣票將於抽獎系統串接。"},
  {version:"v13.30.0",date:"2026/09/16",time:"",timezone:"Asia/Taipei",title:"站內信基礎系統",updateLevel:"feature",updateLevelLabel:"獨立收件匣與未讀通知",added:["玩家頂部獨立站內信入口與未讀數量","站內信收件匣、信件詳情、已讀／未讀切換","最高管理員可依玩家 UID 發送測試信"],changed:["站內信經 Callable Function 存取，不由前端直接寫入信件資料"],fixed:[],environment:"HTML + Firebase",deployStatus:"需更新前端並部署 mailboxService；完成後仍需登入帳號端到端驗證",firebaseImpact:"新增 userMail/{uid}/messages、mailboxStats、mailOperations",securityRulesImpact:"信件與未讀統計只透過後端處理",permissionImpact:"玩家只能讀取與切換自己的信件狀態；測試信僅最高管理員可發送",publicSummary:"新增獨立站內信入口、未讀提醒與收件匣，作為活動及中獎通知基礎。"},
  {"version": "v13.29.10 R1", "date": "2026/09/12", "title": "QR 相機與封存按鈕修復", "updateLevel": "fix", "added": ["相機重新啟動與返回入口"], "fixed": ["避免重複啟動及過期相機請求干擾", "重繪時重新連接預覽、無效 QR 繼續掃描", "封存賽事修改按鈕原生停用及灰化"], "changed": ["累積保留 13.29.8 功能"], "deployStatus": "已部署 .8 者只需替換 HTML；尚待 iPhone 實測", "permissionImpact": "保留既有授權，不擴充帳號權限"},
  {version:"v13.29.10",date:"2026/09/12",title:"呆滯賽事管理／獎品抽獎",updateLevel:"feature",added:["後端呆滯巡查與最高管理員恢復","一般及單淘汰一輪遊獎品抽獎、領獎、棄領與補抽"],changed:["保留 .7 R3 紀錄卡住、模式收合與頂部排版修復"],fixed:[],environment:"HTML + Firebase",deployStatus:"需更新前端、Functions 及 .8 Rules；呆滯偵測預設關閉",firebaseImpact:"新增伺服器操作紀錄與抽獎資料",securityRulesImpact:"系統關閉旗標及抽獎資料僅後端可寫",permissionImpact:"系統關閉僅最高管理員可恢復；未包含測試身分權限擴充",publicSummary:"增加呆滯賽事關閉與恢復，以及報到玩家獎品抽獎。"},
  {version:"v13.29.7",date:"2026/09/12",time:"",timezone:"Asia/Taipei",title:"紀錄／選單修復＋雙模式頂部介面統一 R3",updateLevel:"patch",updateLevelLabel:"歷史紀錄讀取穩定性",
    added:["R3：玩家與管理模式共用頂部尺寸及導覽樣式；管理專用資訊移至導覽下方","R2：切換至玩家模式後自動收合帳號選單","紀錄同步逾時提示與手動重試","紀錄頁提供返回賽事管理入口"],
    changed:["同步失敗停止自動重試","離頁或切換身分時忽略舊請求；雲端紀錄使用當次登入記憶體快取"],
    fixed:["讀取失敗後反覆重繪與同步的循環","舊同步結果覆蓋新頁面或帳號狀態"],
    environment:"HTML + Firebase",deployStatus:"僅更新 index.html；沿用 13.29.4 Functions 與 Rules",firebaseImpact:"無雲端資料遷移；既有本機紀錄不刪除",securityRulesImpact:"不變",permissionImpact:"測試帳號權限調整尚未包含",publicSummary:"優先修復賽事紀錄同步失敗時的持續重試；其他已規劃功能尚未包含。"},
  {version:"v13.29.6",date:"2026/09/12",time:"",timezone:"Asia/Taipei",title:"現場賽事發布／簽到頁修復",updateLevel:"patch",updateLevelLabel:"發布入口與手機排版修復",
    added:["賽事設定底部提供發布入口","每日簽到頁新增返回賽事大廳按鈕"],
    changed:["現場報名發布不要求線上報名時間與名額","未建立雲端房間時顯示草稿尚未發布"],
    fixed:["現場報名模式隱藏發布按鈕","今日已簽到文字被擠成兩行"],
    environment:"HTML + Firebase",deployStatus:"更新 index.html；沿用 13.29.4 Functions 與 Rules",firebaseImpact:"無資料遷移",securityRulesImpact:"不變",permissionImpact:"沿用既有發布權限",publicSummary:"修復現場賽事發布入口與每日簽到手機顯示。"},
  {version:"v13.29.5",date:"2026/09/12",time:"",timezone:"Asia/Taipei",title:"獨立每日簽到／跳過場次承接",updateLevel:"patch",updateLevelLabel:"裁判排程與簽到介面",
    added:["每日簽到獨立分頁，大廳保留精簡入口","待承接場次清單：裁判安排至負責台次、管理者指定台次"],
    changed:["雲端比分與場次操作統一從最新交易資料合併","承接時保留進行中場次，安排為下一場；閒置台立即接手"],
    fixed:["跳過只等待固定的前兩場，不再每次重算都往後延","過期承接與舊台次比分寫入會被拒絕"],
    environment:"HTML + Firebase",deployStatus:"更新 index.html；沿用已部署的 13.29.4 Functions 與 Rules",firebaseImpact:"場次增加相容的排程欄位，不搬移資料",securityRulesImpact:"不變",permissionImpact:"沿用賽事操作權限；裁判承接至獲指派的台次",publicSummary:"每日簽到更容易找到，跳過對戰可重新安排承接。"},
  {version:"v13.29.4",date:"2026/09/12",time:"",timezone:"Asia/Taipei",title:"稱號連線診斷／簽到日曆／穩定強化",updateLevel:"patch",updateLevelLabel:"稱號與簽到穩定強化",
    added:["最高管理員連線診斷：專案、區域、登入、SDK 與後端版本","本月簽到日曆與依伺服器時間跨日更新"],
    changed:["初始化只補缺少稱號，保留管理員已修改定義","補算失敗保留游標，可重試同批並分開呈現補發數量"],
    fixed:["簽到交易成功不因後續稱號讀取失敗而誤報失敗","登出／切換帳號清除榮譽與管理快取，過期回應隔離","跨月簽到數與中斷連續天數顯示修正"],
    environment:"既有 HTML + Firebase 架構",deployStatus:"交付檔案；Firebase 部署與手機實測須另行驗收",firebaseImpact:"沿用 v13.29.3 集合，不清理既有資料",securityRulesImpact:"Rules 權限內容不變",permissionImpact:"診斷限 super_admin",publicSummary:"改善稱號與每日簽到連線、日期及補算可靠性。"},
  {
    version:"v13.29.3", date:"2026/09/12", time:"04:30", timezone:"Asia/Taipei",
    title:"歷史稱號補算／隱藏限定管理／簽到監控",
    updateLevel:"minor", updateLevelLabel:"榮譽系統管理工具",
    added:["最高管理員可先預覽、再以25筆為一批安全補算歷史正式積分賽稱號","新增稱號啟用、停用、隱藏、公開及絕版狀態管理，所有變更寫入稽核紀錄","新增每日簽到正式／測試彙總、連續簽到排行與最多250筆玩家統計異常掃描"],
    changed:["歷史補算只處理 retroactiveEnabled 稱號，且再次執行不會重複累計賽事或重複授予稱號","每日簽到交易同步更新 engagementDailyStats，與賽事報到資料完全分離"],
    fixed:["歷史資料只建立天梯交易但尚未產生 playerEventResults 時，現在可由人工批次補齊","切換隱藏狀態後同步重建公開稱號目錄，已取得玩家仍可看到完整名稱"],
    environment:"BXH ARENA 單檔 HTML + Firebase Blaze + Cloud Functions", deployStatus:"需依序部署 v13.29.3 Firestore Rules、Cloud Functions，再部署 v13.29.3 index.html",
    firebaseImpact:"新增 engagementDailyStats 每日彙總；啟用既有 titleBackfillRuns 保存補算批次。原有 tournaments 不改寫。", securityRulesImpact:"新增彙總集合僅 super_admin 可讀、瀏覽器完全禁止寫入。", permissionImpact:"新管理操作全部限 super_admin Callable Functions。",
    publicSummary:"新增安全的歷史稱號補算、稱號狀態管理與每日簽到監控。"
  },
  {
    version:"v13.29.2", date:"2026/09/11", time:"23:50", timezone:"Asia/Taipei",
    title:"玩家介面崩潰緊急修復／稱號服務降級保護",
    updateLevel:"patch", updateLevelLabel:"玩家端穩定性修正",
    added:["稱號與簽到讀取失敗後提供手動重新連線按鈕","加入請求世代與 UID 驗證，阻止舊帳號的延遲回應覆蓋目前畫面"],
    changed:["稱號與簽到服務失敗時停止自動重試，核心賽事大廳維持可操作","最高管理後台同樣改為失敗後等待人工重新載入"],
    fixed:["修正 Functions 未部署、權限拒絕或網路失敗時，玩家首頁反覆呼叫 render() 形成無限重繪並導致介面卡死","修正切換帳號期間舊請求可能殘留載入狀態或寫入錯誤訊息"],
    environment:"BXH ARENA 單檔 HTML + Firebase Blaze + Cloud Functions", deployStatus:"需依序部署 v13.29.2 Firestore Rules、Cloud Functions，再部署 v13.29.2 index.html",
    firebaseImpact:"沿用 v13.29.1 資料結構，不搬移、不刪除、不重寫既有資料。", securityRulesImpact:"沿用 v13.29.1 權限邊界，僅更新版本標記。", permissionImpact:"無角色權限變更。",
    publicSummary:"修正玩家介面在稱號或簽到服務無法連線時可能卡死的問題。"
  },
  {
    version:"v13.29.1", date:"2026/09/11", time:"23:10", timezone:"Asia/Taipei",
    title:"Blaze 部署穩定／簽到真實結果／稱號補發保護",
    updateLevel:"patch", updateLevelLabel:"後端可靠性與部署防呆",
    added:["Functions 部署前自動執行語法檢查，避免錯誤程式直接發布","稱號與簽到 Callable 統一加入30秒逾時與錯誤分類","人工授予前驗證玩家帳號存在且啟用，阻止孤兒稱號紀錄"],
    changed:["封測帳號人工測試稱號標記為測試資料，不占正式限定稱號名額","正式賽事統計觸發重試時仍再次執行冪等稱號判定，可補回前次暫時失敗的發放","Functions 相依套件鎖定安全版本並保留 maxInstances 5 成本防護"],
    fixed:["修正簽到已寫入成功、但後續稱號判定失敗時畫面誤報簽到失敗","修正賽事統計已建立後，觸發重試可能永久跳過稱號補發","修正無效 UID／稱號 ID 可能造成後端路徑例外"],
    environment:"BXH ARENA 單檔 HTML + Firebase Blaze + Cloud Functions", deployStatus:"需依序部署 v13.29.1 Firestore Rules、Cloud Functions，再部署 v13.29.1 index.html",
    firebaseImpact:"沿用 v13.29.0 集合；earnedTitles 新增相容的 isTestData 標記。", securityRulesImpact:"可信集合仍禁止瀏覽器直接寫入；本版不放寬任何既有權限。", permissionImpact:"無角色權限擴張；人工授予與撤銷仍限 super_admin。",
    publicSummary:"強化每日簽到與稱號發放可靠性，避免後端局部失敗造成錯誤提示或漏發。"
  },
  {
    version:"v13.29.0", date:"2026/09/11", time:"22:30", timezone:"Asia/Taipei",
    title:"玩家稱號／每日簽到共同底層",
    updateLevel:"major", updateLevelLabel:"榮譽與活躍系統第一階段",
    added:["新增稱號圖鑑、已取得稱號與裝備顯示設定的玩家介面","新增每日主動簽到、累積天數與連續天數介面","新增 Firebase Functions 可信服務，統一處理簽到、稱號設定、人工授予與賽事統計觸發","新增獨立功能開關，稱號、每日簽到及自動發放可分別停用"],
    changed:["玩家稱號設定集中於會員資料；可選擇不顯示、裝備一個已取得稱號及名稱呈現格式","每日簽到與既有賽事報到完全分離，固定使用 Asia/Taipei 伺服器日期","新建玩家資料增加 profileCompletedAt，提供開拓者資格的可信時間基礎"],
    fixed:["以固定 uid+日期及 uid+titleId 文件路徑避免重複簽到與重複發放","新功能讀取或後端未部署時安全降級，不阻擋登入、報名、報到、計分或賽事結算"],
    environment:"BXH ARENA 單檔 HTML + Firebase + Cloud Functions", deployStatus:"需依序部署 Firestore Rules、Cloud Functions，再部署 v13.29.0 index.html；功能預設由 systemSettings/engagement 控制",
    firebaseImpact:"新增 titleDefinitions、publicTitleCatalog、earnedTitles、titleProgress、playerStats、playerEventResults、dailyCheckIns、titleCounters、titleAuditLogs 與 systemSettings/engagement。", securityRulesImpact:"所有可信統計、簽到及稱號發放禁止瀏覽器直接寫入；僅本人讀取自己的紀錄，super_admin 可讀取管理資料。", permissionImpact:"玩家只能透過 Callable Function 簽到及設定已取得稱號；授予、撤銷、定義與系統設定仍需 super_admin 後端驗證。",
    publicSummary:"玩家中心加入每日簽到與稱號展示基礎，可自由裝備、隱藏及選擇姓名呈現方式。"
  },
  {
    version:"v13.28.9", date:"2026/09/11", time:"20:13", timezone:"Asia/Taipei",
    title:"帳號管理快速分類／精簡展開面板",
    updateLevel:"patch", updateLevelLabel:"後台資訊架構優化",
    added:["恢復全部、管理層、最高管理員、管理員、工作人員、封測帳號、玩家與觀眾快速分類及即時數量","新增姓名／遊戲 ID／Email 搜尋、啟用狀態、活躍度及排序條件","帳號卡片摘要直接顯示姓名、Email、角色、狀態與活躍度，詳細資料與管理控制按需展開"],
    changed:["移除需要左右滑動的八欄帳號表格，桌機與手機統一改用響應式展開卡片","新增帳號與公開資料清理改為預設收合，降低最高管理面板資訊密度","日活躍維持近 24 小時、週活躍維持近 7 天且包含日活躍，僅統計啟用帳號","新增後台帳號同步支援 Gmail 簡化輸入"],
    fixed:["修復改版後角色快速分類與分類數量消失","改善手機帳號管理需要橫向捲動且主要資訊難以快速辨識的問題"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"部署 v13.28.9 index.html；Firestore Rules 沿用 v13.28.8 權限內容",
    firebaseImpact:"無新增 Firestore 集合或欄位。", securityRulesImpact:"無權限邏輯變更；交付 rules 檔僅同步版本註記。", permissionImpact:"不變；帳號管理仍僅限 super_admin。",
    publicSummary:"最高管理員可快速依角色、狀態及活躍度找到帳號，詳細資料需要時再展開。"
  },
  {
    version:"v13.28.8", date:"2026/09/11", time:"19:41", timezone:"Asia/Taipei",
    title:"Gmail 帳號簡化輸入／完整 Email 相容",
    updateLevel:"patch", updateLevelLabel:"登入便利性更新",
    added:["管理端與玩家端可只輸入 Gmail 的 @ 前帳號名稱，系統送出前自動補上 @gmail.com","登入欄位增加帳號名稱或完整 Email 的清楚提示"],
    changed:["完整 Email 仍可照常登入，非 Gmail 帳號不受簡化功能影響","忘記密碼、Session 對帳與記住帳號統一使用正規化後的完整 Email","記住 Gmail 帳號時，畫面只顯示 @ 前帳號名稱，雲端驗證仍使用完整 Email"],
    fixed:["避免使用者每次登入都必須重複輸入 @gmail.com","避免簡化帳號、忘記密碼與既有 Session 使用不同格式而判定為不同帳號"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"部署 v13.28.8 index.html；Firestore Rules 沿用 v13.28.7 權限內容",
    firebaseImpact:"無新增 Firestore 集合或欄位；Firebase Authentication 帳號本身不變。", securityRulesImpact:"無權限邏輯變更；交付 rules 檔僅同步版本註記。", permissionImpact:"不變；僅在送入 Firebase Authentication 前補齊 Email。",
    publicSummary:"登入 Gmail 帳號時可只輸入 @ 前的名稱，完整 Email 仍然相容。"
  },
  {
    version:"v13.28.7", date:"2026/09/11", time:"19:26", timezone:"Asia/Taipei",
    title:"登入 Session 對帳／顯示密碼欄位保留",
    updateLevel:"patch", updateLevelLabel:"登入可靠性修正",
    added:["登入失敗訊息出現前先與 Firebase currentUser 對帳；相同帳號已有有效 Session 時直接繼續既有角色驗證","既有 Session 為不同帳號時顯示清楚提示，避免關閉重開後看似登入成另一個帳號"],
    changed:["顯示密碼眼睛按鈕改為只切換當前輸入框型態與圖示，不再重新渲染整個登入頁","Authentication 錯誤結果保留原始 error code 供前端正確區分逾時、網路與帳密錯誤"],
    fixed:["BUG 009：修正登入畫面回報失敗，但 Firebase Session 已存在、重新開啟即自動登入的不一致情況","BUG 010：修正點擊顯示／隱藏密碼後帳號、密碼與輸入焦點被清空"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"部署 v13.28.7 index.html；Firestore Rules 沿用 v13.28.6 權限內容",
    firebaseImpact:"無新增 Firestore 集合或欄位。", securityRulesImpact:"無權限邏輯變更；交付 rules 檔僅同步版本註記。", permissionImpact:"不變；Session 恢復後仍須通過既有 active 與角色驗證。",
    publicSummary:"改善 iPhone 與行動瀏覽器登入穩定性，顯示密碼時不再清空已輸入內容。"
  },
  {
    version:"v13.28.6", date:"2026/09/11", time:"18:00", timezone:"Asia/Taipei",
    title:"多戰鬥台即時戰況／桌面裁判台自適應修正",
    updateLevel:"patch", updateLevelLabel:"介面穩定修正",
    added:["即時戰況改為每個 Court 獨立顯示責任裁判、場次狀態、對戰選手、比分與下一場","手機版即時選手排名改為可收合，預設優先呈現現場戰況"],
    changed:["四戰鬥台桌面模式改為內容自適應高度，不再強制四個完整操作視窗塞入單一視窗高度","等待晉級或已完成的戰鬥台使用緊湊摘要卡，進行中的戰鬥台保留完整操作內容","責任裁判只在戰鬥台標頭顯示一次，桌次限制狀態移至標頭資訊"],
    fixed:["修正四台桌面模式下計分按鈕、得分紀錄、撤銷與確認結果遭卡片底部裁切","修正即時戰況只依賴全場 currentMatchId，無法同時呈現多個 Court 的問題","修正等待戰鬥台與進行中戰鬥台被強制分配相同高度造成大量空白"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"部署 v13.28.6 index.html；Firestore Rules 沿用 v13.28.5 權限內容",
    firebaseImpact:"無新增 Firestore 集合或欄位。", securityRulesImpact:"無權限邏輯變更；交付 rules 檔僅同步版本註記。", permissionImpact:"不變；各 Court 操作仍由既有 UI、JS guard 與 Firestore Rules 控制。",
    publicSummary:"多戰鬥台可同時查看即時比分與裁判資訊，電腦版裁判操作不再因四台並列而遭裁切。"
  },
  {
    version:"v13.28.5", date:"2026/09/11", time:"14:30", timezone:"Asia/Taipei",
    title:"統一賽事分享中心／QR 掃描與多入口分享",
    updateLevel:"minor", updateLevelLabel:"現場便利性更新",
    added:["新增活動入口、玩家報名、即時觀賽、完整對戰表與賽事結果五種分享目標","分享中心可即時產生 QR、複製網址、系統原生分享、下載 QR 與全螢幕展示","首頁與加入賽事視窗新增相機掃描 QR，支援原生 BarcodeDetector 並以 jsQR 備援","新增統一 code + entry 深層連結格式與活動入口選擇畫面"],
    changed:["觀賽與報名網址改由同一個產生器建立，舊 watch／register 參數繼續相容","所有 QR 產生共用同一流程，分享視窗不再混放 JSON 匯入與匯出","掃描、手動輸入與網址點擊統一走既有賽事代碼正規化與公開資料權限檢查","修正 og:url 不再指向 v13.24.9 舊版本資料夾"],
    fixed:["避免多種網址參數同時存在時路由互相覆蓋","避免分享中心與報名 QR 各自複製出不同基準網址","相機關閉、掃描成功或離開彈窗時會停止 MediaStream，避免鏡頭持續使用"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"部署 v13.28.5 index.html；Firestore Rules 沿用 v13.28.4 權限內容",
    firebaseImpact:"無新增 Firestore 集合或資料欄位。", securityRulesImpact:"無權限邏輯變更；交付 rules 檔僅同步版本註記。", permissionImpact:"分享入口不授予權限；玩家報名仍須登入，觀賽僅讀 publicTournaments。",
    publicSummary:"賽事可透過網址、QR、手機分享與相機掃描快速進入報名、觀賽、對戰表及結果頁面。"
  },
  {
    version:"v13.28.4", date:"2026/09/11", time:"10:30", timezone:"Asia/Taipei",
    title:"封測帳號沙盒／測試資料隔離／7 天自動清理",
    updateLevel:"minor", updateLevelLabel:"封測權限架構",
    added:["新增 tester 封測帳號角色，可使用管理介面、報名、人員、籤表、裁判台、計分、晉級、封存、公開觀賽與玩家模式","測試賽事固定寫入 testMode、testLabel、eventAuthority、ownerUid、createdByRole、testExpiresAt 等隔離欄位","測試帳號登入與賽事管理清單會清除本人已超過 7 天的測試賽事及其報名／參賽子集合","帳號管理新增近 24 小時日活躍、近 7 天週活躍、啟用帳號與封測帳號統計"],
    changed:["測試賽事名稱統一加上（測試），介面顯示封測沙盒與到期時間","tester 僅能查詢、開啟、修改及刪除自己建立的測試賽事","測試賽事固定為一般賽事，正式天梯按鈕停用且不寫入積分","tester 可切換玩家模式，使用同一帳號測試玩家端流程","帳號表新增今日活躍／本週活躍／逾 7 天／從未登入狀態"],
    fixed:["避免以 admin 角色代替測試帳號造成正式賽事與私人資料過度開放","避免測試操作混入正式天梯、正式歷史或工作人員執勤紀錄","Firestore Rules 鎖定測試擁有者、測試標記、一般賽事模式與建立後 7 天期限，前端改碼不能繞過"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"必須同步部署 v13.28.4 index.html 與 firestore_v13.28.4.rules；並在 Firestore TTL 啟用 expiresAt",
    firebaseImpact:"tournaments/publicTournaments 測試文件新增 testMode、testLabel、eventAuthority=test、ownerUid、createdByRole=tester、testCreatedAt、testExpiresAt、expiresAt。",
    securityRulesImpact:"新增 tester 角色；僅能管理本人 test 文件，禁止正式賽事與天梯寫入。users 僅允許 super_admin 建立 tester。",
    permissionImpact:"tester 可體驗賽事管理流程，但沒有帳號管理、正式天梯、新賽季、正式賽事、全域清理或他人測試資料權限。",
    publicSummary:"新增隔離式封測帳號：所有操作標示（測試）、不影響正式天梯，測試賽事於建立 7 天後清理。"
  },
  {
    version:"v13.28.3", date:"2026/09/11", time:"09:30",
    title:"輪空隱藏／正式場次連號／大型籤表手機精簡化",
    updateLevel:"patch", updateLevelLabel:"對戰表顯示優化",
    added:["單淘汰新增精簡籤表，以淘汰階段分組顯示正式比賽","手機版 32 籤以上預設使用精簡籤表，仍可手動切換完整籤表","有輪空的大型籤表新增 32強／64強入圍戰階段名稱"],
    changed:["顯示場次編號改由非輪空比賽重新連續編號","完整樹狀籤表保留輪空節點作為晉級運算與連線定位，但不顯示輪空卡片","列印與賽事畫面使用相同正式場次編號"],
    fixed:["修正輪空被當成對戰場次顯示並造成場號跳號","修正 33 人以上手機籤表出現大量輪空卡片與空白區，難以判讀誰多打一場","避免為改善畫面而刪除輪空節點，確保既有種子位置與自動晉級邏輯不受影響"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"部署 v13.28.3 index.html；Firestore Rules 權限邏輯沿用 v13.28.2",
    firebaseImpact:"無資料結構變更；既有 isBye 節點持續保存但不列入可見場次。",
    securityRulesImpact:"無需修改權限規則；附上版本相容規則檔方便完整部署。",
    permissionImpact:"無權限變更。",
    publicSummary:"輪空不再顯示或占用比賽編號；大型單淘汰籤表在手機上改為較容易閱讀的分輪精簡版。"
  },
  {
    version:"v13.28.2", date:"2026/09/11", time:"08:45",
    title:"裁判分配原子交易／舊比分防覆蓋／手機導覽穩定",
    updateLevel:"patch", updateLevelLabel:"封測穩定性修正",
    added:["裁判分配改用單一 Firestore Transaction 同步私人賽事與公開鏡像","Transaction 內驗證操作者、Court 編號及在職裁判角色","裁判分配完成後同時讀回私人來源與公開鏡像確認一致"],
    changed:["儲存裁判分配時先讀取最新雲端 state，只合併裁判欄位，保留其他裝置最新比分與晉級結果","桌次限制開關改為草稿，與裁判分配同批提交，失敗時完整還原","儲存期間鎖定裁判勾選、限制開關、儲存及重新載入操作","手機主功能列只在實際切換分頁時置中，現場比分重繪保留原水平位置"],
    fixed:["避免 tournaments 成功但 publicTournaments 失敗的半完成裁判設定","避免管理端舊畫面整包覆蓋其他 Court 最新比分","補強裁判停用、無效 Court、登入失效及雲端讀回不一致的單次錯誤提示"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"部署 v13.28.2 index.html；Firestore Rules 權限邏輯沿用並附上 v13.28.2 相容檔",
    firebaseImpact:"不新增集合；裁判分配改以 Transaction 原子更新 tournaments 與 publicTournaments。",
    securityRulesImpact:"權限邏輯不擴張，沿用 v13.28.1 的裁判分桌與 staffDirectory 規則。",
    permissionImpact:"無權限擴張；仍僅 super_admin、admin 或正式賽事 staff 建立者可配置裁判。",
    publicSummary:"強化多人裁判同步，裁判設定不再覆蓋其他戰鬥台的最新比分。"
  },
  {
    version:"v13.28.1", date:"2026/09/11", time:"02:30",
    title:"手機導覽／戰鬥台資訊／裁判分配雲端確認",
    updateLevel:"patch", updateLevelLabel:"現場穩定性修正",
    added:["手機主功能列支援單行左右滑動，選中分頁會自動移至可視範圍","戰鬥台標頭統一顯示台號、責任裁判與等待／準備／進行／暫停／完成狀態","裁判台分配寫入後新增 Firestore 伺服器讀回比對"],
    changed:["裁判分配儲存期間鎖定按鈕，避免重複送出","同步成功僅在伺服器讀回資料一致後顯示","裁判分配失敗時還原原設定並依權限、登入、連線或資料不一致顯示原因"],
    fixed:["修正手機右側功能分頁被擠出後難以選取","修正戰鬥台標頭顯示目前登入者而非責任裁判","修正相同同步錯誤 Toast 短時間重複堆疊"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"部署 v13.28.1 index.html；Firestore Rules 沿用並重新附上 v13.28.1 檔案",
    firebaseImpact:"不新增資料結構；沿用既有裁判分桌欄位並增加客戶端伺服器讀回確認。",
    securityRulesImpact:"規則權限邏輯不變；需確認 Firebase Console 已成功發布隨附規則。",
    permissionImpact:"無權限擴張。",
    publicSummary:"改善手機操作與戰鬥台資訊，裁判分配需經雲端確認才會顯示成功。"
  },
  {
    version:"v13.28.0", date:"2026/09/11", time:"01:30",
    title:"裁判分桌責任綁定／多人同步判決追溯",
    updateLevel:"minor", updateLevelLabel:"裁判權限與多人同步",
    added:["正式賽事新增 Court→裁判責任綁定，可由 super_admin／admin 或該場 staff 建立者配置","啟用桌次限制後，staff 只能操作本人被指派的 Court；其他戰鬥台維持唯讀","玩家與公開賽況可看到各 Court 當前責任裁判名稱，不公開裁判 UID","新增安全 staffDirectory，只暴露 UID／顯示名稱／角色／啟用狀態給在職工作人員，供建立者配置裁判"],
    changed:["受桌次限制的 staff 比分、撤銷、重賽、暫停、恢復、跳過與場次狀態改走 Court-scoped Firestore Transaction，每次先讀雲端最新狀態再修改本 Court，降低多裁判裝置互相覆蓋風險","判決確認 Transaction 會再次驗證目前登入 UID 是否仍被指派該 Court","賽事建立者 createdBy 正式寫回 state 並於重新進房時由 Firestore 頂層欄位補回，避免 staff 建立者重新整理後失去裁判配置權"],
    fixed:["修正不同裁判同時操作不同戰鬥台時，整場 JSON 一般同步可能以舊快照覆蓋另一桌新比分的風險","補齊所有裁判計分與場次控制函式的 Court 權限檢查，不只依靠 disabled 按鈕"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"需同步部署 v13.28.0 index.html 與 firestore_v13.28.0.rules",
    firebaseImpact:"tournaments 新增／同步 refereeStationAssignments、refereeStationNames、refereeStationUids、refereeStationRestrictionEnabled；新增 staffDirectory。舊賽事預設不啟用桌次限制，無需資料遷移。",
    securityRulesImpact:"新增 staffDirectory 規則與裁判分桌設定欄位保護；一般 staff 不可變更分桌設定，該場 staff 建立者只能更新受限的分桌欄位。比分仍封裝於 data JSON，因此逐 Match 的惡意客戶端硬隔離仍需未來將 matches 正規化為獨立文件。",
    permissionImpact:"super_admin／admin 全桌操作；staff 啟用限制後只操作被指派 Court；community 房維持房主全權且不使用官方裁判分桌。",
    publicSummary:"加入 Court 裁判責任綁定與多人同步保護，玩家可看到當桌裁判，賽後判決可持續追溯實際確認人。"
  },
  {
    version:"v13.26.2", date:"2026/09/10", time:"18:46",
    title:"對戰表產生後停留在人員管理",
    updateLevel:"patch", updateLevelLabel:"操作流程優化",
    added:[],
    changed:["產生對戰表與重新抽籤產生對戰表成功後，不再自動切換到『對戰表』分頁，固定留在『人員管理』，方便主辦連續確認名單、重抽並直接使用相鄰的『賽事開始』按鈕"],
    fixed:["修正產生／重新產生對戰表後強制跳頁，造成現場操作需要再切回人員管理的流程中斷"],
    environment:"BXH ARENA 單檔 HTML + Firebase",
    deployStatus:"只需更新 v13.26.2 index.html；Firestore Rules 沿用 v13.24.6",
    firebaseImpact:"無資料結構變更。",
    securityRulesImpact:"無變更。",
    permissionImpact:"無變更。",
    publicSummary:"產生或重新產生對戰表後，畫面留在人員管理，方便直接重抽或開始賽事。"
  },
  {
    version:"v13.26.1", date:"2026/09/10", time:"17:55",
    title:"封存雲端後援修復／本機容量容錯",
    updateLevel:"patch", updateLevelLabel:"封存可靠性",
    added:["封存時若本機 storage 寫入失敗，只要賽事已有 cloudCode，系統會先主動重新連線 Firebase，再以雲端完整賽事狀態作為完成封存的主要後援","『儲存並暫停』改為等待實際儲存結果後才顯示成功，不再在儲存失敗時誤報已儲存"],
    changed:["雲端賽事的本機歷史資料改視為可重建快取；本機 quota 滿時不再直接阻斷完成封存","saveState 在純本機模式改回傳真實本機寫入結果，讓呼叫端可正確判斷失敗"],
    fixed:["修復 iPhone／LINE WebView 本機儲存額度不足時，即使賽事已有 Firebase 雲端房間仍可能顯示『目前沒有可用的雲端備份』而無法完成封存","修復雲端短暫斷線時封存流程未先重新 connect 就直接判定沒有雲端後援的問題"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.26.1 index.html；Firestore Rules 沿用 v13.24.6", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"本機容量不足時改以 Firebase 雲端完成封存，並修正儲存成功提示的真實性。"
  },
  {
    version:"v13.26.0", date:"2026/09/10", time:"17:45",
    title:"BXH CALL 智慧叫號 Phase 1／動態 ETA",
    updateLevel:"minor", updateLevelLabel:"玩家賽程提醒",
    added:["我的賽程新增每場獨立『智慧叫號』開關，玩家可自行決定是否啟用","新增 BXH CALL 狀態卡：顯示下一場戰鬥台、對手、前方場數與預估等待時間","新增 3 場／1 場兩段式頁內提醒與支援裝置震動，避免過度通知","啟用智慧叫號的賽事會每 20 秒重新讀取公開賽事狀態，持續更新 ETA"],
    changed:["ETA 先以每場 180 秒為基準；進行中場次依目前最高比分動態縮短剩餘估時，3 分賽點狀態會明顯降低預估等待時間","智慧叫號偏好目前儲存在本機裝置，不新增 Firestore 欄位；背景 Web Push／PWA 通知保留後續階段"],
    fixed:[],
    environment:"BXH ARENA 單檔 HTML + Firebase",
    deployStatus:"只需更新 v13.26.0 index.html；Firestore Rules 沿用 v13.24.6",
    firebaseImpact:"無資料結構變更；只讀既有 publicTournaments 公開安全鏡像。",
    securityRulesImpact:"無變更。",
    permissionImpact:"無變更。",
    publicSummary:"玩家可在我的賽程開啟 BXH CALL 智慧叫號，查看倒數場數與動態預估上場時間。"
  },
  {
    version:"v13.25.0", date:"2026/09/10", time:"13:40",
    title:"身份工具列 Portal 化／名單可讀性與固定 OG PNG",
    updateLevel:"minor", updateLevelLabel:"UX 穩定化",
    added:["BUG 008 再開：身份下拉改為 document-level fixed overlay，層級固定高於 Header 與 sticky 主導覽，不再被『賽事管理／天梯排行』列遮蔽","名單桌面表格新增逐列分隔線與 hover 導引；手機選手卡片新增卡片間距與詳細資料內部分隔，提升大量名單掃讀性","固定 OG 分享圖正式改用已驗證可開啟的 https://memoryalwaysbibo.github.io/index.html/bxh-arena-og-image.png"],
    changed:["玩家／工作人員／管理員共用同一身份晶片與下拉操作模型；玩家登出持續收斂在身份選單內","帳號下拉定位改依身份晶片 getBoundingClientRect 即時計算，支援 iPhone Safari／LINE WebView 捲動與旋轉後重新定位","發布前預覽沿用結構化資訊卡並補強資訊列層次"],
    fixed:["修復帳號下拉雖提高 z-index 仍受父層 stacking context 限制、被 sticky 導覽遮蔽的根因","修復 OG meta 仍指向不存在 BXH_ARENA_SHARE JPG 路徑，改指向目前已實際部署成功的固定 PNG","改善正取／備取／取消名單人數增加時資料列彼此黏在一起、閱讀容易串行的問題"],
    environment:"BXH ARENA 單檔 HTML + Firebase",
    deployStatus:"更新 v13.25.0 index.html；固定 OG PNG 已獨立部署，不需隨版本重傳；Firestore Rules 沿用 v13.24.6",
    firebaseImpact:"無資料結構變更。",
    securityRulesImpact:"無變更，沿用 v13.24.6。",
    permissionImpact:"無角色權限變更。",
    publicSummary:"統一身份工具列層級、強化大量名單可讀性，並正式切換固定 OG PNG 分享圖。"
  },

  {
    version:"v13.24.9", date:"2026/09/10", time:"11:35",
    title:"玩家身份晶片統一／報名名單行動版卡片化／固定 OG 分享圖",
    updateLevel:"patch", updateLevelLabel:"UX 與分享穩定性",
    added:["玩家模式導入與管理端一致的身份晶片下拉選單，會員資料、管理模式切換、返回系統首頁與登出集中於同一入口","報名管理在 768px 以下改為選手卡片，主資訊優先顯示，詳細聯絡資料以展開／收合查看","COMPLETE 包新增 BXH_ARENA_SHARE 固定分享圖資料夾，供所有後續版本共用同一 OG 圖網址"],
    changed:["移除玩家模式獨立 Session Bar 與獨立 Header 登出按鈕，改由身份晶片統一承載帳號操作","正取／備取／已取消在手機空名單時改為簡潔空狀態，不再輸出空表頭","og:image、og:image:secure_url 與 twitter:image 改指向永久固定 BXH_ARENA_SHARE/bxh-arena-og-image.jpg，不再綁版本資料夾"],
    fixed:["改善手機報名名單多欄位擠壓、電話與 Email 難閱讀及必須橫向滑動的問題","避免刪除舊版本部署資料夾時連帶造成 LINE OG 分享圖 404"],
    environment:"BXH ARENA 單檔 HTML + Firebase",
    deployStatus:"更新 v13.24.9 index.html；首次需另外建立 BXH_ARENA_SHARE 並上傳 bxh-arena-og-image.jpg；Firestore Rules 沿用 v13.24.6",
    firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。",
    publicSummary:"玩家帳號操作改為統一身份晶片，手機報名名單改為卡片化，同時將 LINE 分享圖改為永久固定資源網址。"
  },
  {
    version:"v13.24.8", date:"2026/09/10", time:"11:25",
    title:"帳號工具選單頂層修復",
    updateLevel:"patch", updateLevelLabel:"Header stacking context hotfix",
    added:["帳號工具選單開啟時，整個 sticky header 會升至獨立高層 stacking context，確保選單永遠覆蓋下方頁面內容與功能列"],
    changed:["stickytop 不再使用 overflow:hidden 裁切帳號 dropdown；水平溢位仍交由各自 nav.tabs 管理","帳號選單 z-index 與父層 sticky header 層級同步提高，避免只有子元素提高 z-index 卻仍被父 stacking context 壓住"],
    fixed:["修復最高管理員／管理員／工作人員點開帳號工具欄後，選單被賽事頁面、狀態列或其他 sticky 元件遮蔽的問題"],
    environment:"BXH ARENA 單檔 HTML + Firebase",
    deployStatus:"只需更新 v13.24.8 index.html；Firestore Rules 沿用 v13.24.6",
    firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。",
    publicSummary:"帳號工具選單固定顯示在全頁最上層，不再被下方介面遮蔽。"
  },
  {
    version:"v13.24.7", date:"2026/09/10", time:"11:25", title:"發布預覽手機回程修復／OG 分享圖回歸", updateLevel:"patch", updateLevelLabel:"行動版發布流程修復",
    added:["發布前預覽 modal 加入手機 viewport 高度限制與獨立垂直捲動，長內容不再把取消／確認按鈕推到畫面外","發布確認操作列改為 sticky 固定在 modal 底部，iPhone／LINE WebView 可隨時取消或確認","COMPLETE 部署包重新納入 bxh-arena-og-image.jpg"],
    changed:["通用 modal overlay 改為可垂直捲動並支援 100dvh／100vh fallback，避免 Safari 動態工具列造成可視區錯判","Open Graph og:image／og:url／twitter:image 更新為 v13.24.7 實際部署路徑，圖片格式統一為 JPEG"],
    fixed:["修復 iPhone 發布前預覽內容過長時 modal 超出 viewport，完成發布流程後看似卡住、無法返回的問題","修復新版部署包漏帶 OG 分享圖且 meta 長期指向 v13.19.7，造成 LINE 分享預覽圖片時有時無的問題"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"更新 v13.24.7 index.html 並將 bxh-arena-og-image.jpg 一起部署；Firestore Rules 沿用 v13.24.6", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更，沿用 v13.24.6。", permissionImpact:"無變更。", publicSummary:"修復手機發布預覽卡住與 LINE 分享圖遺失，強化行動版 modal 可返回性。"
  },
  {
    version:"v13.24.6", date:"2026/09/10", time:"11:10",
    title:"工作人員發布權限／發布前預覽卡片化",
    updateLevel:"patch", updateLevelLabel:"staff 發布權限與 UX",
    added:["在職 staff 可建立並正式發布 BXH 官方賽事；staff 建立的新賽事會自動將本人加入 assignedStaffUids，確保後續只能管理自己建立或被指派的賽事","發布前預覽改為結構化資訊卡，欄位分列呈現，手機版自動換行，不再顯示字面 \\n"],
    changed:["canCreateOfficialTournament 擴充至 active staff；staff 可建立空白賽事、設定一般／積分賽事並完成架構發布","Firestore Rules 新增 staff 官方賽事建立分支：必須 createdBy 為本人、eventAuthority=official，且 assignedStaffUids 必須包含本人；publicTournaments 只能建立對應於本人剛建立的正式賽事公開鏡像"],
    fixed:["修復工作人員可填寫賽事設定但無法發布的權限落差","修復發布前預覽將 \\n 顯示成一般文字的排版問題"],
    environment:"BXH ARENA 單檔 HTML + Firebase",
    deployStatus:"需同步部署 v13.24.6 index.html 與 firestore_v13.24.6.rules",
    firebaseImpact:"無資料結構遷移；staff 新建正式賽事會自動寫入本人 UID 至 assignedStaffUids。",
    securityRulesImpact:"新增受限 staff create 權限，未放寬既有賽事的任意管理、刪除或天梯結算權限。",
    permissionImpact:"active staff 可建立／發布正式賽事；只能持續管理自己建立或已被指派的賽事。",
    publicSummary:"開放工作人員建立並發布正式賽事，同步強化 Firestore 權限邊界與發布前預覽。"
  },
  {
    version:"v13.24.5", date:"2026/09/10", time:"10:25",
    title:"工作人員賽事建立權限 UX／雲端診斷修正",
    updateLevel:"patch", updateLevelLabel:"權限一致性",
    added:["新增 ACCESS LIMITED 狀態：Firebase 已連線但目前帳號權限不足時，以金色權限狀態顯示，不再誤判為 LINK ERROR","工作人員在賽事管理與賽事設定中會看到明確權限提示，無法建立新的正式賽事"],
    changed:["雲端連線測試改為角色安全的 Firestore 讀取測試，不再用建立 tournaments/_bxh_diagnostic_ping 當作連線判斷，避免 staff 因正常 Rules 被誤判為雲端故障","新增正式賽事權限統一以 super_admin/admin 為準；staff 僅管理被指派的既有賽事"],
    fixed:["BUG 009：修復 staff 可以走完整新增／發布 UI，最後才被 Firestore permission-denied 拒絕的前後端權限不一致","BUG 010：修復 permission-denied 被顯示成『雲端連線失敗／LINK ERROR』的錯誤診斷"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.24.5 index.html；Firestore Rules 沿用 v13.24.2", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"沒有擴權；super_admin/admin 可建立正式賽事，staff 僅可管理被指派賽事。", publicSummary:"修正工作人員新增賽事權限 UI 與雲端連線誤判。"
  },
  {
    version:"v13.24.4", date:"2026/09/10", time:"02:40",
    title:"COMMUNITY 計分雲端一致性／賽事大廳快取修復",
    updateLevel:"patch", updateLevelLabel:"雲端同步穩定性",
    added:["雲端狀態現在同時反映寫入成功與否；連線存在但賽事狀態寫入失敗時會切換為 LINK ERROR，不再誤顯示『雲端同步正常』","正式確認比分／簡易判定前會要求前序雲端狀態寫入成功，若仍未同步則阻止送出並保留本機比分"],
    changed:["COMMUNITY 一般賽事的 pushUpdate 不再把 assignedStaffUids 寫入私人 tournaments 文件，避免觸發 community owner Rules 禁止修改工作人員欄位的限制","正式賽事完成架構並發布、更新並重新發布，以及玩家建立一般賽事後，都會主動失效賽事大廳快取，下一次進入大廳強制重新查詢 publicTournaments"],
    fixed:["修復 COMMUNITY 房間建立後第一批狀態同步因 assignedStaffUids 欄位被 Rules 拒絕，造成雲端私人賽事仍停留在空白對戰表，計分到後續場次時誤報『雲端找不到此場比賽』","修復同一瀏覽器先看過賽事大廳、再建立或發布積分賽事後，publicTournamentsCache 未失效而導致『等待開始／待報名』仍看不到新賽事的問題"],
    environment:"BXH ARENA 單檔 HTML + Firebase",
    deployStatus:"只需更新 v13.24.4 index.html；Firestore Rules 沿用 v13.24.2",
    firebaseImpact:"無資料結構變更。",
    securityRulesImpact:"無變更，沿用 v13.24.2。",
    permissionImpact:"無變更。",
    publicSummary:"修復一般賽事計分途中雲端資料落後，以及新發布積分賽事在大廳因舊快取看不到的問題。"
  },
  {
    version:"v13.24.3", date:"2026/09/10", time:"02:25",
    title:"COMMUNITY 建房 permission-denied 真因修復",
    updateLevel:"patch", updateLevelLabel:"玩家建房修復",
    added:["玩家建立一般賽事時，房號碰撞檢查改讀 publicTournaments 公開鏡像，不再預讀無權限的私人 tournaments 文件"],
    changed:["createCommunityRoom 的代碼產生流程不再呼叫 private docExists(code)；公開鏡像不存在後才進入既有原子 WriteBatch 建房"],
    fixed:["修復玩家在真正執行建房 Batch 之前，就因 docExists() 嘗試 get tournaments/{code} 而被 Firestore Rules 拒絕，導致畫面持續顯示 permission-denied 的問題"],
    environment:"BXH ARENA 單檔 HTML + Firebase",
    deployStatus:"只需更新 v13.24.3 index.html；Firestore Rules 沿用已發布的 v13.24.2",
    firebaseImpact:"無資料結構變更。",
    securityRulesImpact:"無變更，沿用 v13.24.2。",
    permissionImpact:"無變更。",
    publicSummary:"修復玩家建立一般賽事前置房號檢查誤讀私人集合而被 permission-denied 的真正原因。"
  },
  {
    version:"v13.24.2", date:"2026/09/10", time:"02:25", title:"玩家建房原子寫入 Rules 修復", updateLevel:"patch", updateLevelLabel:"Firestore Rules Hotfix",
    added:["Firestore Rules 新增 tournamentExistsAfterFor / tournamentDataAfterFor，讓 publicTournaments 建立時可驗證同一個 WriteBatch 內剛建立的 tournaments 文件"],
    changed:["community 一般賽事的 publicTournaments create 權限由 exists/get 改為 getAfter 驗證，與 v13.24.1 的原子 WriteBatch 建房流程一致","permission-denied 提示更新為要求發布 v13.24.2 Rules"],
    fixed:["修復 v13.24.1 使用 WriteBatch 同時建立 tournaments/publicTournaments 時，Rules 仍用 exists/get 讀取批次前狀態，導致 publicTournaments 永遠判定對應 tournaments 尚不存在而整批 permission-denied 的問題"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"需同步部署 v13.24.2 index.html 與 firestore_v13.24.2.rules", firebaseImpact:"無資料結構變更。", securityRulesImpact:"publicTournaments community create 改用 getAfter 驗證同批次 tournaments 文件。", permissionImpact:"無擴權；仍只允許本人建立自己的 community 一般賽事。", publicSummary:"修正玩家建立一般賽事被 Firestore Rules 拒絕的真正根因。"
  },
  {
    version:"v13.24.1", date:"2026/09/10", time:"02:20", title:"一般賽事建立失敗診斷／原子建立修復", updateLevel:"patch", updateLevelLabel:"Firebase 建房穩定性",
    added:["一般賽事建立失敗時直接顯示 permission-denied／unauthenticated／network 等實際錯誤分類，不再只顯示模糊的『請確認 Firebase 連線與 Rules』","建立 community 房時將 tournaments 與 publicTournaments 兩份文件改為同一個 Firestore WriteBatch 原子提交，避免第一份成功、第二份失敗後留下半套房間資料"],
    changed:["createCommunityRoom 不再吞掉 Firebase 原始例外並回傳 null；錯誤會上拋給 UI 層做明確判斷","若 Firestore 回傳 permission-denied，介面會直接提示確認 v13.23.0 Rules 是否已發布"],
    fixed:["修復一般賽事建立失敗時無法判斷究竟是連線、登入或 Rules 權限問題的診斷盲點","避免建立公開鏡像失敗時殘留孤立 tournaments 文件"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"更新 v13.24.1 index.html；若目前 Firebase 尚未發布 v13.23.0 Rules，必須同步發布 firestore_v13.23.0.rules", firebaseImpact:"無資料結構變更；community 建房改用原子 WriteBatch。", securityRulesImpact:"規則內容本身無新增，但此功能依賴 v13.23.0 Rules 的 community owner 權限。", permissionImpact:"無新增權限。", publicSummary:"一般賽事建房改為原子寫入並顯示真正的 Firebase 錯誤原因，方便立即辨識 Rules 未發布或登入／連線問題。"
  },
  {
    version:"v13.24.0", date:"2026/09/10", time:"02:16", title:"玩家中心導覽整併／BUG 008 登出永久可達", updateLevel:"minor", updateLevelLabel:"玩家 UX 重構",
    added:["玩家主導覽精簡為六項：賽事大廳／我的賽程／我的房間／戰績／天梯排行／會員資料","賽事大廳直接整合原『賽事資訊』的搜尋、日期、地區與賽制篩選，不再需要第二個重複的賽事入口","賽事大廳狀態統一拆分為比賽中、結算中、報名中、等待開始、已結束／已取消","BUG 008 第二層修復：手機與平板新增獨立玩家 Session Bar，登出鍵不再依賴 Header 剩餘寬度，任何窄 viewport 都永久可達"],
    changed:["『已報名』正式更名為『我的賽程』，定位為玩家接下來的正取／備取／報到與開賽資訊中心","『我的主辦』正式更名為『我的房間』，保留一般賽事建立、房間管理與主辦歷史功能","移除玩家主導覽中的獨立『賽事資訊』項目；舊 find 分頁識別仍做相容導回賽事大廳，不影響舊快取或既有事件","賽事大廳與原賽事資訊共用同一份 publicTournaments 資料與篩選狀態，避免重複查詢與重複資訊"],
    fixed:["修復 v13.23.10 在特定手機寬度、字體縮放或 WebView 下 Header 登出鍵仍可能被擠出／看不到的問題","降低玩家導覽項目過多造成手機橫向捲動與功能重疊的認知負擔"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.24.0 index.html；Firestore Rules 沿用 v13.23.0", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"玩家端賽事入口整併為單一賽事大廳，導覽精簡成六項，並以獨立 Session Bar 徹底修復手機登出入口消失。"
  },
  {
    version:"v13.23.10", date:"2026/09/10", time:"01:18", title:"BUG 008 登出入口修復／BXH LIVE LINK 競技化", updateLevel:"patch", updateLevelLabel:"Header 響應式與競技 UI",
    added:["BUG 008：玩家登出入口改為所有 viewport 永久可達，不再於 900px 以下直接 display:none","玩家 Header 新增 player-header-actions 響應式動作區；手機直式時自動換到第二列靠右，不與 Logo／品牌文字互相擠壓","雲端狀態模組正式定名 BXH LIVE LINK；加入 LIVE SYNC／CONNECTING／LINK ERROR／OFFLINE 英文競技狀態與中文副標","正常連線狀態改為綠色光點沿能量軌道由左至右移動，途中向上跳一次並帶柔和綠色光暈"],
    changed:["頁首連線模組由一般狀態線改為黑金 HUD 競技中控台風格，加入短金色切角、狀態 Kicker 與更清楚的視覺層級","清除前版生命線 CSS 殘留的錯誤 keyframe 片段，避免不同瀏覽器解析差異"],
    fixed:["修復玩家登出鍵隨視窗縮小、iPhone／平板 breakpoint 切換後消失的問題","修復 Header 動作按鈕在窄 viewport 可能被品牌區擠出畫面或遭 overflow 裁切的風險"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.23.10 index.html；Firestore Rules 沿用 v13.23.0", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"修復手機／縮小視窗登出入口消失，並將頁首雲端狀態升級為 BXH LIVE LINK 競技中控台。"
  },
  {
    version:"v13.23.9", date:"2026/09/10", time:"01:10", title:"封測穩定性清掃／BUG 005–007", updateLevel:"patch", updateLevelLabel:"封測除錯",
    added:["BUG 006：新增橫向導覽位置保存，主導覽／玩家導覽在手機滑到後段後切換分頁不再跳回最左側","BUG 007：浮水印內容新增獨立前景層 bracket-wm-content，搭配 isolation:isolate 鎖定 Safari stacking context","行動版通用 Grid/Flex 防爆版面規則，補強 min-width:0、max-width:100% 與長字串換行"],
    changed:["viewport 保存機制除了 window scrollX/scrollY，也同步保存 nav.tabs、玩家上方分頁列與遊客分頁列的 scrollLeft","BUG 005 相關帳號選單維持既有 v13.23.2 行動版配置，另補 pointer/z-index/viewport 邊界防護做回歸強化"],
    fixed:["BUG 007：修復 iPhone Safari 上 BXH Logo 浮水印可能跑到卡片與文字上層遮住內容","BUG 006：修復手機橫向功能列點選後回到最前面的問題","補強部分卡片／Grid 在窄螢幕下可能因內容撐寬造成的視覺破版"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.23.9 index.html；Firestore Rules 沿用 v13.23.0", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"本版只做封測穩定性修復：浮水印圖層、手機橫向導覽位置與小螢幕版面硬化。"
  },
  {
    version:"v13.23.8", date:"2026/09/09", time:"19:30", title:"我的主辦查詢鏈路修復／光點生命線", updateLevel:"patch", updateLevelLabel:"雲端讀取修復",
    added:["頁首生命檢測線改為小光點沿線由左至右移動，光點具有綠色光暈並在行進途中向上跳一下","我的主辦讀取採公開賽事安全鏡像作為房間索引來源，再於進房時讀取完整私人賽事，避免玩家列表查詢被 Firestore 規則／索引限制卡住","主辦歷史改為獨立容錯讀取：歷史讀取失敗不再拖住目前主辦房間清單"],
    changed:["queryMyCommunityEvents 不再直接 collection query 私有 tournaments，而是沿用已可公開讀取的 publicTournaments visibility=public 單欄查詢後依 ownerUid/eventAuthority 過濾","我的主辦載入由 Promise.all 改為房間清單優先、歷史 allSettled 容錯，任何次要資料失敗都不再讓整頁逾時"],
    fixed:["修復 v13.23.7 在手機與電腦進入我的主辦皆可能逾時、重新連線仍無效的回歸問題","避免 private tournaments 的 list 規則需要同時證明 createdBy/ownerUid/eventAuthority 而造成玩家查詢失敗或等待"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.23.8 index.html；Firestore Rules 沿用 v13.23.0", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"修復我的主辦逾時回歸，並將雲端狀態動畫改成帶綠色光暈的小光點生命線。"
  },
  {
    version:"v13.23.7", date:"2026/09/09", time:"19:30", title:"手機我的主辦讀取修復／生命檢測線", updateLevel:"patch", updateLevelLabel:"行動版連線修復",
    added:["頁首雲端正常狀態改為生命檢測線：由左至右掃描，途中有一次 ECG 式向上跳動","我的主辦首次讀取加入逾時保護與失敗重試，不再可能無限停留在『連線中』","我的主辦賽事與歷史資料改為平行讀取，縮短手機首次等待時間"],
    changed:["過期 COMMUNITY 房間清理改為背景執行，不再阻塞玩家進入『我的主辦』","手機 WebView／LINE 內建瀏覽器讀取 Firestore 時，任何單一步驟超時都會離開 loading 狀態並顯示重試按鈕"],
    fixed:["修復手機版進入『我的主辦』時 communityEventsLoading 可能因 Firestore/WebView 請求長時間未返回而永遠保持 true 的問題"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.23.7 index.html；Firestore Rules 沿用 v13.23.0", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"手機版我的主辦不再無限卡連線中；頁首改為 ECG 生命檢測式雲端狀態線。"
  },
  {
    version:"v13.23.6", date:"2026/09/09", time:"18:49", title:"玩家端賽事大廳優化／雲端連線動態指示", updateLevel:"patch", updateLevelLabel:"玩家介面優化",
    added:["玩家／遊客／主辦一般賽事頁首的品牌短線改為雲端狀態動態線，依連線狀態顯示綠／金／紅／灰四種視覺回饋","新增頁首小型連線狀態文字：雲端同步正常／連線中／雲端異常／離線模式，讓玩家可快速判斷目前是否正常連線","賽事大廳手機版進一步優化：頁首改為卡片式區塊、重新整理按鈕可全寬顯示、展開卡內按鈕改為窄螢幕更易操作","比賽房卡在手機版調整資訊排列，房間標籤、狀態與展開區的閱讀節奏更順暢"],
    changed:["既有黃色品牌短線保留為基底，但由固定裝飾改為狀態導向的連線指示元件","雲端狀態不再只依賴是否已加入賽事代碼；玩家首頁的公開資料讀取、我的主辦、天梯等同步流程也會反映於頁首連線提示"],
    fixed:["改善玩家端對『是否真的有連到雲端』缺乏明確提示的問題，避免使用者誤判目前是正常同步還是離線狀態"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.23.6 index.html；Firestore Rules 沿用 v13.23.0", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"玩家端頁首新增雲端連線動態線，並優化賽事大廳手機閱讀與操作節奏。"
  },
  {
    version:"v13.23.5", date:"2026/09/09", time:"18:21", title:"操作後視窗跳回頁首修復", updateLevel:"patch", updateLevelLabel:"操作體驗修復",
    added:["修復按下確認、裁判判定、比分操作、設定選項與其他同頁操作後，畫面重新渲染導致捲動位置跳回頁首的問題","新增全域同頁面 viewport 保留機制：只有在同一個 appPhase／分頁／賽事內容中重新 render 時才恢復原捲動位置","切換主分頁、玩家分頁、一般賽事房間分頁或切換不同賽事時不強制保留舊捲動位置，避免把新頁帶到不合理位置","採立即還原 + 雙 requestAnimationFrame + 延遲校正，降低 DOM 重建與圖片/版面重新計算造成的二次跳動"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.23.5 index.html；Firestore Rules 沿用 v13.23.0", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"同頁操作後保持目前閱讀／操作位置，不再每次跳回頁首。"
  },
  {
    version:"v13.23.4", date:"2026/09/09", time:"15:12", title:"iPhone 直式會員資料強制單欄與快取辨識", updateLevel:"patch", updateLevelLabel:"行動版硬修復",
    added:["會員資料在手機直式與 700px 以下改為強制單欄，不再依賴雙欄 Grid，從結構上杜絕右側欄位超出 viewport","html/body/#app/player-main/panel 全面加入水平溢出保護，會員資料每張 stat-box 強制 width/max-width 100%","會員資料長字串一律允許 anywhere 斷行，Email 等內容不再撐寬頁面","會員資料標題與玩家品牌列新增 v13.23.4 版本標記，方便確認手機實際載入的是新版而非 Safari/LINE/GitHub Pages 快取","加入 no-cache meta 提示；若手機仍顯示舊版，可用網址附加 ?v=13234 強制重新取得 index.html"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.23.4 index.html；Firestore Rules 沿用 v13.23.0", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"手機直式會員資料改為單欄並加入版本標記，排除欄位遮蔽與舊快取誤判。"
  },
  {
    version:"v13.23.3", date:"2026/09/09", time:"14:38", title:"iPhone 直式會員資料欄位溢出修復", updateLevel:"patch", updateLevelLabel:"行動版 Grid 修復",
    added:["修復 iPhone 15 Pro Max 直式會員資料卡左右欄比例失衡、右欄超出畫面的問題","根因為 CSS Grid 的 1fr 欄位仍受 min-content 寬度限制，Email 等不可自然斷行的長字串會把左欄撐大並擠壓右欄","全站 grid-2/grid-3/grid-4 改為 minmax(0,1fr)，讓 Grid 欄位可真正縮進 viewport","stat-box 加入 min-width:0 / max-width:100% / overflow 防護，長文字改為可斷行","會員資料 Email 與所在地區改為跨兩欄顯示；其餘資料在手機直式維持等寬雙欄","360px 以下超窄裝置自動改為單欄，避免任何欄位被擠壓"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.23.3 index.html；Firestore Rules 沿用 v13.23.0", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"修復 iPhone 直式會員資料欄位因長 Email 撐開 CSS Grid 而超出畫面的問題。"
  },
  {
    version:"v13.23.2", date:"2026/09/09", time:"14:30", title:"iPhone 直式管理面板與帳號選單修復", updateLevel:"patch", updateLevelLabel:"行動版版面修復",
    added:["修復 iPhone 直式時管理員頂部列被內容撐寬、右側帳號控制被遮住或落在 viewport 外的問題","手機版頂部管理列允許換行，帳號按鈕固定成第二列靠右，確保『帳號管理／切換至玩家模式／登出』等選單可正常叫出","帳號下拉選單限制在 viewport 內並提高 z-index，不再被主內容或導覽列遮住","帳號管理新增帳號表單在 640px 以下改為單欄，Email／角色等欄位不再跑出畫面","帳號列表改為只有表格區本身可左右滑動，不再把整個頁面與 sticky header 一起撐寬","帳號按鈕新增下拉箭頭提示，行動版操作意圖更清楚"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.23.2 index.html；Firestore Rules 沿用 v13.23.0", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"修復 iPhone 直式管理頁欄位跑版與帳號／身分切換選單被遮住。"
  },
  {
    version:"v13.23.1", date:"2026/09/09", time:"14:08", title:"玩家資料編輯視窗事件修復", updateLevel:"patch", updateLevelLabel:"會員資料操作修復",
    added:["修復會員資料編輯視窗內『儲存資料』與『取消』按鈕完全無反應","根因為 modal-box 使用 onclick=event.stopPropagation()，阻斷全站 data-action 的 document 事件委派；已移除該阻斷","遮罩關閉改為只在點擊遮罩本身時觸發，點擊表單內容不會誤關閉","新增 Esc 關閉會員資料編輯視窗","若登入狀態失效或會員資料服務尚未載入，儲存時改顯示明確錯誤，不再靜默無反應"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.23.1 index.html；Firestore Rules 沿用 v13.23.0", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"修復玩家會員資料編輯視窗按鈕與 Esc 無反應問題。"
  },
  {
    version:"v13.23.0", date:"2026/09/09", time:"13:10", title:"玩家資料編輯／本名與遊戲 ID／賽事名稱模式", updateLevel:"minor", updateLevelLabel:"會員資料與報名顯示",
    added:["會員資料『編輯資料』正式啟用，不再是占位功能","玩家資料拆分為本名與遊戲 ID；本名必填供 BXH 後台核對，遊戲 ID 可自行設定，未設定時自動使用本名","會員資料新增手機、出生年月日、性別、所在地區、個人名稱偏好與資料完整度","既有帳號不需重新申辦；原 realName 直接沿用為本名，原 nickname/displayName 自動相容為遊戲 ID，玩家只需進入會員資料補齊即可","玩家修改本名後 realNameVerified 自動變為 false，最高管理員可在帳號管理頁確認本名","賽事線上報名設定新增『參賽名稱顯示』：使用本名／使用遊戲 ID，預設使用本名；遊戲 ID 空白時 fallback 本名","報名 Transaction 會保存 realName、gameId、displayName、nameMode 快照，避免玩家日後改名造成歷史賽事名稱跟著改變","報名管理後台同時顯示『顯示名稱／本名／遊戲 ID』，方便主辦核對本人","載入線上報名名單進對戰系統時使用該場 displayName，而不是永遠強制本名"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"需部署 v13.23.0 index.html 與 firestore_v13.23.0.rules", firebaseImpact:"users 新增 gameId/birthDate/gender/region/preferredNameMode/realNameVerified 等欄位；registrations 新增 gameId/displayName/nameMode 快照；tournaments/publicTournaments 新增 participantNameMode。", securityRulesImpact:"更新 users 自助建立/修改白名單、報名快照欄位白名單與 participantNameMode 公開欄位；玩家自行修改本名時只能把驗證狀態降為待確認，不能自行標記已確認。", permissionImpact:"最高管理員可確認玩家本名；玩家只能編輯自己的會員資料，無法自行取得本名已確認狀態。", publicSummary:"玩家可編輯會員資料並設定遊戲 ID；主辦可決定賽事使用本名或遊戲 ID，預設本名。"
  },
  {
    version:"v13.22.3", date:"2026/09/09", time:"12:59", title:"封測 BUG 001–004 修復", updateLevel:"patch", updateLevelLabel:"iPhone 與賽事流程修正",
    added:["BUG 001：未按開始賽事前，裁判台比分、簡易判定、確認結果、暫停、跳過與進行中狀態全部鎖定；rebuildCourtAssignments 不再於產生對戰表後自動把比賽設為 in_progress","BUG 002：比分一旦達到獲勝條件即停止接受新增得分；取消確認視窗後仍維持得分鎖定，可選擇確認結果或撤銷上一筆；另加入單場 6 分硬上限","BUG 003：從賽事大廳進入公開觀賽後，上方固定顯示『返回賽事大廳』，不再進入只能重新登入的死胡同","BUG 004：iPhone 報名管理表格改為容器內橫向滑動，強制主 App／Sticky Header 維持 100vw，不再因 Email／報名時間欄位撐寬整個頁面造成標題列縮圖與右側破版","新增手機報名表格『左右滑動查看完整報名資料』提示"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.22.3 index.html；Firestore Rules 沿用 v13.22.0／v13.22.2，無需變更", firebaseImpact:"無集合或欄位變更。", securityRulesImpact:"無變更。", permissionImpact:"比賽未開始前所有比賽結果異動在 UI 與函式層雙重阻擋。", publicSummary:"修復封測回報的未開賽可計分、比分無限疊加、觀賽無返回入口與 iPhone 報名管理破版。"
  },
  {
    version:"v13.22.2", date:"2026/09/09", time:"07:38", title:"封存儲存容錯修復", updateLevel:"patch", updateLevelLabel:"封存可靠性",
    added:["修復賽事完成時顯示『封存失敗：無法建立賽事快照』後整場退回未封存的問題","將本機完整快照與賽事索引寫入拆開檢查，不再把索引寫入失敗誤判成整場賽事資料遺失","若本機瀏覽器儲存空間不足但 Firebase 雲端可用，允許改由雲端完成正式封存；本機歷史可透過既有雲端歷史同步機制重新建立","只有本機完整快照失敗且雲端也無法保存時，才會阻止封存並保留結算中狀態","補強封存失敗提示，區分本機空間不足、本機索引失敗、雲端失敗與雙端皆失敗"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需更新 v13.22.2 index.html；Firestore Rules 無變更", firebaseImpact:"無集合或欄位變更。", securityRulesImpact:"無變更。", permissionImpact:"無變更。", publicSummary:"修復完成賽事時因瀏覽器本機儲存失敗而無法封存；有 Firebase 雲端房間時可由雲端完成封存。"
  },
  {
    version:"v13.22.1", date:"2026/09/09", time:"07:38", title:"裁判台標準計分雙側版面修復", updateLevel:"patch", updateLevelLabel:"裁判台排版修正",
    added:["修復標準計分模式右側玩家區被壓縮成窄欄、按鈕文字直向換行的問題","根因為 v13.22.0 的 ref-vs-arena 採三欄 A / VS / B Grid，但標準計分 HTML 遺漏中間 VS 元素，導致右側玩家誤佔固定 64px 的中間欄","補回標準計分的 VS 中央欄，左右玩家重新各佔等寬 1fr","加入 side-panel min-width:0 / width:100% 與計分按鈕 white-space:nowrap 防護，避免同類擠壓","四戰鬥台桌面模式同步縮小 VS 中央欄與 gap，確保四台同時顯示仍保持左右對稱"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"只需部署 v13.22.1 index.html；Firestore Rules 沿用 v13.22.0", firebaseImpact:"無", securityRulesImpact:"無", permissionImpact:"無", publicSummary:"修復裁判台標準計分模式右側玩家計分區被壓縮的版面 BUG。"
  },
  {
    version:"v13.22.0", date:"2026/09/09", time:"02:40", title:"賽事大廳重構／房間狀態／裁判工作站／我的執勤", updateLevel:"minor", updateLevelLabel:"平台介面與資料一致性",
    added:["玩家未登入入口與登入後玩家中心移除管理型雲端同步／房間代碼工具列","賽事大廳小卡縮小，第一層固定顯示房名、房主、比賽時間、房間狀態與 OFFICIAL／COMMUNITY 標籤；其他資料改為展開","公開賽事大廳納入玩家 COMMUNITY 一般賽事，一般賽事僅查看／觀戰，不提供 BXH 官方線上報名與天梯","房間生命週期加入 waiting/報名中 → live/比賽中 → settling/結算中 → done/已結束，並保留 cancelled/已取消；狀態加入燈號","最後一場完成後先結算中，只有自動封存完成才切已結束","裁判台重構為裁判工作站，顯示裁判姓名、台次、輪次、本台完成場數、大型 VS 判定區與下一場預告","正式判定新增 confirmedByUid/confirmedByName/confirmedStation/confirmedTournamentCode","新增我的執勤，v13.22.0 起正式判定會寫入 staffActivityLogs/{uid}/matches","補修 v13.21.0 玩家一般賽事房主在抽籤、計分、暫停、跳過、重賽等函式仍被 hasAdminAccess 阻擋的殘留問題"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"需部署 v13.22.0 index.html 與 firestore_v13.22.0.rules；既有 Firestore TTL 設定維持不變", firebaseImpact:"新增 staffActivityLogs/{uid}/matches；publicTournaments 新增 hostName；tournamentPhase 新增 settling/cancelled。", securityRulesImpact:"新增 staffActivityLogs 個人讀寫規則，publicTournaments 白名單加入 hostName。", permissionImpact:"玩家一般房權限只對 owner 生效；官方天梯仍限 BXH 管理權限。", publicSummary:"賽事大廳改為精簡展開卡；加入房間燈號與結算中；裁判台升級工作站並建立工作人員個人執勤紀錄。"
  },
  {
    version:"v13.21.0", date:"2026/09/09", time:"01:40", title:"玩家一般賽事／我的主辦", updateLevel:"minor", updateLevelLabel:"平台功能",
    added:["玩家中心新增『我的主辦』，登入玩家可建立自己的雲端一般賽事","玩家房固定 eventAuthority=community、ladderMode=general、registrationEnabled=false；無 BXH 天梯結算與官方線上報名權限","玩家房可使用人員管理、單淘／雙敗／單循環、對戰表、裁判台、標準／簡易判定、即時戰況與完賽流程","玩家只能管理 createdBy/ownerUid 為自己的 community 房間；既有官方管理員權限不下放","完成一般賽事後寫入 communityHistories/{uid}/events/{code} 輕量主辦摘要，完整房間日後清理也不影響主辦紀錄","房間生命週期：空白房 7 天無操作、已建立或進行中 30 天無操作、完賽完整房 90 天後清理；若已排定未來活動且已有名單／對戰架構，至少保留到活動日後 14 天","tournaments/publicTournaments 寫入 expiresAt Timestamp，部署後可啟用 Firestore TTL 做真正的伺服器自動刪除；玩家每次開啟『我的主辦』也會補做自己過期房間清理","官方賽事不寫 expiresAt，不受玩家房自動清理影響","公開官方賽事大廳與官方管理清單會排除 community 房，避免玩家一般賽事混入 BXH 官方活動"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"需部署 v13.21.0 index.html 與 firestore_v13.21.0.rules；另依 TTL_SETUP 啟用 expiresAt TTL", firebaseImpact:"新增 communityHistories/{uid}/events 子集合；tournaments/publicTournaments 的玩家一般賽事新增 eventAuthority/ownerUid/createdByRole/lastActivityAt/expiresAt。", securityRulesImpact:"新增 community owner 專用讀寫規則，強制 community=general、registrationEnabled=false，且禁止修改任何 ladder 結算欄位。", permissionImpact:"玩家僅能管理自己的 community 一般賽事；BXH 官方／天梯權限維持 admin/super_admin。", publicSummary:"開放玩家建立一般賽事與保存自己的主辦紀錄；玩家賽事永不計 BXH 天梯，並具自動清理生命週期。"
  },
  {
    version:"v13.20.8", date:"2026/09/08", time:"18:56", title:"裁判台簡易判定雲端同步修復", updateLevel:"patch", updateLevelLabel:"比賽判定修正",
    added:["修復簡易判定正常選擇獲勝方卻出現『賽事資料已變更或不符合判定條件』的問題","根因為 Firestore confirmMatchTransaction 過去只把當場 winner/loser 寫進遠端 state，下一輪選手傳遞 rebuildPropagation 只在本機執行；因此畫面已顯示下一輪兩位選手，但雲端該 match 仍可能是 null／舊 playerId","新增 rebuildPropagationForState(remoteState)，在雲端 Transaction 驗證前先修復既有遠端晉級資料，送出結果後再於同一 Transaction 內完成下一輪選手傳遞與場地狀態","標準計分與簡易判定共用同一修復，避免下一輪送出時發生相同資料不同步","錯誤提示改為顯示 missing-players／invalid-selection／already-completed 等實際原因，後續若再發生可直接辨識問題類型"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"請以 v13.20.8 index.html 覆蓋 GitHub Pages；Firestore Rules 沿用 v13.20.7", firebaseImpact:"無新增欄位或集合；僅修正 confirmMatchTransaction 內送入遠端 state 的晉級傳遞完整性。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無變更。", publicSummary:"修復裁判台簡易判定在正常選擇勝方時因本機與雲端下一輪名單不同步而送出失敗。"
  },
  {
    version:"v13.20.7", date:"2026/09/08", time:"18:49", title:"自動報名 QR＋完賽狀態一致性修復", updateLevel:"minor", updateLevelLabel:"流程與資料一致性",
    added:["完成架構並發布後，報名網址直接顯示於設定頁下方","取消手動生成報名 QR；QR 自動產生並可直接點擊複製網址","修正舊 QR modal 的 onclick stopPropagation 阻斷文件層 data-action，這是舊複製按鈕按了沒反應的直接原因","新增 canonicalPublicTournamentPhase，若 bracketView 已 completed 或全部正式對戰完成，即使頂層 phase 還是 waiting，玩家端仍判定已結束並鎖定報名","getPublicTournamentFull／Summary 解析 bracketView 並覆寫陳舊 waiting/open","報名／取消／遞補 Transaction 增加 bracketView.archiveStatus=completed 防線","新增 repairTournamentLifecycle，以私人 tournaments/{code}.data 修復公開 tournamentPhase、registrationStatus 與 bracketView；管理端清單發現 completed/phase 不一致時自動修復","完成封存後再次執行 lifecycle repair"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"請以 v13.20.7 index.html 覆蓋 GitHub Pages，並同步發布 firestore_v13.20.7.rules", firebaseImpact:"不新增集合；公開 bracketView 增加安全生命週期欄位。", securityRulesImpact:"報名異動新增 archiveStatus != completed 防線。", permissionImpact:"已封存完成賽事即使舊 phase 陳舊，也禁止玩家報名／取消與 staff 遞補／取消。", publicSummary:"報名網址與 QR 改為發布後自動生成；修復複製按鈕與後台已完賽、玩家端仍報名中的狀態不一致。"
  },
  {
    version:"v13.20.6", date:"2026/09/08", time:"18:42", title:"賽事開始鎖定報名＋提前開賽確認", updateLevel:"minor", updateLevelLabel:"流程與權限修正",
    added:["賽事一旦確認開始，玩家端報名、備取、取消報名全部鎖定；賽事詳情、賽事大廳與『已報名』分頁同步移除取消入口並顯示鎖定狀態","管理端報名管理在賽事開始後改為唯讀，手動取消與備取遞補按鈕停用，action handler 也有第二層硬性阻擋","Firestore Transaction 層新增 tournamentPhase=live/done 防線，玩家直接報名／取消、管理端遞補／取消都會拒絕，不再只依賴 UI 隱藏按鈕","開始賽事前會依活動日期＋開賽時間判斷；若時間尚未到，顯示『活動時間還沒到，確認提前開始？』明確確認視窗","確認開始後先寫入 startedAt、registrationStatus=started、鎖定名單與報到，再等待 saveState 完成雲端同步；同步完成後才宣告正式開始，縮短其他裝置仍可取消的競態窗口","一般到點開始也會再次提示：開始後報名、取消、備取與遞補全部鎖定"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"請以 v13.20.6 index.html 覆蓋 GitHub Pages；Firestore Rules 建議同步發布 v13.20.6", firebaseImpact:"無新增資料欄位；沿用 startedAt、registrationStatus、tournamentPhase。Transaction 多讀一次 publicTournaments 以確認賽事尚未開始。", securityRulesImpact:"v13.20.6 Rules 將 staff 遞補／手動取消也限制於 tournamentPhase=waiting；玩家報名／取消原本已有 waiting 限制，維持不變。", permissionImpact:"賽事開始後所有報名狀態異動全面禁止；仍可唯讀查看名單與報名紀錄。", publicSummary:"賽事開始後全面鎖定報名系統；若主辦在預定時間前開始，必須先明確確認提前開賽。"
  },
  {
    version:"v13.20.5", date:"2026/09/08", time:"17:47", title:"QR／登入／裁判台／報到流程調整", updateLevel:"minor", updateLevelLabel:"介面與流程",
    added:["完成架構並發布後，生成報名 QR 按鈕固定緊鄰發布按鈕；桌面在右側、手機自動排列到下方","重寫報名 QR 複製網址流程：優先 Clipboard API，Safari／iOS／內嵌瀏覽器改用可見網址欄選取＋ execCommand fallback，若瀏覽器仍禁止自動複製會直接選取網址並提示手動複製","玩家登入介面暫時移除 Google 登入按鈕與 LINE 內建瀏覽器的 Google 提示，只保留 Email／密碼登入","將『判定模式』從賽事設定移至裁判台頂部，包含預設標準計分／簡易判定與產生對戰表後的各輪判定模式；切換只影響尚未開始且沒有輪次覆寫的場次","將『報到規則』合併到活動基本資料內的『活動時間』區塊，報到時間 → 開賽時間 → 報到規則形成同一流程"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"請以 v13.20.5 index.html 覆蓋 GitHub Pages；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無資料結構與權限變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"Google 登入入口僅從 UI 暫時移除，Firebase Google provider／既有帳號資料未刪除。", publicSummary:"調整 QR 位置並修復複製網址，簡化登入，將判定模式移至裁判台並把報到規則併入活動時間。"
  },
  {
    version:"v13.20.4", date:"2026/09/08", time:"17:42", title:"再次修復首頁三入口消失並固定共享常數位置", updateLevel:"patch", updateLevelLabel:"緊急修正",
    added:["確認 v13.20.3 重寫 renderSettings 時再次把 renderSettings 與下一函式之間的共享常數區塊一起刪除，導致 ROLE_ICON_ADMIN 等常數不存在、首頁 renderLandingScreen 執行失敗","恢復 ROLE_ICON_ADMIN／ROLE_ICON_PLAYER／ROLE_ICON_GUEST、EYE_TOGGLE_SVG／EYE_OFF_SVG、HOC_GOLD_DEFS、__fxAutoPlayed","將這組共享常數改放到 renderLandingScreen 前的固定位置，避免未來再因重寫 renderSettings 而被誤刪","本次除 node --check 外，另外確認首頁 renderLandingScreen 所需的三個 ROLE_ICON 常數均已存在且宣告位置早於函式使用"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"請以 v13.20.4 index.html 覆蓋 GitHub Pages；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無。", publicSummary:"修復首頁再次只剩背景的執行期錯誤，並把入口共用常數移到不會被設定頁改版誤刪的位置。"
  },
  {
    version:"v13.20.3", date:"2026/09/08", time:"17:39", title:"活動基本資料整併＋發布驗證修正", updateLevel:"patch", updateLevelLabel:"流程修正",
    added:["將活動時間與線上報名設定併入活動基本資料同一區塊","修正畫面已填活動日期／活動地點，但完成架構並發布仍讀取舊 state.meta 而判定未填的問題","發布前先同步 settingsFormDraft 與 registrationFormDraft，再以同一份資料驗證與保存","主儲存賽事設定按鈕現在同時儲存活動資料、活動時間、賽制與線上報名設定","整合頁面移除獨立儲存報名設定按鈕，避免雙重保存造成資料不同步"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"請以 v13.20.3 index.html 覆蓋 GitHub Pages；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無資料結構與權限變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無變更。", publicSummary:"整併活動基本資料並修復日期／地點已填仍無法發布的問題。"
  },
  {
    version:"v13.20.2", date:"2026/09/08", time:"16:58", title:"修復首頁角色入口遺失", updateLevel:"patch", updateLevelLabel:"緊急修正",
    added:["確認 v13.20.0 重寫 renderSettings 時誤刪 renderSettings 與下一個 function 之間的共享常數區塊","恢復 ROLE_ICON_ADMIN／ROLE_ICON_PLAYER／ROLE_ICON_GUEST，修正 renderLandingScreen 執行時的 ReferenceError","同步恢復 EYE_TOGGLE_SVG／EYE_OFF_SVG、HOC_GOLD_DEFS、__fxAutoPlayed，避免登入與慶祝畫面後續再出現缺少常數錯誤","本次使用實際 headless Chromium 執行頁面，不只做 node --check 語法檢查；已確認首頁三個 role-card 實際產生"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"請以 v13.20.2 取代 v13.20.0／v13.20.1；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無。", publicSummary:"修復首頁只剩背景、管理員／玩家／遊客三個入口不顯示的執行期錯誤。"
  },
  {
    version:"v13.20.1", date:"2026/09/08", time:"16:51", title:"修正首頁只剩背景的啟動錯誤", updateLevel:"patch", updateLevelLabel:"緊急修正",
    added:["移除 v13.20.0 啟動階段誤插入的 resetSettingsFormDraft() 呼叫；該呼叫發生在 settingsFormDraft 的 let 宣告初始化前，觸發 JavaScript Temporal Dead Zone ReferenceError，導致主程式整段停止執行","保留 v13.20.0 的賽事設定 Draft 整合、排序與活動時間上下層排版，不回退功能"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"請以 v13.20.1 取代 v13.20.0；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無。", publicSummary:"修復 v13.20.0 開啟後只有背景、管理員／玩家／遊客三入口未顯示的啟動錯誤。"
  },
  {
    version:"v13.20.0", date:"2026/09/08", time:"16:48", title:"賽事設定大整合", updateLevel:"minor", updateLevelLabel:"UI／狀態整合",
    added:["新增 settingsFormDraft 作為賽事設定頁唯一暫存來源；輸入名稱、日期、地點、報到／開賽時間、賽制、台數等內容後，即使切換計分方式或其他選項重新 render，也不會再被舊 state.meta 重置","賽事設定依實際流程重排為：報名方式 → 活動基本資料 → 活動時間 → 賽制與比賽判定 → 線上報名設定 → 報到規則","報到時間與開賽時間改為上下流程關係，加入垂直連接指示，不再對角錯位","報到提前時間僅保留 30／60 分鐘，移除舊的 90／120 分鐘選項","一般／積分、標準／簡易判定、是否報到、線上／現場等會重新 render 的操作全部先同步 DOM 到 settingsFormDraft","主設定改為單一『儲存賽事設定』按鈕提交至 state.meta／Firebase，降低半保存、半 DOM 狀態造成的遺失風險"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可直接部署；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無資料庫結構與權限變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無變更。", publicSummary:"重整賽事設定流程並修復切換計分模式後活動基本資料被重置的問題。"
  },
  {
    version:"v13.19.13", date:"2026/09/08", time:"16:41", title:"遊客唯讀權限強化＋賽事狀況", updateLevel:"patch", updateLevelLabel:"權限／介面修正",
    added:["新增 guestReadOnlyMode 明確記錄使用者是否主動選擇遊客模式，不再只依賴 currentRole","Firebase 瀏覽器仍保留玩家登入 Session 時，遊客模式不會被 Auth state 靜默切回玩家／管理員身分","報名、送出報名、取消報名三個寫入入口全部改用 isGuestReadOnlyContext() 硬性阻擋","賽事大廳每張卡新增統一『賽事狀況』：報名中／進行中／已結束","賽事詳情基本資料新增『賽事狀況』欄位"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可直接部署；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"遊客模式強制唯讀；玩家原報名與取消功能不變。", publicSummary:"修正保留登入 Session 時遊客仍可能取消報名的漏洞，並新增清楚的賽事生命週期狀態。"
  },
  {
    version:"v13.19.12", date:"2026/09/08", time:"16:36", title:"天梯榜讀取速度與逾時修正", updateLevel:"patch", updateLevelLabel:"效能修正",
    added:["天梯頁不再於每次管理員開啟時先執行 ensureLadderSystem Firestore transaction；只有 control 文件真的不存在時才初始化","getLadderSnapshot 將 ladderSystem/current 與 ladderPlayers 改為平行讀取，降低網路往返次數","天梯公開榜、個人天梯資料、積分紀錄讀取新增 5 秒前端逾時，避免手機端卡 30～60 秒","讀取逾時時直接顯示可重新整理的明確訊息，不再無限停在『正在讀取』"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可直接部署；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無資料結構與權限變更；減少不必要 transaction，讀取路徑維持原集合。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無變更。", publicSummary:"改善手機開啟天梯榜等待過久的問題，一筆資料也應快速顯示，網路異常最多約 5 秒即回報。"
  },
  {
    version:"v13.19.11", date:"2026/09/08", time:"16:33", title:"手機登入驗證卡住自動恢復", updateLevel:"patch", updateLevelLabel:"登入穩定性修正",
    added:["Firebase signIn 成功後若 1.2 秒仍停留在『正在驗證帳號權限』，自動從 Firebase currentUser 重新執行既有唯一身分驗證流程，不再要求使用者手動重新整理","users/{uid} 會員資料讀取新增 4.5 秒獨立逾時，避免 Firestore 首次讀取永久 pending","快速恢復仍呼叫原 processAuthStateChange，不建立第二套角色／路由判斷邏輯","原 10 秒登入硬逾時與手動『取消並重試』保留作最後防線"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可直接部署；沿用 v13.19.2 Firestore Rules", firebaseImpact:"不新增讀寫路徑；最多在首次登入卡住時額外重讀一次 users/{uid}。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無角色或權限變更。", publicSummary:"修正手機登入已成功但畫面卡在帳號權限驗證、重新整理後才進得去的問題。"
  },
  {
    version:"v13.19.10", date:"2026/09/08", time:"12:22", title:"遊客模式公開天梯榜", updateLevel:"minor", updateLevelLabel:"功能更新",
    added:["遊客模式新增『賽事大廳／天梯排行』雙頁籤","公開天梯預設只顯示資料庫排行前 10 名","其餘名次收合，可一鍵展開完整排行或收合回前 10 名","新增玩家姓名即時搜尋，搜尋時會跨完整天梯名單比對，不受前 10 名限制","桌面版顯示排名、玩家、階級、賽季積分、生涯積分、參賽場次、冠軍次數","手機版自動精簡為排名／玩家／賽季積分，階級改顯示於玩家名稱下方","天梯資料沿用既有 Firestore ladderPlayers 公開讀取，不新增資料結構"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可直接部署；沿用 v13.19.2 Firestore Rules", firebaseImpact:"僅讀取既有 ladderSystem、ladderSeasons、ladderPlayers。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"遊客只讀天梯資料，不新增任何寫入權限。", publicSummary:"遊客可直接查看 BXH 天梯前十名、搜尋玩家並展開完整排行榜。"
  },
  {
    version:"v13.19.9", date:"2026/09/08", time:"09:49", title:"DEBUG：遊客模式報名權限修正", updateLevel:"patch", updateLevelLabel:"權限介面修正",
    added:["修正瀏覽器仍保留 Firebase 登入 session 時，切換遊客模式仍可能看到自己的報名狀態與取消報名按鈕","遊客模式賽事詳情強制改為唯讀，不顯示玩家個資、報名狀態或取消操作","lobby-register、submit-tournament-registration、cancel-my-registration 三個 action 新增 currentRole=guest 硬性阻擋，避免 stale DOM 或模式殘留觸發寫入","不修改 Firebase Authentication、Firestore Rules、角色資料或既有玩家報名 Transaction"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可直接部署；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"遊客模式前端明確維持唯讀；玩家模式原報名／取消功能不變。", publicSummary:"遊客模式不再能報名或取消報名，即使瀏覽器仍保留已登入玩家 Session。"
  },
  {
    version:"v13.19.8", date:"2026/09/08", time:"08:35", title:"OG 分享圖改用已驗證 PNG 公開網址", updateLevel:"patch", updateLevelLabel:"分享修正",
    added:["og:image 與 og:image:secure_url 改為已確認可直接開啟的 PNG 絕對網址","twitter:image 同步使用相同 PNG","og:image:type 改回 image/png","不修改登入、Firebase、天梯、權限、路由或其他既有功能"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可直接部署；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無。", publicSummary:"LINE 分享預覽改用已驗證可公開存取的 PNG 圖片網址。"
  },
  {
    version:"v13.19.7", date:"2026/09/08", time:"08:28", title:"LINE OG 圖片輕量化", updateLevel:"patch", updateLevelLabel:"分享修正",
    added:["OG 分享圖由約 2MB PNG 改為壓縮 JPG，降低 LINE crawler 下載失敗／逾時風險","維持 1200×630 尺寸與完整 HTTPS 絕對網址","og:image:type 更新為 image/jpeg","重新打包 index.html + JPG 分享圖為部署 ZIP"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"請將 ZIP 完整部署到 /v13.19.7/ 目錄", firebaseImpact:"無。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無。", publicSummary:"提升 LINE URL 預覽顯示分享圖片的成功率。"
  },
  {
    version:"v13.19.6", date:"2026/09/08", time:"08:22", title:"LINE OG 圖片相容性修正", updateLevel:"patch", updateLevelLabel:"分享修正",
    added:["og:image 改用完整 HTTPS 絕對網址，避免 LINE 忽略相對路徑","新增 og:image:secure_url、type、width、height 與 og:url","打包 index.html 與分享圖為可直接部署的 ZIP"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"請將 ZIP 內容完整部署到 /v13.19.6/ 目錄", firebaseImpact:"無。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無。", publicSummary:"提升 LINE 對分享圖片的抓取相容性。"
  },
  {
    version:"v13.19.5", date:"2026/09/08", time:"08:16", title:"分享連結 OG 圖片設定", updateLevel:"patch", updateLevelLabel:"分享優化",
    added:["在首頁 <head> 新增 description、Open Graph 與 Twitter Card 分享標籤","og:image / twitter:image 改為引用同資料夾下的 bxh-arena-og-image.jpg","LINE／社群分享時可顯示 BXH ARENA 分享封面圖與對應標題說明","不修改任何登入、Firebase、資料庫、角色權限與路由邏輯"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"部署時請將 HTML 與 bxh-arena-og-image.jpg 放在同一個 GitHub Pages 目錄", firebaseImpact:"無任何 Firebase／Firestore／資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無角色、登入、事件綁定或路由變更。", publicSummary:"分享 BXH ARENA 網址時，LINE 等平台可讀取 og:image 顯示預覽圖片。"
  },
  {
    version:"v13.19.4", date:"2026/09/08", time:"08:05", title:"手機版身分首頁排版修正", updateLevel:"patch", updateLevelLabel:"UI 修正",
    added:["修正 iPhone Safari 上 role-card 按鈕內容脫離卡片、三張卡片只剩空框的排版問題","保留原 button 與 data-action，不修改任何登入事件或角色流程","角色卡內容新增內層 flex wrapper，避免 WebKit 對 button flex 內容計算異常","Mobile 卡片改為穩定單欄、固定內容高度與安全寬度，文字／Icon／進入按鈕全部收回各自卡片內","補上 iPhone safe-area 與橫向溢出防護"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可直接部署；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無任何 Firebase／Firestore／資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無角色、登入、事件綁定或路由變更。", publicSummary:"修復手機 Safari 身分選擇首頁錯亂，三張角色卡恢復正常垂直排列。"
  },
  {
    version:"v13.19.3", date:"2026/09/08", time:"03:27", title:"登入／身分選擇首頁 UI 優化", updateLevel:"patch", updateLevelLabel:"UI/UX 優化",
    added:["首頁上半部垂直間距縮減並保留既有 Logo 尺寸與黑金競技場風格","三種身分卡預設統一為低亮度灰金邊框，取消管理員預設金框","Desktop 三卡等高橫排；Mobile 三卡垂直排列並保留 16px 安全距離","Hover 統一使用克制金色邊框、Icon 提亮、微光與 3px 上移效果","更新管理員／玩家／遊客入口說明，玩家增加天梯與生涯戰績提示","移除單機版本提示，首頁底部改顯示產品名稱與既有 APP_VERSION"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可直接部署；沿用 v13.19.2 Firestore Rules", firebaseImpact:"無任何 Firebase／Firestore／資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無角色、登入或路由權限變更。", publicSummary:"身分選擇首頁視覺收斂為正式 BXH ARENA 產品入口，保留所有既有登入與角色功能。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"03:28", title:"測試／未綁定玩家不再阻塞天梯結算", updateLevel:"patch", updateLevelLabel:"流程修正",
    added:["source=test 的測試名單不寫入正式天梯，但可正常完成與封存賽事","現場手動新增且找不到唯一 BXH 玩家帳號的人員會略過天梯，不再卡住整場結算","線上報名玩家仍維持嚴格驗證：若已取消或非正取，會阻止結算並要求修正名單","tournaments 新增 ladderSkippedPlayers 保存本場被略過的測試／未綁定玩家","整場都是測試玩家時，會以 0 位正式天梯玩家完成結算並標記 ladderPointsAwarded=true，避免重複執行"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"需同步發布 v13.19.2 Firestore Rules", firebaseImpact:"tournaments 新增 ladderSkippedPlayers 陣列。", securityRulesImpact:"需將 ladderSkippedPlayers 加入天梯結算欄位的保護範圍。", permissionImpact:"無新增角色權限；正式天梯仍只寫入可識別玩家帳號。", publicSummary:"假人測試與未綁定現場玩家不會污染天梯，也不再讓積分賽事卡在結算。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"03:22", title:"人員管理賽事狀態修正", updateLevel:"patch", updateLevelLabel:"介面修正",
    added:["修正人員管理只要 startedAt 存在就永遠顯示『賽事進行中』的問題","所有對戰完成後一般賽事改顯示『賽事完成』","積分賽事若對戰已完成但天梯尚未正式入帳，顯示『對戰完成｜待天梯結算』"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署；沿用 v13.19.0 Firestore Rules", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"人員管理頁會依實際對戰完成狀態顯示正確賽事狀態。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"02:45", title:"BXH 天梯排行系統", updateLevel:"major", updateLevelLabel:"重大功能",
    added:["積分賽事完成時自動依冠10／亞7／季5／殿3／其他1結算，名次分不重複加參賽分","新增黑鐵→傳奇八階級並依賽季積分自動判定","新增 seasonPoints／careerPoints／highestRankTier／名次次數／參賽場數等永久資料","新增每場 ladderPointsAwarded 與 ladderResults 防重複結算","新增天梯排行頁與同分排序規則","玩家會員資料新增完整天梯資訊","新增 3 個月賽季與 50% 積分繼承、seasonHistory 保存","管理員新增積分紀錄、賽季歷史、具稽核紀錄的手動更正","最高管理員新增可續跑／防重複的新賽季切換流程","正式天梯資料完全使用 Firestore，不依賴 localStorage"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"需同步發布 v13.19.2 Firestore Rules", firebaseImpact:"新增 ladderPlayers、ladderSystem、ladderSeasons、ladderTransactions；tournaments 新增 ladderPointsAwarded／ladderSeasonId／ladderResults／ladderAwardedAt／ladderAwardedBy。", securityRulesImpact:"需發布新版 Rules 才能使用天梯讀寫。", permissionImpact:"排行公開讀取；積分賽事結算與手動更正限 admin/super_admin；開啟新賽季限 super_admin。", publicSummary:"正式導入 BXH 天梯：賽事自動積分、階級、賽季、生涯積分、排行、歷史與管理稽核。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"02:30", title:"全存檔／雲端／報名鏈路複核修正", updateLevel:"minor", updateLevelLabel:"穩定性修正",
    added:["一般賽事雲端寫入改為依呼叫順序序列化，避免慢速舊寫入覆蓋新資料","saveState 現在會真正等待本機 saveRecord，並以不可變快照寫入雲端","確認比賽結果前先排空舊的雲端寫入佇列，避免確認後被舊比分覆寫","修正 publicTournaments 即時監聽仍讀舊 data 欄位的問題，改讀 bracketView 並相容舊 data","現場／線上報名方式選擇本身立即存檔，避免切換成現場報名後沒有儲存入口","首次發布取得 cloudCode 後立即補推一次完整最新快照"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署；沿用 v13.16.9 Firestore Rules", firebaseImpact:"無新增集合或欄位；僅修正既有 tournaments/publicTournaments 寫入時序與公開鏡像監聽。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"重新複核並強化本機存檔、雲端同步、公開即時資料與玩家報名流程的資料一致性。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"02:20", title:"四裁判台高度對齊修正", updateLevel:"patch", updateLevelLabel:"介面修正",
    added:["修正裁判台 2／4 受到全域 panel 相鄰間距影響而向下位移","四個裁判計分視窗在 2×2 模式中強制等高對齊","裁判卡片統一使用 border-box 與 stretch 佈局"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"四台裁判台上下左右高度與起始位置統一對齊。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"02:15", title:"四裁判台單畫面顯示", updateLevel:"patch", updateLevelLabel:"介面優化",
    added:["當戰鬥台數為 4 台時自動啟用緊湊裁判台模式","四個計分視窗固定 2×2 排列並依 1、2／3、4 顯示","縮小台號、比分、計分按鈕、狀態列與操作按鈕","隱藏四台模式下的下一場預覽以節省高度","簡易判定模式同步壓縮","桌面版四台裁判台以視窗高度自動縮放，目標為無需上下捲動即可同時操作四台"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"四台裁判台可在同一個桌面畫面中以 2×2 緊湊模式完整顯示。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"02:05", title:"參賽人員測試名單快速產生器", updateLevel:"minor", updateLevelLabel:"測試工具",
    added:["參賽人員新增內建 80 位測試玩家名單","新增隨機 8 位／16 位／32 位／64 位按鈕","每次按下會重新亂數抽選並直接建立指定人數參賽名單","測試玩家自動視為已到場，可直接產生對戰表","測試名單來源在參賽清單中標示為『測試名單』"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無新增資料結構；測試玩家仍使用既有 state.players。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"測試名單按鈕僅供管理端操作。", publicSummary:"人員管理可一鍵亂數建立 8／16／32／64 人測試名單，加速賽制與裁判台測試。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"01:55", title:"裁判台輪次名稱改為淘汰階段", updateLevel:"patch", updateLevelLabel:"介面優化",
    added:["單淘汰裁判台由『第 N 輪』改顯示 32強／16強／8強／4強／冠亞","季軍賽改顯示『季殿』","比賽場次仍保留『第 N 場』方便同一階段辨識","雙敗勝部同步顯示勝部 X強；敗部維持輪次顯示避免誤導"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"裁判台直接顯示 32強、16強、8強、4強、冠亞、季殿等賽事階段。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"01:50", title:"多裁判台氣氛燈辨識與排列優化", updateLevel:"minor", updateLevelLabel:"介面優化",
    added:["複數裁判台自動分配不同氣氛燈顏色，不需手動設定","每個計分視窗的上緣、外框、台號與光暈使用同一台專屬色","複數裁判台固定採兩欄排列，順序由左至右、由上至下：1、2／3、4／5、6","手機版維持單欄，由上至下依台號排列","移除標準計分視窗中的計分規則說明段落"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更；裁判台顏色為前端依賽事 ID 與台號自動計算。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"多裁判台以不同氣氛燈快速辨識，並固定按 1→2→3→4 順序排列。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"01:40", title:"取消報名期限改為自動計算", updateLevel:"patch", updateLevelLabel:"流程優化",
    added:["移除線上報名設定中的『取消報名期限』欄位","保留玩家取消報名功能","取消報名期限統一改為『報名截止時間 + 3 小時』自動計算","發布前預覽顯示自動計算後的取消期限"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"沿用既有 cancellationDeadline 欄位，由系統自動寫入報名截止時間 + 3 小時。", securityRulesImpact:"無需修改 Rules；既有取消報名規則仍以 cancellationDeadline 驗證。", permissionImpact:"無權限變更。", publicSummary:"取消報名期限不再手動設定，統一為報名截止後 3 小時。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"01:33", title:"移除報名注意事項", updateLevel:"patch", updateLevelLabel:"介面精簡",
    added:["線上報名設定移除『報名注意事項（選填）』欄位","重新儲存報名設定時會清除舊賽事殘留的 registrationNotes 內容"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"保留既有 registrationNotes 欄位以維持相容性，但新版介面不再使用。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"線上報名設定進一步精簡，移除報名注意事項欄位。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"01:35", title:"備取設定簡化", updateLevel:"patch", updateLevelLabel:"流程優化",
    added:["移除『啟用備取／不啟用備取』選擇","備取只保留一個人數上限欄位","備取人數留空自動視為 0 人；大於 0 時系統自動視為啟用備取"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"沿用既有 waitlistEnabled／waitlistCapacity 欄位；由備取人數自動推導 waitlistEnabled。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"備取改為直接填人數，留空就是 0，不再多一道啟用／停用選擇。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"01:30", title:"賽事設定流程重排：先決定報名方式", updateLevel:"minor", updateLevelLabel:"流程優化",
    added:["賽事設定第一步改為先選擇現場報名／線上報名","選擇報名方式後才進入活動基本資料、賽制與報名細節","線上報名詳細設定不再重複顯示啟用／停用按鈕","切換報名方式時自動保留已輸入的賽事名稱、日期、地點、時間與賽制資料"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"賽事設定改為先決定報名方式，避免設定到一半切換線上報名造成資料重填。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"01:25", title:"賽事設定精簡與線上報名時間選擇器改版", updateLevel:"patch", updateLevelLabel:"介面優化",
    added:["移除賽事設定頁重複的『活動基本資料』區段標題","線上報名的開放時間／截止時間／取消報名期限改為日期＋小時＋分鐘選擇器","分鐘固定只提供 00 與 30"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"設定頁減少重複標題，所有線上報名時間統一採整點／半點模式。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"01:20", title:"人員管理頁精簡", updateLevel:"patch", updateLevelLabel:"介面優化",
    added:["移除人員管理頁上方重複的名單來源／目前選手／已報到／未報到／報到狀態摘要卡片"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"人員管理頁直接進入名單、報到與對戰編排流程，減少重複摘要資訊。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"22:50", title:"賽事設定頁精簡", updateLevel:"patch", updateLevelLabel:"介面優化",
    added:["移除賽事設定頁上方重複的狀態摘要卡片"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"賽事設定頁改為直接進入設定內容，減少重複資訊與視覺占用。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"22:40", title:"賽事報名 QR 與會員資料自動帶入", updateLevel:"major", updateLevelLabel:"功能更新",
    added:["賽事發布後可生成專屬報名 QR CODE","QR 使用 ?register=BXH-XXXXXX 深層連結","玩家掃描後未登入會先進入玩家登入，登入完成自動回到指定賽事","已登入玩家掃描後直接進入指定賽事報名頁","報名頁顯示由會員帳號自動帶入的姓名／公開名稱／手機／Email","報名成功後自動清除網址中的 register 參數"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署；沿用 v13.16.9 Firestore Rules", firebaseImpact:"無新增 Firestore 集合或欄位；報名仍沿用既有 registrations Transaction。", securityRulesImpact:"無新增 Rules 變更；QR 不包含任何玩家個資。", permissionImpact:"QR 僅是賽事入口；真正報名仍需玩家登入並通過既有 Rules。", publicSummary:"主辦可生成賽事專屬報名 QR，玩家掃描登入後直接帶入會員資料完成報名。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"22:30", title:"玩家自訂頭像", updateLevel:"minor", updateLevelLabel:"功能更新",
    added:["會員資料新增『新增頭像／更換頭像』功能","圖片自動置中裁切為正方形並縮放為 256×256","頭像同步寫入 users 與 publicPlayers 公開玩家資料"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"需同步發布 v13.19.2 Firestore Rules", firebaseImpact:"users/{uid} 新增可選 avatarUrl；publicPlayers/{uid} 保存公開頭像。", securityRulesImpact:"需允許玩家自行更新 avatarUrl，並加入 publicPlayers 的安全白名單規則。", permissionImpact:"玩家只能修改自己的頭像。", publicSummary:"玩家可在會員資料自行上傳與更換頭像。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"22:20", title:"玩家戰績新增勝率", updateLevel:"minor", updateLevelLabel:"介面優化",
    added:["一般對戰摘要新增勝率","積分對戰摘要新增勝率"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"玩家一般對戰與積分對戰皆新增勝率欄位。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"22:10", title:"玩家戰績分頁重構", updateLevel:"minor", updateLevelLabel:"介面優化",
    added:["玩家戰績新增三個子分頁：一般對戰、積分對戰、歷史紀錄","一般對戰預留參賽場次／勝場／敗場摘要","積分對戰預留積分／排名／積分賽場次摘要"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"玩家戰績拆分為一般對戰、積分對戰與歷史紀錄三區。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"22:00", title:"玩家模式導覽列移至上方", updateLevel:"minor", updateLevelLabel:"介面優化",
    added:["玩家模式在手機版不再使用底部固定分頁列","賽事大廳／賽事資訊／已報名／戰績／會員資料統一顯示於頁面上方"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"玩家模式主要分頁導覽統一移至頁面上方。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"21:50", title:"時間選擇器簡化", updateLevel:"minor", updateLevelLabel:"介面優化",
    added:["報到時間與開賽時間改為自訂時分選擇器","分鐘僅提供 00 與 30，不再顯示 01～59 的原生分鐘清單"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"時間選擇只保留整點與半點。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"21:40", title:"賽事設定與人員管理流程調整", updateLevel:"minor", updateLevelLabel:"介面優化",
    added:["主選單調整為賽事設定在前、人員管理在後","產生對戰表與賽事開始區塊由賽事設定移至人員管理最下方"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"設定完成後進入人員管理，完成名單與報到後直接產生對戰表並開始賽事。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"21:30", title:"時間選擇統一為 30 分鐘刻度", updateLevel:"minor", updateLevelLabel:"介面優化",
    added:["所有 time / datetime-local 欄位統一使用 30 分鐘間隔","輸入非整點或半點時自動校正至最近的 :00 / :30"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"無資料結構變更。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"無權限變更。", publicSummary:"所有需要選擇時間的欄位統一只採整點或半點。"
  },
  {
    version:"v13.19.2", date:"2026/09/08", time:"21:00", title:"人員管理與正式開賽流程重構", updateLevel:"major", updateLevelLabel:"功能更新",
    added:["人員管理獨立分頁","載入線上報名名單","提前結束報到","未報到名單集中顯示","產生對戰表後新增二次確認的賽事開始按鈕","新賽事戰鬥台預設 1 台"],
    environment:"BXH ARENA 單檔 HTML + Firebase", deployStatus:"可部署", firebaseImpact:"沿用既有 tournaments/registrations 結構；startedAt 與人員來源資料包含於既有賽事 data JSON。", securityRulesImpact:"無需修改 Rules。", permissionImpact:"人員管理與正式開賽為管理員權限。", publicSummary:"人員管理獨立、線上名單載入、報到收尾與正式開賽流程。"
  },
  {
    version: "v13.19.2",
    updateLevel: "MINOR",
    updateLevelLabel: "功能",
    title: "玩家／遊客賽事大廳",
    publicSummary: "將玩家首頁與遊客入口重構為賽事大廳：正在比賽、下一場賽事、近期已結束三區；玩家可直接報名、查看正備取狀態與取消報名，報名截止或額滿時按鈕自動失效。",
    date: "2026/09/07",
    time: "22:45",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "ChatGPT 開發環境",
    deployStatus: "HTML 更新；Firestore Rules 沿用 v13.14.4",
    modifiedAreas: ["玩家首頁", "遊客入口", "公開賽事瀏覽", "玩家報名快捷操作"],
    added: ["玩家／遊客共用賽事大廳", "正在比賽中／下一場賽事／近期已結束分類", "大廳直接報名／加入備取／取消報名", "開賽提醒裝置記錄"],
    changed: ["玩家首頁由統計卡改為賽事大廳", "遊客不再先進入空白即時戰況，而是先看公開賽事清單", "報名截止／尚未開放／額滿按鈕自動失效"],
    fixed: ["補上賽事詳細頁『查看即時賽況』按鈕缺少 action handler 的問題", "避免已報名資料尚未載入時短暫顯示可重複報名按鈕"],
    removed: [],
    dataStructureImpact: "無 Firestore schema 變更；開賽提醒目前僅寫入瀏覽器 localStorage。",
    firebaseImpact: "沿用既有 publicTournaments 與 registrations 讀寫流程。",
    securityRulesImpact: "無變更。",
    permissionImpact: "遊客僅能查看；玩家僅能操作自己的報名。",
    testResult: "JavaScript 主程式與 Firebase module 通過 Node 語法檢查；完成靜態 action 路由一致性檢查。",
    knownLimitations: ["開賽通知目前為此裝置的提醒記錄，尚未串接背景 Push／LINE 通知。"],
    dataSource: "v13.14.4 Consolidated + 本次賽事大廳需求",
    confidence: "高",
    userNextSteps: ["部署 HTML", "玩家帳號測試報名／取消", "遊客入口測試進入觀看"]
  },
  {
    version: "v13.13.3",
    updateLevel: "PATCH",
    updateLevelLabel: "修正",
    title: "修正舊工作人員帳號切換玩家模式後無法報名",
    publicSummary: "修正既有 super_admin/admin/staff 帳號雖已補齊玩家本名與電話，但舊資料缺少 profileCompleted 而被 Firestore Rules 拒絕報名的問題。",
    date: "2026/09/07",
    time: "21:55",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "ChatGPT 開發環境",
    deployStatus: "需同步發布 v13.13.3 HTML 與 firestore_v13.13.3.rules",
    modifiedAreas: ["玩家報名", "既有工作人員玩家資料補齊", "Firestore Security Rules"],
    added: ["報名前自動補齊舊帳號 profileCompleted=true", "報名失敗時在 Console 輸出 Firebase 原始錯誤"],
    changed: ["既有工作人員帳號只要已具備 realName/phone，即可通過報名資料完整性驗證"],
    fixed: ["舊 super_admin/admin/staff 帳號切換玩家模式後報名出現 permission-denied"],
    removed: [],
    dataStructureImpact: "既有工作人員 users 文件可能補上 profileCompleted=true。",
    firebaseImpact: "需發布新版 Firestore Rules。",
    securityRulesImpact: "一般 player 仍必須 profileCompleted=true；僅對既有工作人員角色提供具備 realName/phone 的相容條件。",
    permissionImpact: "不增加管理權限，只修正玩家模式報名資格判定。",
    testResult: "完成靜態一致性檢查。",
    knownLimitations: [],
    dataSource: "v13.13.2 實際程式碼與使用者回報",
    confidence: "高",
    userNextSteps: ["發布 Rules", "部署 HTML", "重新整理後直接測試報名"]
  },
  {
    version: "v13.13.2",
    updateLevel: "PATCH",
    updateLevelLabel: "修正",
    title: "修正玩家線上報名 permission-denied 與報名計數被雲端同步歸零問題",
    publicSummary: "修正玩家按下報名後被 Firestore Security Rules 拒絕的問題；並修正管理端雲端同步會把 confirmedCount/waitlistCount 重設為 0 的資料一致性風險。",
    date: "2026/09/07",
    time: "21:34",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "ChatGPT 接手維護",
    deployStatus: "需同步發布本版本 HTML 與 firestore_v13.13.2.rules",
    modifiedAreas: ["Phase 3 玩家報名 Transaction 相容性", "createRoom/pushUpdate 雲端鏡像", "Firestore Security Rules"],
    added: [],
    changed: [
      "Security Rules 的報名前置狀態檢查改用 tournaments.tournamentPhase == waiting；此欄位本來就由 createRoom/pushUpdate 寫入，避免讀取從未建立的 bracketSize/archiveStatus 頂層欄位而導致 permission-denied。",
      "createRoom 額外把 bracketSize/archiveStatus 寫入私人 tournaments 文件，供後續診斷與資料一致性使用。",
      "pushUpdate 不再寫 confirmedCount/waitlistCount，避免管理端一般同步覆蓋真實報名人數；計數只允許由報名/取消/遞補 Transaction 修改。",
      "pushUpdate 持續同步私人 tournaments 的 bracketSize/archiveStatus。"
    ],
    fixed: [
      "玩家在報名開放期間按下『送出報名』仍收到 permission-denied。",
      "已有報名後，管理端任何一般雲端同步可能嘗試把正取/備取計數重設為 0，進而被新版 Rules 拒絕或造成舊 Rules 下的計數錯亂。"
    ],
    removed: [],
    dataStructureImpact: "tournaments 頂層新增/補齊 bracketSize、archiveStatus；publicTournaments 不新增私人進度欄位。",
    firebaseImpact: "必須發布 firestore_v13.13.2.rules；既有賽事不需重建代碼，規則改用已存在的 tournamentPhase 可立即相容。",
    securityRulesImpact: "玩家報名/取消/重新報名的賽事尚未開打判斷改為 tournamentPhase == waiting；其餘身份、容量、時間、公開狀態與多文件計數一致性檢查保留。",
    permissionImpact: "不放寬玩家可寫入的資料範圍，只修正合法報名被誤擋。",
    testResult: "完成靜態一致性檢查：joinTournamentAsPlayer 寫入欄位與 Rules 白名單一致；createRoom/pushUpdate 寫入欄位與報名規則前置條件一致；一般 pushUpdate 不再碰真實報名計數。",
    knownLimitations: ["實際 Firebase 專案仍需由管理者發布新版 Rules 後進行一次真實玩家帳號報名驗收。"],
    dataSource: "v13.13.1 HTML + 使用者提供的 firestore (4).rules + 實際 permission-denied 畫面",
    confidence: "高：找到前端資料模型與 Rules 的直接欄位不一致。",
    userNextSteps: ["上傳新版 HTML", "Firebase Console 發布 firestore_v13.13.2.rules", "用玩家帳號測試報名一場 waiting/open 賽事"]
  },
  {
    version: "v13.13.1",
    updateLevel: "PATCH",
    updateLevelLabel: "功能（Phase 3 開發中，仍未完成，不建議部署）",
    title: "Phase 3 線上報名：賽事詳細頁與管理端報名管理介面實作完成，仍待 Emulator 驗證",
    publicSummary: "本版本在 v13.13.0 已整合的核心 Transaction 基礎上，實作了玩家可實際操作的賽事詳細頁（含公開組/兒童組資格確認、正取/備取/額滿/已報名/取消等完整按鈕狀態），以及管理端報名管理介面（正取/備取/已取消名單、遞補下一位、手動取消）。**這仍不是 Phase 3 的完整交付**：Firestore Rules 從未在真實 Emulator 執行過，本版本依然不建議部署。",
    date: "2026/09/07",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "**尚未部署，且明確不建議部署**——Rules 從未在真實 Firestore Emulator 編譯或執行過（環境網路被 403 阻擋，無法安裝 firebase-tools）",
    modifiedAreas: ["賽事詳細頁（新畫面）", "管理端報名管理分頁（新分頁）", "publicTournaments 欄位補齊（eventCancelled/cancellationDeadline/eventDescription/registrationNotes 先前未實際寫入）", "firestore.rules 對應欄位白名單"],
    added: [
      "renderTournamentDetailScreen()：真正的賽事詳細頁，取代「Phase 3 開發中」提示，顯示名稱/代碼/活動對象/日期/地點/報到與開賽時間/賽制/費用/報名期限/取消期限/正取與備取剩餘名額/活動說明/報名注意事項",
      "renderAdminRegistrationsTab()：新增「報名管理」分頁，分別列出正取/備取/已取消名單，含真實姓名/公開名稱/電話/Email/報名時間/來源；「遞補下一位」固定呼叫 promoteEarliestWaitlist()（不可任意挑選）；逐列「手動取消」呼叫 staffCancelRegistration()",
      "view-public-tournament／submit-tournament-registration／cancel-my-registration／admin-promote-waitlist／admin-cancel-registration 等動作處理，皆實際呼叫對應 Transaction 函式，不再只是函式存在但無入口",
      "getPublicTournamentFull()／getMyRegistrationForTournament()／listRegistrationsForAdmin()：支援上述畫面的資料讀取"
    ],
    changed: [
      "publicTournaments 補上 eventCancelled／cancellationDeadline／eventDescription／registrationNotes 四個欄位的實際寫入（先前 Transaction 函式已預期這些欄位存在，但寫入端從未真正產生，屬於本輪修正的既有落差）",
      "getEffectiveRegistrationStatus() 的 full 狀態純粹反映正取額滿，不代表備取也額滿——賽事詳細頁另外檢查備取名額，避免備取有名額時被誤判為「已額滿」"
    ],
    fixed: [
      "修正 loadTournamentDetail() 檢查函式存在性時的筆誤（誤檢查 getPublicTournamentSummary 而非實際呼叫的 getPublicTournamentFull），修正前會導致詳細頁一律顯示網路錯誤、永遠讀不到真實資料"
    ],
    removed: [],
    dataStructureImpact: "publicTournaments 新增四個先前設計但未實際寫入的欄位（見上）。",
    firebaseImpact: "新增數個讀取型呼叫（getDoc/getDocs），皆為既有 Rules 授權範圍內的操作，未變更 Transaction 本身的 access-call 預算。",
    securityRulesImpact: "publicTournaments 的 create/update 白名單新增 eventDescription／registrationNotes。",
    permissionImpact: "無變更。",
    testResult: "新增 UI 層級 click-through 測試（test_phase3_ui_flow.js，11 個情境），透過實際觸發 handleAction() 模擬使用者點擊「查看資訊／立即報名」「送出報名」「取消報名」「遞補下一位」「手動取消」等按鈕，驗證這些操作真的會呼叫到對應的 Transaction 函式，而非只確認函式存在。涵蓋公開組/兒童組（含未勾選資格被擋下）、正取/備取/額滿、已報名狀態顯示與重複報名防呆、取消期限內外的按鈕狀態、管理端遞補與手動取消入口、未分派 staff 的錯誤處理。連同既有測試共 48 支全數通過。**Firestore Rules 測試依然從未在真實 Emulator 執行過。**",
    knownLimitations: [
      "**Firestore Rules 與 firestore.indexes.json 從未經真實編譯器或 Firebase CLI 驗證**，這是目前唯一阻擋部署的核心事項",
      "管理端報名管理分頁目前只在賽事已同步雲端（state.cloudCode 存在）且該賽事已啟用線上報名時顯示，尚未做「未分派 staff 完全看不到分頁」的額外前端隱藏（目前依賴 Rules 在讀取時拒絕，前端會顯示錯誤訊息而非直接隱藏整個分頁——這是可接受但非最優的使用者體驗，尚待改進）",
      "V1 至 V12 之歷史紀錄目前無法回溯"
    ],
    dataSource: "本次對話內容（含十一輪以上的 Phase 3 設計與實作紀錄）+ 目前程式碼",
    confidence: "已確認（UI click-through 測試、既有功能回歸測試）／未確認（Firestore Rules 真實編譯與執行）",
    userNextSteps: ["在有網路的環境安裝 firebase-tools 並實際執行 Emulator 測試，確認 firestore.rules 能編譯且全部測試通過", "確認管理端報名管理分頁的未分派 staff 使用者體驗是否需要加強", "Emulator 驗證通過後才考慮部署"]
  },
  {
    version: "v13.13.0",
    updateLevel: "MINOR",
    updateLevelLabel: "功能（Phase 3 部分整合，尚未完成）",
    title: "Phase 3 線上報名：核心 Transaction 與資料模型整合（詳細頁、管理端報名管理尚未實作）",
    publicSummary: "本版本整合了經過十一輪安全審查的 Phase 3 線上報名核心邏輯：玩家報名/取消 Transaction、staff 遞補/手動取消 Transaction、對應的 Firestore Rules，以及「已報名」分頁改用真實 collectionGroup 查詢。**這不是 Phase 3 的完整交付**——賽事詳細頁與管理端報名管理介面尚未實作，Rules 從未在真實 Emulator 執行過，本版本不建議部署。",
    date: "2026/09/07",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "**尚未部署，且明確不建議部署**——Rules 從未在真實 Firestore Emulator 編譯或執行過（環境網路被 403 阻擋，無法安裝 firebase-tools），且賽事詳細頁／管理端報名管理介面尚未實作，玩家目前沒有實際可操作的報名入口",
    modifiedAreas: ["registrationFormDraft 草稿架構（修正報名設定被覆蓋的 bug）", "targetGroup 活動組別", "Phase 3 報名 Transaction（模組層）", "玩家「已報名」分頁", "firestore.rules（新增 registrations 子集合、users 自升權修正）"],
    added: [
      "registrationFormDraft／registrationFormDraftDirty：修正管理員修改報名設定尚未儲存時，點擊任何一個快速切換按鈕就會被覆蓋的 bug",
      "targetGroup（open/children）取代原本的自由輸入 ageLimit",
      "window.cloudSync.joinTournamentAsPlayer()／cancelRegistrationAsPlayer()／promoteEarliestWaitlist()／staffCancelRegistration()：Phase 3 報名核心 Transaction，經十一輪安全審查（防止 counter replay、正取超賣、四文件不同步、玩家自升權等具體漏洞）",
      "window.cloudSync.queryMyRegistrations()／getPublicTournamentSummary()：玩家「已報名」分頁改用真實 collectionGroup('registrations') 查詢，取代已移除的 registrationRefs 獨立文件",
      "REGISTRATION_ERROR_MESSAGES／mapRegistrationError()：統一錯誤分類，不再籠統顯示單一句話",
      "tournaments/{code}/registrations/{uid} 子集合 Rules：雙向一致性驗證（registration 異動時必須同時證明 tournaments／publicTournaments 正確同步變動，反之亦然）"
    ],
    changed: [
      "users/{uid} 的自我更新規則從「任何欄位皆可改」的裸分支，改為明確白名單，修正可自行升級 role/active 的漏洞",
      "publicTournaments 新增 targetGroup／eventCancelled／cancellationDeadline 欄位同步"
    ],
    fixed: [
      "修正報名設定面板：切換備取/公開狀態/組別等快速按鈕會覆蓋尚未儲存的其他欄位輸入",
      "修正 users/{uid} Rules 允許玩家自行修改 role/active 的自升權漏洞"
    ],
    removed: ["users/{uid}/registrationRefs/{code} 獨立文件（改用 collectionGroup 查詢，避免四文件一致性驗證超出 Firestore Rules access-call 上限）"],
    dataStructureImpact: "新增 tournaments/{code}/registrations/{uid} 子集合；tournaments/publicTournaments 新增 confirmedCount/waitlistCount 真實計數（先前為寫死的 0）與 targetGroup/eventCancelled/cancellationDeadline 等頂層欄位；未新增 registrationRefs。",
    firebaseImpact: "報名/取消/遞補各為一個多文件 Transaction，經人工計算最壞情況 access-call 為 11-14 次（每筆文件寫入 ≤6 次），皆低於官方 10/20 次上限，但**僅為人工推算，未經真實執行驗證**。",
    securityRulesImpact: "新增 registrations 子集合完整 Rules（create/update 皆雙向驗證 tournaments/publicTournaments 同步變動）；新增 collectionGroup(registrations) 的 list 規則；users/{uid} 自升權漏洞修正。詳見設計審核對話紀錄。",
    permissionImpact: "玩家只能建立/修改自己的 registration，無法讀取或列出他人資料；staff 只能管理被分派或未設限的賽事；玩家自我更新 users/{uid} 欄位大幅收緊。",
    testResult: "應用層 smoke test 確認新 UI（已報名分頁）在載入中/成功/錯誤三種狀態下皆不崩潰，且 registrationFormDraft／targetGroup 既有功能未受影響，連同其餘既有測試共 47 支全數通過。**Firestore Rules 測試（firestore_phase3.rules.test.v11.js，約 45 項情境）從未在真實 Emulator 執行過**，這個環境的網路存取被 403 完全阻擋，無法安裝 firebase-tools 或 @firebase/rules-unit-testing。",
    knownLimitations: [
      "**賽事詳細頁尚未實作**：玩家目前沒有實際入口可以呼叫 joinTournamentAsPlayer()，這個 Transaction 函式雖然已整合進模組，但沒有任何 UI 按鈕會呼叫它",
      "**管理端報名管理介面尚未實作**：正取/備取/已取消名單顯示、手動取消、遞補按鈕、匯入選手名單皆未建置，promoteEarliestWaitlist()/staffCancelRegistration() 同樣是「函式已存在但無 UI 呼叫入口」的狀態",
      "firestore.rules 從未經過真實 Firebase 編譯器或 Emulator 驗證，語法是否完全合法、access-call 預算是否真的符合限制、短路求值等假設是否成立，全部仍是根據官方文件書面描述的人工推論",
      "firestore.indexes.json 中的 collectionGroup 單欄位索引設定（fieldOverrides）同樣未經 `firebase deploy` 驗證",
      "V1 至 V12 之歷史紀錄目前無法回溯"
    ],
    dataSource: "本次對話內容（含跨越十一輪的 Phase 3 設計審查紀錄）+ 目前程式碼",
    confidence: "已確認（既有功能回歸測試、新 UI 的 smoke test）／未確認（Firestore Rules 是否能通過真實編譯與執行、access-call 預算是否真的符合限制）／明確未完成（賽事詳細頁、管理端報名管理介面）",
    userNextSteps: ["審核本次交付的 firestore.rules／test.js／indexes.json 是否符合十一輪審查的最終結論", "在有網路的環境安裝 firebase-tools 並實際執行 Emulator 測試", "決定是否要我繼續實作賽事詳細頁與管理端報名管理介面，這兩部分完成前 Phase 3 仍不算完整、不建議部署"]
  },
  {
    version: "v13.12.3",
    updateLevel: "PATCH",
    updateLevelLabel: "修正（安全性審查）",
    title: "修正 publicTournaments 一般更新白名單允許 staff 修改 visibility 的權限不一致，修正兩項欄位不完整的錯誤測試",
    publicSummary: "回應審查意見：publicTournaments 的一般更新白名單先前包含 visibility，被指派的 staff 因此能把公開賽事直接改成 private，與 tournaments/{code} 本身禁止 staff 修改 visibility 的規則不一致。已拆分為 admin 專用（含 visibility）與 staff 專用（不含 visibility）兩條白名單。同時修正 firestore.rules.test.js 中「第一次 super_admin bootstrap」測試欄位不完整的問題。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署（使用者要求先審核，本版本不宣稱 Rules 測試已在真實 Emulator 執行通過）",
    modifiedAreas: ["firestore.rules（publicTournaments update）", "firestore.rules.test.js（bootstrap 測試修正＋新增 3 項 visibility 情境）"],
    added: [
      "firestore.rules.test.js 新增 3 項情境：assigned staff 修改 bracketView 成功、assigned staff 修改 visibility 失敗、admin 修改 visibility 成功",
      "firestore.rules.test.js 新增：bootstrap 缺少 displayName 時失敗、完整欄位時第一次 bootstrap 成功"
    ],
    changed: [
      "publicTournaments 的 update 規則從「admin／被指派 staff 共用同一份含 visibility 的白名單」拆分為兩條：admin 以上的白名單包含 visibility，staff（即使被分派）的白名單明確排除 visibility",
      "移除已不再使用的 canManagePublicMirror(code) 共用 helper，改為在 admin／staff 兩個分支各自明確寫出判斷條件，避免共用邏輯掩蓋兩者權限實際上不同",
      "修正 firestore.rules.test.js 中「first-ever super_admin bootstrap succeeds」與「a SECOND attempt to self-create as super_admin fails」兩項測試，原本只提供 role/active/email 三個欄位，實際規則要求 displayName/email/role/active/createdAt/lastLoginAt 六個欄位且 displayName/email 需為字串，已補齊完整欄位"
    ],
    fixed: [
      "**確認的權限不一致**：publicTournaments 一般更新的白名單先前允許被指派的 staff 修改 visibility，代表 staff 可以片面把公開賽事改成 private（或反過來），但 tournaments/{code} 本身的規則明確只允許 admin 以上修改 visibility——同一份資料的兩個集合，權限標準不一致。已修正為 staff 的更新白名單不含 visibility，只有 admin 以上能透過 publicTournaments 修改這個欄位",
      "修正兩項測試原本欄位不完整、實際上會因為缺欄位而非測試意圖驗證的原因失敗或成功的問題，確保測試真正驗證的是「bootstrap 是否已存在」這件事本身，而不是意外撞上另一個不相關的欄位檢查"
    ],
    removed: ["canManagePublicMirror(code)（已改為在 update 規則的 admin／staff 分支各自明確寫出，不再共用）"],
    dataStructureImpact: "無變更。",
    firebaseImpact: "無新增讀寫路徑。",
    securityRulesImpact: "publicTournaments 的 update 規則拆分為三個互斥分支（admin 含 visibility／staff 不含 visibility／super_admin 清理），詳見上方。",
    permissionImpact: "staff 現在完全無法透過 publicTournaments 修改 visibility，即使被分派到該賽事；此權限現在僅限 admin 以上，與 tournaments/{code} 本身的限制一致。",
    testResult: "詳見報告中依五類分開列出的測試結果。**Rules 測試本身未在真實 Firebase Emulator 執行過，不宣稱通過，除非附上實際執行輸出。**",
    knownLimitations: [
      "本次的 Rules 修正邏輯正確性僅透過人工逐行閱讀與應用層測試間接驗證，尚未在真實 Firestore Emulator 執行過",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼 + 使用者對 v13.12.2 的具體審查意見",
    confidence: "已確認（Rules 白名單拆分的程式碼審查結果）／未確認（真實 Firestore Emulator 執行結果）",
    userNextSteps: ["在有網路環境安裝 firebase-tools 與 @firebase/rules-unit-testing，實際執行 firestore.rules.test.js 並回報實際輸出", "確認無誤後由您自行決定部署時機"]
  },
  {
    version: "v13.12.2",
    updateLevel: "PATCH",
    updateLevelLabel: "修正（安全性審查）",
    title: "修正 publicTournaments Rules 過度放寬（isStaffOrAbove()）造成的權限漏洞，收緊 create/update 為 admin/被指派 staff/super_admin 分層判斷",
    publicSummary: "回應審查意見：publicTournaments 的 create/update 先前使用 isStaffOrAbove()，任何在職 staff 都能建立假的公開賽事或修改未被分派的賽事，即使前端從不這樣呼叫，仍可被直接對 Firebase 發出的請求繞過。已改為明確分層：create 僅限 admin 以上且必須有對應 tournaments/{code}；update 一般內容僅限 admin 或被指派 staff；移除舊版私人欄位僅限 super_admin，且 Rules 與應用程式端動作分派兩層都有檢查。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署（使用者明確要求先審核新版 firestore.rules 與清理邏輯，本版本不建議立即部署 Rules、不建議立即執行清理，也不宣稱 Rules 測試已通過）",
    modifiedAreas: ["firestore.rules（publicTournaments create/update）", "firestore.rules.test.js（修正既有錯誤測試＋新增 8 項情境）"],
    added: [
      "tournamentExistsFor(code)／tournamentDataFor(code)／canManagePublicMirror(code)：新增的安全 helper，先用 exists() 確認 tournaments/{code} 存在，才呼叫 get().data，避免對不存在文件直接取值",
      "firestore.rules.test.js 新增 8 項情境：未分派 staff 不可更新、staff 不可建立新公開鏡像、被分派/名單未設限 staff 可更新既有鏡像、super_admin 可清理舊欄位、一般 admin 不可清理、staff 不可清理、無對應 tournaments/{code} 時不可建立公開鏡像"
    ],
    changed: [
      "publicTournaments 的 create 規則從 isStaffOrAbove() 收緊為 isAdminOrAbove() 且必須 tournamentExistsFor(code)",
      "publicTournaments 的 update 規則從單一 isStaffOrAbove() 改為兩個互斥分支：(a) admin 以上或被指派 staff 可做一般內容更新，(b) 僅 super_admin 可移除舊版 data／assignedStaffUids，且該次寫入不可夾帶其他業務欄位變更",
      "修正 firestore.rules.test.js 中原本會實際失敗、卻被錯誤斷言為成功的「玩家自助建立帳號」測試，補齊 Rules 要求的完整欄位（uid/displayName/realName/nickname/phone/phoneVerified/provider/profileCompleted/createdAt/updatedAt/lastLoginAt），並新增「欄位不齊會失敗」「夾帶白名單外欄位會失敗」兩項對照測試"
    ],
    fixed: [
      "**確認的安全漏洞**：publicTournaments 的 create/update 先前用 isStaffOrAbove()，任何在職 staff（不論是否被分派到該賽事）都能建立假的公開賽事、或修改任意一場賽事的公開鏡像，且此漏洞不依賴前端是否會這樣呼叫——使用者可直接對 Firebase 發出請求繞過前端限制。已修正為 admin 以上才可建立，一般更新僅限 admin 或被指派 staff，且用安全的 exists() 判斷避免對不存在文件取值出錯",
      "公開資料清理（移除舊版 data／assignedStaffUids）先前僅在應用程式的 action 分派層檢查 super_admin，Rules 本身沒有對應限制，理論上可被繞過應用程式直接對 Firebase 呼叫執行；現在 Rules 本身也明確限制此操作僅限 super_admin",
      "修正 firestore.rules 第 245 行前後仍稱公開鏡像欄位為「data」的過時註解，更新為現行的「bracketView」"
    ],
    removed: [],
    dataStructureImpact: "無變更。",
    firebaseImpact: "publicTournaments 的 update 現在需要額外一次跨文件讀取（tournaments/{code}）來判斷 staff 是否被指派，僅發生在 staff 寫入時；admin/super_admin 的寫入不受影響。",
    securityRulesImpact: "publicTournaments 的 create/update 規則大幅收緊，詳見上方“changed”與“fixed”。",
    permissionImpact: "staff 現在只能更新被指派（或未設限）的賽事之公開鏡像，不再能更新任意賽事；staff 完全不能建立新的公開鏡像；一般 admin 不能執行舊版私人欄位清理，僅 super_admin 可以。",
    testResult: "詳見報告中依「應用層測試／本地流程測試／Firestore Emulator Rules 測試／真實 Firebase 測試／真實手機瀏覽器測試」五類分開列出的結果。**Rules 測試本身未在真實 Firebase Emulator 執行過，不宣稱通過。**",
    knownLimitations: [
      "本次的 Rules 修正邏輯正確性僅透過人工逐行閱讀與應用層測試間接驗證，尚未在真實 Firestore Emulator 執行過，需要您或工程團隊在有網路環境安裝並執行 firebase-tools/@firebase/rules-unit-testing 後才能確認真正通過",
      "「新 Rules 部署後，既有未清理的 publicTournaments 文件是否仍能正常 pushUpdate()」這一點，本次僅能提供理論分析（見下方部署順序說明），未經真實環境驗證",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼 + 使用者提出的具體安全審查意見",
    confidence: "已確認（Rules 白名單與分層邏輯的程式碼審查結果）／未確認（真實 Firestore Emulator 執行結果、真實環境部署後的實際行為）",
    userNextSteps: ["在有網路環境安裝 firebase-tools 與 @firebase/rules-unit-testing，實際執行 firestore.rules.test.js 並確認全部通過", "審核本次的部署順序建議", "確認無誤後由您自行決定部署時機"]
  },
  {
    version: "v13.12.1",
    updateLevel: "PATCH",
    updateLevelLabel: "修正",
    title: "修正管理/玩家模式切換未重新查詢公開賽事、courtAssignments 內部鎖定資訊外洩，補強查詢錯誤診斷與清理一致性",
    publicSummary: "修正同一瀏覽器分頁內從管理模式切換到玩家模式後，公開賽事清單沒有重新查詢、繼續顯示舊快取（可能是空的）的問題；修正公開鏡像 courtAssignments 曾經整包複製、可能外洩 lockedBy/lockedAt 內部鎖定欄位的安全問題；並針對上一版報告中造成混淆的部分做了程式碼層級的澄清與驗證。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署（使用者要求先審核 firestore.rules 與清理邏輯，確認後才部署，本版本刻意不建議立即發布或執行清理）",
    modifiedAreas: ["模式切換（switch-to-player-mode）", "公開鏡像欄位（buildPublicMirrorFields 的 courtAssignments 部分）", "firestore.rules.test.js（欄位名稱更新＋新增情境）"],
    added: [
      "switch-to-player-mode 切換時明確重置 publicTournamentsCache／publicTournamentsError 為初始值，強制下一次進入「賽事資訊」分頁時重新查詢",
      "firestore.rules.test.js 新增：assignedStaffUids 於 create 時被拒絕、舊版 data/assignedStaffUids 只能被移除不能被賦予新值、讀取不存在代碼會乾淨地成功（而非拋出規則錯誤）等情境"
    ],
    changed: [
      "buildPublicMirrorFields() 的 courtAssignments 從整包複製 state.courtAssignments，改為逐欄位白名單只保留 currentMatchId／nextMatchId／status，移除 lockedBy／lockedAt",
      "firestore.rules.test.js 中所有 publicTournaments 相關的欄位名稱從舊版 `data` 更新為現行的 `bracketView`，與實際程式碼一致"
    ],
    fixed: [
      "**根本原因**：`publicTournamentsCache` 是整個瀏覽器分頁 session 生命週期的變數，只有在第一次宣告時預設為 null；`switch-to-player-mode`／`switch-to-admin-mode` 先前從未重置過它。只要同一分頁曾經顯示過玩家的「賽事資訊」畫面一次（哪怕當時公開清單是空的），這個變數就會停留在非 null 的值，之後即使管理端在同一分頁發布了新賽事、再切換回玩家模式，畫面判斷式 `if(publicTournamentsCache===null)` 不會成立，就不會重新查詢，會繼續顯示舊的（可能是空的）快取結果——這與管理端發布成功但玩家端看不到賽事的現象一致",
      "courtAssignments 整包複製到公開鏡像，會連同 lockedBy（工作人員 UID）與 lockedAt（內部鎖定時間）一起外洩，現已改為明確白名單只保留三個公開必要欄位"
    ],
    removed: [],
    dataStructureImpact: "無變更；courtAssignments 在 bracketView 內的欄位範圍縮小，不影響既有頂層欄位。",
    firebaseImpact: "無新增讀寫路徑。",
    securityRulesImpact: "本次未變更 firestore.rules 本身的規則邏輯（上一版的白名單、!exists() 安全判斷維持不變）；僅更新了 firestore.rules.test.js 的測試內容使其與現行規則/欄位名稱一致，並新增幾項情境。",
    permissionImpact: "無變更。",
    testResult: "詳見下方分開列出的四類測試結果說明。",
    knownLimitations: [
      "模式切換 bug 修正的是「同一分頁內角色切換未重新查詢」這個已確認、可重現的機制；無法斷言這就是使用者原始事故的唯一或確切成因，因為原始事故的實際操作路徑（是否為同分頁切換、或完全獨立的登入）本環境無法得知",
      "Firestore Rules 無法驗證 bracketView 字串內部的 JSON 結構——courtAssignments/players/matches 的欄位範圍完全由應用程式碼（buildPublicMirrorFields）決定與保證，Rules 在這一層沒有任何防護能力，這點與上一版說明一致，本版本沒有、也無法改變這個架構限制",
      "firestore.rules.test.js 仍然從未在真實 Firebase Emulator 執行過（環境無網路存取），僅為程式碼可讀性與撰寫完整度的更新",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼 + 使用者於上一輪提出的具體矛盾與質疑",
    confidence: "已確認（模式切換快取 bug 為可重現的真實程式邏輯問題；courtAssignments 洩漏為可驗證的真實程式碼問題）／未確認（是否為使用者原始事故的確切成因）",
    userNextSteps: ["審核本次提供的 firestore.rules 與 firestore.rules.test.js 內容", "確認無誤後，由您決定是否部署 Rules 及執行既有公開資料清理", "若可行，在真實環境測試「管理模式發布後切換到玩家模式」這個具體操作流程，確認清單能正確重新整理"]
  },
  {
    version: "v13.12.0",
    updateLevel: "MINOR",
    updateLevelLabel: "修正",
    title: "修正管理端發布成功但玩家端看不到賽事的問題，並修正公開賽事資料含私人欄位的安全漏洞",
    publicSummary: "統一報名狀態判定邏輯與時間解析，讓查詢真正失敗時顯示正確的中文錯誤說明而非誤判成「沒有賽事」；同時修正 publicTournaments 公開集合中不當包含完整私人資料與工作人員名單的安全問題，並提供既有資料的清理工具。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["玩家端賽事分類與時間解析", "公開賽事查詢錯誤處理", "publicTournaments 寫入內容（三處）", "既有公開資料清理工具（新建）", "Firestore Rules（publicTournaments 欄位白名單）"],
    added: [
      "REGISTRATION_STATUS_VALUES/REGISTRATION_STATUS_LABELS：統一報名狀態枚舉（draft/scheduled/open/full/closed/cancelled）與中文標籤，全系統唯一來源",
      "normalizeRegistrationStatusValue()：舊資料相容轉換（upcoming/openingSoon→scheduled，started→closed），絕不讓舊賽事消失",
      "normalizeDateTime()：統一時間解析，支援 epoch 毫秒 number／Firestore Timestamp／JS Date／ISO 字串／空值，無法解析時回傳 null 並記錄警告，絕不拋出例外中斷整個查詢",
      "getEffectiveRegistrationStatus()：唯一的報名狀態分類函式，依 cancelled→closed→full→scheduled→open→舊值相容 的優先順序判定",
      "queryPublicTournaments() 回傳結構化結果 {ok, items, rawCount, excluded}，查詢失敗時保留 Firebase 錯誤碼、查詢條件、原始文件數、逐筆排除原因於 console",
      "PUBLIC_TOURNAMENTS_ERROR_MESSAGES：區分 permission-denied／failed-precondition／network 的正確中文說明，不再與「查詢成功但 0 筆」共用同一句話",
      "buildPublicMirrorFields()：明確白名單重建公開鏡像欄位（僅限賽事名稱/地點/日期/賽制、選手 id/name/checkedIn、對戰結構、對戰台狀態、晉級結果），完全不 spread 完整私人 state",
      "既有公開資料清理工具（僅限 super_admin，帳號管理頁面）：檢查需清理文件數→顯示預計處理數量→確認後執行，只重建安全欄位、不刪除賽事、不變更文件ID或代碼、可重複執行"
    ],
    changed: [
      "玩家端「賽事資訊」的分類判定全面改用 getEffectiveRegistrationStatus()，不再直接比對原始 registrationStatus 字串",
      "管理端報名設定頁面的「我的賽程狀態」顯示也改用同一套統一分類函式，與玩家端保證邏輯一致",
      "createRoom()／pushUpdate()／confirmMatchTransaction() 寫入 publicTournaments 時，data 欄位改為 bracketView（明確白名單），並移除 assignedStaffUids",
      "joinRoomPublic() 與 queryPublicTournaments() 改為優先讀取 bracketView，若文件仍是舊格式則相容讀取舊的 data 欄位，保證舊賽事的即時觀賽功能不中斷"
    ],
    fixed: [
      "**確認修正的問題**：publicTournaments 公開集合先前直接 spread 完整私人 state 到 data 欄位、並包含 assignedStaffUids 頂層欄位，已在真實 Firebase 環境的 BXH-3DX6ZP 文件證實存在——已修正為明確白名單，且提供既有資料清理工具",
      "查詢 publicTournaments 失敗時，先前會被靜默吞掉並顯示「目前尚無公開賽事資訊」，現在會正確區分權限不足／索引未建立／網路問題，並在 console 保留完整診斷資訊"
    ],
    removed: [],
    dataStructureImpact: "publicTournaments 文件結構變更：新文件不再含 data／assignedStaffUids，改為 bracketView；既有舊文件仍可正常運作（讀取端相容），建議透過新增的清理工具處理。",
    firebaseImpact: "queryPublicTournaments() 查詢條件本身未變更（仍是單一 where 子句），僅回傳格式與錯誤處理改變；新增 previewLegacyPublicDocs()／cleanupLegacyPublicDocs() 兩個維護性用途的讀取/寫入操作，僅由 super_admin 手動觸發。",
    securityRulesImpact: "publicTournaments 的 create/update 欄位白名單移除 data／assignedStaffUids，改為 bracketView；update 規則額外允許這兩個舊欄位以「僅能被移除、不能被賦值」的方式出現在異動中，讓清理工具可以安全移除舊資料。",
    permissionImpact: "無變更既有角色權限範圍；清理工具新增至 SUPER_ADMIN_ONLY_ACTIONS，僅 super_admin 可執行。",
    testResult: "已完整比對您提供的 BXH-3DX6ZP 真實欄位資料：直接以此真實資料呼叫現行 categorizePublicTournaments() 邏輯，結果正確分類為「即將開放報名」——這代表分類邏輯本身在此資料下運作正確。已新增情境測試涵蓋您列出的全部 15 項驗收：讀到真實資料、scheduled 正確辨識、epoch 毫秒正確解析（含 Timestamp-like／秒制／ISO 字串／空值／格式錯誤不拋錯）、effectiveRegistrationStatus 正確為 scheduled、正確歸類「即將開放報名」、到達開放時間變為 open、到達截止時間變為 closed 並從三分類消失、額滿正確判定 full、私人賽事不顯示、查詢錯誤不再誤判為 0 筆、公開鏡像徹底不含 phone/email/internalNotes/report/registrations/assignedStaffUids 但保留可觀賽所需的對戰結構、舊版 upcoming 同義字仍相容、重複呼叫結果一致。連同其餘既有測試共 44 支全數通過。",
    rulesTestNote: "本次未新增獨立的 Rules 模擬器測試檔（既有 firestore.rules.test.js 因無 Emulator 環境仍未執行，狀態與先前相同）；本次的 Rules 白名單調整已透過應用層測試間接驗證 create/update 呼叫時傳入的欄位集合與新白名單完全對應，但實際 Firestore Rules 引擎的判定結果仍未經真實環境驗證。",
    knownLimitations: [
      "**誠實說明根本原因的不確定性**：我用您提供的完整真實欄位資料，直接呼叫目前（含本次修正前）的 categorizePublicTournaments() 進行測試，結果正確顯示在「即將開放報名」——這代表分類邏輯本身，套用在這筆資料上，原本就是正確的。我沒有辦法在本環境重現「管理端顯示已同步但玩家端讀不到」這個確切現象本身，最可能的原因是 Firestore 查詢層級或 Security Rules 判定在真實環境中發生了本環境無法模擬的問題（例如索引、真實網路狀況、或 Rules 引擎在特定情境下的判定）。本次的修正是針對您列出的全部四個假設情境（狀態字串不一致、時間型別不一致、query條件不符、錯誤被誤判為0筆）進行了全面強化與統一，並修正了一個各自獨立、已確認存在的安全問題，但我無法百分之百斷言是哪一個機制造成了這次的實際事故——請部署後實際用 BXH-3DX6ZP 或新建的測試賽事驗證，若問題仍然存在，屆時 console 中新增的診斷紀錄（Firebase 錯誤碼、原始文件數、逐筆排除原因）應該能提供更明確的線索",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼 + 使用者提供的真實 Firestore 欄位資料",
    confidence: "已確認（公開資料安全問題、統一分類邏輯的程式行為）／未確認且誠實揭露（玩家端讀不到賽事的確切根本原因，因無法在本環境重現真實 Firebase 查詢/Rules 判定過程）",
    userNextSteps: ["重新部署更新後的 firestore.rules", "在真實環境用 BXH-3DX6ZP 或新建測試賽事驗證問題是否已解決", "以 super_admin 身分執行「公開賽事資料清理」工具，處理既有的 publicTournaments 文件", "若問題仍然存在，請提供瀏覽器 console 的完整診斷輸出（新版已記錄 Firebase 錯誤碼與排除原因），以便進一步鎖定真正根因"]
  },
  {
    version: "v13.11.0",
    updateLevel: "MINOR",
    updateLevelLabel: "修正",
    title: "修正頂部雲端狀態列「切換賽事」及「離開賽事」無反應問題，並補上完整的驗證後才替換流程",
    publicSummary: "修正玩家中心與部分畫面點擊「切換賽事」「離開賽事」沒有任何反應的問題；切換賽事現在會先預覽新賽事資訊、確認後才真正切換；離開賽事會先確認尚無待同步資料、確認後才清除連線，且離開後回到「尚未選擇賽事」畫面而不是空白頁或登出。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["玩家中心／認證畫面外層（補回遺漏的彈窗渲染）", "切換賽事流程（新建）", "離開賽事流程（重寫）", "頂部雲端狀態列"],
    added: [
      "previewTournamentByCode()：唯讀驗證函式，只讀取並回傳新賽事資訊，完全不觸碰目前的 state／cloudCode／監聽",
      "commitJoinedTournamentData()：從 resolveAndJoinTournamentByCode() 拆出的共用「正式替換」函式，切換確認與一般加入共用同一套邏輯",
      "renderSwitchTournamentModal()：兩步驟切換視窗（輸入代碼→預覽新賽事名稱/代碼/日期/狀態→確認切換）",
      "commitLeaveTournament()：明確只清除本裝置的連線與畫面狀態，不呼叫任何刪除/清空 Firestore 的函式",
      "「尚未選擇賽事」管理員首頁（admin-no-tournament），離開賽事後導向此畫面，提供輸入代碼／建立新賽事／前往賽事紀錄",
      "離開賽事前檢查 cloudSyncPending，若仍有未同步資料，提供「重試同步」而非直接離開"
    ],
    changed: [
      "「切換賽事」不再直接開啟陽春的加入視窗，改為先預覽新賽事資訊、二次確認後才真正切換",
      "「離開賽事」按鈕文字統一為「離開目前賽事」，離開後導向專屬的「尚未選擇賽事」畫面而非維持原畫面或空白",
      "輸入與目前相同的代碼時，顯示「您目前已在此賽事中。」，不清除畫面"
    ],
    fixed: [
      "**根本原因**：renderPlayerCenterLoggedIn()（玩家中心）與 authShellClose()（登入/玩家相關畫面外層，含 renderPlayerHomeScreen）先前只包含 renderModal()，完全沒有包含 renderCloudJoinModal()。點擊按鈕時，程式內部狀態（cloudJoinModalOpen、pendingModal）確實正確被設定，但由於這兩個畫面的渲染輸出從未包含彈窗的 HTML，畫面上什麼都不會出現——這正是「看起來可以操作，但沒有完成任何功能」的確切原因。這與兩輪之前「雲端狀態列從玩家中心消失」是同一類問題：較新畫面在重建時遺漏了既有共用元件"
    ],
    removed: [],
    dataStructureImpact: "無變更。",
    firebaseImpact: "無新增讀寫路徑；切換賽事的預覽步驟只讀取一次，確認後直接使用已讀取的資料建立監聽，不會重複讀取。",
    securityRulesImpact: "無變更；權限判斷沿用既有的 canJoinCloudRoom()（player/guest 使用公開唯讀路徑）與 hasAdminAccess()/isAssignedStaff()（透過既有 joinRoom/joinRoomPublic 呼叫路徑，staff 依然無法繞過 assignedStaffUids）。",
    permissionImpact: "無變更既有角色權限範圍；staff 切換賽事時仍受現有 Firestore Rules 對 assignedStaffUids 的限制約束（透過既有的 joinRoom() 呼叫路徑，非本次新增的例外）。",
    testResult: "已通過：新增情境測試對應您列出的全部 20 項驗收項目（開啟視窗、取消/未輸入/錯誤代碼/無權限代碼皆停留原賽事、相同代碼顯示提示、驗證成功後才解除舊監聽、切換成功顯示新資料、切換失敗不出現空白頁、離開顯示確認視窗、取消保持原狀、確認後回到尚未選擇賽事首頁且管理員仍登入、尚有同步資料時阻擋離開並提供重試、重複點擊不會建立重複監聽、切換後舊監聽確實解除）。連同其餘既有測試共 42 支全數通過。**除錯過程中的誠實記錄**：我在尋找根本原因時，自己撰寫的其中一支診斷測試檔忘記停用真實的 init() 函式，導致背景執行的 init() 用空白資料覆蓋了測試手動設定的狀態，一度誤以為找到了另一個嚴重的競態問題；後來透過逐步排除找出這是我自己測試腳本的疏漏，並非應用程式本身的問題，特此誠實記錄避免誤導。",
    knownLimitations: [
      "「釋放裁判台鎖定」目前只是清除 courtAssignments 內的 lockedBy/lockedAt 欄位（本應用目前沒有真正跨裝置的鎖定識別機制，這是既有設計的延伸而非本次新建的鎖定系統）",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼 + 逐步排除法找出的實際根本原因",
    confidence: "已確認（程式邏輯與情境測試，含根本原因的直接重現）／未實測（真實瀏覽器與行動裝置的實際點擊體驗）",
    userNextSteps: ["下載本次新版 HTML 並實際測試切換賽事與離開賽事流程", "以真實多裝置環境測試同步中離開的阻擋與重試機制", "確認無誤後恢復後續 Phase 開發"]
  },
  {
    version: "v13.10.0",
    updateLevel: "MINOR",
    updateLevelLabel: "修正",
    title: "修正「手動輸入賽事代碼」入口消失問題，統一分享連結與手動輸入邏輯",
    publicSummary: "修正玩家中心與遊客入口的「輸入賽事代碼」按鈕消失的問題；分享連結與手動輸入代碼現在共用同一套驗證與讀取邏輯；找不到賽事、私人賽事、網路中斷等情境都會顯示正確的中文說明，不會出現原始 Firebase 錯誤碼。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["玩家中心（補回輸入代碼入口）", "雲端狀態列", "手動輸入代碼視窗", "分享連結解析", "Firestore Security Rules（publicTournaments 讀取）"],
    added: [
      "resolveAndJoinTournamentByCode()：唯一的共用函式，分享連結與手動輸入代碼都呼叫這一個函式，不再有兩套獨立邏輯",
      "normalizeRoomCodeInput()：統一的代碼正規化（去除空白、轉大寫、可接受有無 BXH- 前綴）",
      "joinRoom()／joinRoomPublic() 回傳結構化結果 {ok, reason}，區分 not-found／private／network 三種失敗原因",
      "輸入視窗支援 Enter 鍵／手機鍵盤「前往」送出",
      "「最近查看」功能：本機保存最近 3 筆公開賽事的 code／name／viewedAt，僅在真實成功查看後才寫入，不建立假資料",
      "「複製代碼」按鈕",
      "canJoinCloudRoom() 新增 player 角色"
    ],
    changed: [
      "renderPlayerHomeScreen()／renderPlayerCenterLoggedIn() 補回雲端狀態列（這正是入口消失的根本原因——上一階段重建玩家中心時未攜帶這段既有元件）",
      "網址代碼無效或找不到時，不再顯示獨立的錯誤頁面，改為自動導回一般畫面並開啟手動輸入代碼視窗（保留原輸入值），避免卡在死路"
    ],
    fixed: [
      "**根本原因**：玩家中心（player-home／player-center）在先前分階段重建時，是從零開始撰寫全新畫面，從未攜帶原本就存在的雲端狀態列元件，導致「輸入賽事代碼」入口在玩家與遊客的新版入口中完全消失",
      "修正 canJoinCloudRoom() 遺漏 player 角色，導致玩家帳號實際上被擋下無法手動輸入代碼",
      "修正 publicTournaments 讀取規則缺少 !exists() 安全判斷，導致查詢不存在的代碼時規則引擎直接拋錯，而不是乾淨地回傳「找不到」"
    ],
    removed: [],
    dataStructureImpact: "無變更；新增的「最近查看」僅使用本機儲存的一個新 key，內容僅有 code/name/viewedAt 三個欄位。",
    firebaseImpact: "無新增讀寫路徑；joinRoom/joinRoomPublic 的回傳格式改變，呼叫端已同步更新。",
    securityRulesImpact: "publicTournaments 讀取規則新增 !exists() 安全判斷；其餘規則本次未變更。",
    permissionImpact: "canJoinCloudRoom() 新增 player 角色，讓玩家可手動輸入代碼查看公開賽事，權限範圍與遊客相同（唯讀，僅限公開資料）。",
    testResult: "已通過：新增 12 項情境測試對應您列出的全部驗收項目（分享連結自動進入、手動輸入完整/無前綴/小寫代碼、錯誤代碼顯示找不到、私人賽事拒絕遊客、玩家使用安全的公開讀取路徑、網路中斷顯示正確訊息不卡死、玩家中心顯示輸入代碼入口、LINE瀏覽器鍵盤送出邏輯、網址代碼錯誤時自動改用手動輸入、登出後最近查看清單不含私人資料）。過程中也發現並修正了三個既有測試檔（test_cloud_sync.js、test_watch_url.js、test_guest_cloud_join.js）使用舊版 3 碼格式與已移除按鈕名稱的過時內容，重寫後一併確認通過。連同其餘既有測試共 41 支全數通過。",
    knownLimitations: [
      "「最近查看」功能僅實作最小可行版本（3 筆，純本機儲存），未做進一步的 UI 精緻化",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（程式邏輯與情境測試）／未實測（真實 Firebase 環境下的實際權限判斷效果、真實 LINE 內建瀏覽器的鍵盤送出行為）",
    userNextSteps: ["將更新後的 firestore.rules（publicTournaments 讀取規則）重新部署到 Firebase Console", "下載新版 HTML 並實際測試手動輸入代碼與分享連結", "確認無誤後恢復後續 Phase 開發"]
  },
  {
    version: "v13.9.0",
    updateLevel: "MINOR",
    updateLevelLabel: "功能",
    title: "玩家中心「賽事資訊」頁面優化（原「找賽事」）",
    publicSummary: "「找賽事」更名為「賽事資訊」，重新設計為進行中／開放報名／即將開放報名三個分類，每類預設只顯示兩場並可獨立展開；篩選區預設收合；同一賽事不會重複顯示；草稿、封存、私人賽事不會出現在玩家端。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["玩家中心（賽事資訊分頁完整重建）"],
    added: [
      "categorizePublicTournaments()：依 tournament code 去除重複、依優先順序（進行中＞開放報名＞即將開放）分類，並用儲存的時間戳（非日期字串）正確排序",
      "每分類獨立展開/收合狀態（findEventsExpanded），純前端顯示狀態，不寫入 Firestore，切換分頁後自動恢復預設收合",
      "篩選區預設收合，只顯示「搜尋賽事」與「進階篩選」，點擊後才展開完整篩選表單",
      "renderPreservingScroll()：展開/收合與篩選操作皆保留捲動位置，不會跳回頁面頂端",
      "資料有效性檢查：僅顯示 visibility=public、已正式發布（publishedAt）、非封存（archiveStatus≠completed）的賽事，草稿/測試資料（從未發布）與已封存賽事自動排除",
      "簡化後的賽事卡片：名稱、時間、地點、賽制、報名狀態、剩餘名額/已額滿、依狀態顯示對應主要操作按鈕"
    ],
    changed: [
      "玩家主選單「找賽事」全面更名為「賽事資訊」（PLAYER_TABS 為唯一來源，手機底部選單、桌面上方選單、頁面內文字同步更新，不會出現改一半的情況）",
      "頁面資訊架構調整為：進行中的賽事 → 開放報名 → 即將開放報名 → 搜尋與篩選（篩選區移到最後且預設收合，不再佔據頁面第一畫面）",
      "缺少日期/地點的舊資料改為顯示「時間待公布」／「地點待公布」，不會造成頁面錯誤"
    ],
    fixed: [],
    removed: [],
    dataStructureImpact: "無新增欄位；分類與去重邏輯純粹依現有 publicTournaments 頂層欄位（code、visibility、publishedAt、registrationStatus、tournamentPhase 等）與既有的 archiveStatus（來自 data 內的完整賽事狀態）計算，不需要資料遷移。",
    firebaseImpact: "無新增讀寫路徑，沿用既有的 queryPublicTournaments()。",
    securityRulesImpact: "無變更。",
    permissionImpact: "無變更；本頁全程唯讀，玩家點擊「立即報名」等操作目前顯示「開發中」提示（Phase 3 才會有實際報名寫入）。",
    testResult: "已通過：新增 15 項情境測試對應您列出的全部驗收項目（選單正確顯示、剛好兩場不顯示展開按鈕、超過兩場預設顯示兩場、展開顯示全部、收合恢復兩場、各分類獨立展開、同一 code 不重複、草稿封存測試資料不顯示、私人賽事不顯示、報名截止不再列為開放、額滿正確標示、手機捲動位置保留、缺欄位不出錯、篩選後仍維持兩場與展開邏輯、不影響已報名分頁），另補充統一空狀態與篩選預設收合測試。連同其餘既有測試共 40 支全數通過。過程中發現並修正了測試輔助函式本身的一個資料同步問題（頂層欄位覆寫未同步更新巢狀 parsedData.meta），釐清後不影響對應用程式邏輯的判斷。",
    knownLimitations: [
      "「非測試資料」目前透過「是否已正式發布（publishedAt）」間接判斷，沒有獨立的測試資料標記欄位——任何從未走過「完成架構並發布」流程的賽事（包含透過「載入測試名單」建立的示範資料）自然不會出現，但若未來需要更明確的測試資料標記，建議另外新增專屬欄位",
      "「地點或線上賽事標記」目前僅檢查地點是否填寫，未新增「線上賽事」的獨立標記概念——這超出本次頁面優化的範圍，如需要請另外提出",
      "點擊賽事卡片主要操作按鈕（查看資訊/立即報名等）目前顯示「開發中」提示，實際的賽事詳細頁與報名寫入仍在 Phase 3",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（程式邏輯與情境測試）／未實測（真實 Firebase 資料下的實際顯示效果、真實手機瀏覽器的捲動體驗）",
    userNextSteps: ["下載本次新版 HTML 並實際測試賽事資訊頁面", "以真實 Firebase 專案發布數場測試賽事，確認分類、排序、去重與草稿排除效果", "確認無誤後繼續 Phase 3"]
  },
  {
    version: "v13.8.0",
    updateLevel: "MINOR",
    updateLevelLabel: "功能",
    title: "動態多裁判台系統：裁判台數量完全依「戰鬥台數量」設定產生",
    publicSummary: "裁判台不再固定顯示兩台，而是依賽事設定的戰鬥台數量動態產生對應數量的獨立裁判台，每台各自自動分派場次、自動進入比賽中，不需要手動點擊「設為進行中」。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["裁判台（完整重建為多裁判台架構）", "賽事設定（戰鬥台數量變更保護）", "多裝置同步（court 資料改為本地端確定性重算）"],
    added: [
      "state.courtAssignments：依 state.meta.stations（沿用現有欄位，未另建第二個設定）動態建立 court1～courtN，每台各自獨立的 currentMatchId／nextMatchId／status／lockedBy／lockedAt／updatedAt",
      "rebuildCourtAssignments()：自動分派演算法，每次場次異動後（比賽確認、賽制產生、跳過等）重新計算每台的當前與下一場",
      "stationExecutionQueue()：每個戰鬥台各自的可執行佇列，依既有的 station 欄位（賽事產生對戰表時就已經以輪詢方式固定分配）過濾，天生就不會有兩台搶同一場的問題",
      "skipMatch()：跳過場次，不判定勝負，該場回到本台佇列第 3 順位，不影響其他戰鬥台",
      "checkCanChangeStationCount() / redistributeStationsForCourtCount()：戰鬥台數量變更保護與尚未開始比賽場次的重新分配",
      "裁判台響應式排版：1台單欄放大、2台並排、3台以上自動網格；手機版所有裁判台上下排列＋頂部快速切換按鈕，點選平滑捲動到對應裁判台"
    ],
    changed: [
      "裁判台畫面從「一次只顯示一場，用上一場/下一場箭頭切換」全面改為「同時顯示所有已設定的戰鬥台」，移除 state.currentMatchId 作為裁判台顯示依據",
      "場次被分派為某台的當前比賽後，狀態立即自動變成 in_progress，移除手動「設為進行中」「設為下一場」按鈕（跳過與暫停/恢復保留）",
      "applyRemoteState()：不再直接信任遠端傳來的 courtAssignments 內容，改為本地端依 state.matches／state.meta.stations 重新確定性計算——因為 court 分派是純粹依比賽資料計算出的結果，不需要額外同步，也不會因為傳輸時機不同而在不同裝置間出現不一致"
    ],
    fixed: [],
    removed: ["裁判台的「上一場／下一場」導覽箭頭與對應的 ref-prev/ref-next 操作（多台同時顯示後不再需要）"],
    dataStructureImpact: "state 新增 courtAssignments 欄位（純粹由現有 matches／station／stations 資料計算而來，不需要資料遷移；舊賽事重新整理後會自動依現有資料重建）。既有 match.station 欄位沿用，未新增替代欄位。",
    firebaseImpact: "courtAssignments 隨賽事完整資料一起同步（tournaments/{code} 的 data 欄位），但即使傳輸的內容過時，接收端也會依本地端確定性重算，不依賴傳輸內容本身正確。",
    securityRulesImpact: "無變更——courtAssignments 是 tournaments 完整賽事資料的一部分，沿用既有的 tournaments/{code} 讀寫規則，未新增欄位層級的規則需求。",
    permissionImpact: "無變更；跳過場次（skip-match）已加入 ADMIN_ONLY_ACTIONS，與其他場次操作權限一致。",
    testResult: "已通過：新增 15+ 項情境測試對應您列出的全部驗收項目（1/2/4 台正確顯示、絕不寫死台數、開賽自動分派且自動進入比賽中、不需手動點擊、各台獨立下一組預覽、同一場不會被重複分派、完成一台不影響其他台、開賽後增加台數新台自動取得場次、減少使用中台數會被阻擋並顯示指定訊息、模擬重新整理後資料不變、多裝置遠端更新正確重算而非直接信任傳輸內容、響應式版面 class 正確產生、跳過場次正確回到佇列且不影響其他台）。連同其餘既有測試共 39 支全數通過。",
    knownLimitations: [
      "「跳過場次回到可執行佇列第三順位」目前的實作方式：以站台（station）為單位各自維護佇列並將被跳過場次插入佇列索引 2（即由前往後數的第 3 個位置）；若同一台短時間內連續跳過多場，重新插入的相對順序依跳過發生的時間先後處理，尚未做過大量連續跳過情境下的邊界測試",
      "多裝置真正同時操作不同戰鬥台的情境，本環境無法用真實多裝置驗證，僅驗證了「接收端會依本地資料重新確定性計算，不會盲目信任傳輸內容」這一層設計本身的正確性",
      "state.currentMatchId 欄位本身保留但不再被裁判台顯示邏輯讀取，屬於無害的殘留欄位，未進行額外清理",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（程式邏輯與情境測試）／未實測（真實多裝置同時操作、真實瀏覽器響應式版面顯示效果）",
    userNextSteps: ["下載本次新版 HTML 並實際以 1／2／4 台等不同戰鬥台數量測試", "實際以手機與桌面瀏覽器確認響應式排版效果", "如有多裝置環境，測試多位裁判同時操作不同戰鬥台是否正確不互相干擾"]
  },
  {
    version: "v13.7.4",
    updateLevel: "PATCH",
    updateLevelLabel: "修正",
    title: "修正建立雲端賽事代碼失敗（⚠ 雲端連線失敗，暫時使用本機模式）",
    publicSummary: "修正管理員登入後自動建立雲端賽事時可能失敗、顯示「雲端連線失敗，暫時使用本機模式」的問題。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署（**這次修正的是 Security Rules，必須重新部署到 Firebase Console 才會生效，光是下載新版 HTML 不會修正問題**）",
    modifiedAreas: ["Firestore Security Rules（publicTournaments）"],
    added: [],
    changed: [
      "publicTournaments/{code} 的 create/update 規則，從「檢查是否可操作對應的 tournaments/{code} 賽事」改為「直接檢查寫入者是否為在職工作人員以上」，不再需要跨文件讀取"
    ],
    fixed: [
      "**根本原因**：上一輪安全性審查修正時，把 publicTournaments 的寫入權限改成 canManageTournament(get(.../tournaments/{code}).data)——但 createRoom() 建立新賽事代碼時，是先寫入 tournaments/{code}、再另外寫入 publicTournaments/{code}，這是兩次獨立、非交易（non-transactional）的寫入，而不是同一個原子操作。第二次寫入的規則卻要求讀取第一次寫入的文件；這種跨文件、跨寫入的相依性在 Firestore 規則引擎的實際執行時序下並不保證絕對可靠，一旦第二次寫入的規則評估讀不到（或還讀不到）剛寫入的文件，整次寫入就會被拒絕，導致 createRoom() 拋出例外、回傳 null，前端顯示「雲端連線失敗，暫時使用本機模式」——這是我在上一輪修正時引入的問題，不是本次新發現的舊有漏洞",
      "修正後，publicTournaments 的權限判斷不再依賴讀取平行的 tournaments 文件：真正「是否為此賽事的被指派人員」這一層保護，本來就已經由 tournaments/{code} 本身的規則把關（staff 若沒有權限操作某場賽事，一開始就不會、也不能先成功寫入 tournaments/{code}，自然不會走到寫入 publicTournaments 這一步），因此 publicTournaments 只需確認寫入者是有效在職工作人員即可，安全性並未因此降低"
    ],
    removed: [],
    dataStructureImpact: "無變更。",
    firebaseImpact: "無新增讀寫路徑，純粹是 Security Rules 判斷邏輯的修正。",
    securityRulesImpact: "publicTournaments 的 create/update 規則變更，詳見上方；tournaments 主文件、users、system、publicPlayers 規則本次未變更。",
    permissionImpact: "無變更既有角色權限範圍。",
    testResult: "已確認 HTML 應用層級既有測試（38 支）全數維持通過，因為本次僅修改嵌入說明文字中的 Security Rules 文字本身，未變更任何 JavaScript 邏輯。**規則修正後的實際效果本身無法在本環境驗證**——本環境無法連線真實 Firestore 或執行 Firebase Emulator，需要您實際部署後測試建立雲端賽事代碼是否成功。",
    knownLimitations: [
      "tournaments/{code} 底下的 registrations／participants 子集合規則，目前仍使用相同的「讀取平行 tournaments 文件」模式；由於這兩個子集合目前沒有任何程式碼實際寫入（線上報名的正式寫入還在 Phase 3），本次未修正，但已記錄為潛在的類似風險，Phase 3 實作時需要一併檢視",
      "本次修正**必須重新部署 Security Rules 到 Firebase Console 才會生效**，單獨更新 HTML 檔案不會解決問題",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼 + 對 createRoom() 實際寫入順序與對應 Rules 的逐行比對",
    confidence: "已確認（藉由追蹤程式碼實際執行順序與規則邏輯比對，找出跨文件讀取相依性）／未實測（規則修正後在真實 Firebase 環境的實際效果）",
    userNextSteps: ["將更新後的 firestore.rules 完整內容重新貼到 Firebase Console 並發布——這是這次修正生效的必要步驟", "重新整理頁面並以管理員身分登入，確認雲端狀態列顯示「☁ 雲端已同步」而非「⚠ 雲端連線失敗」", "確認無誤後恢復後續 Phase 開發"]
  },
  {
    version: "v13.7.3",
    updateLevel: "PATCH",
    updateLevelLabel: "修正",
    title: "登入初始化競態二次修正：不再單靠計時器，加入手動復原與隨時可用的取消按鈕",
    publicSummary: "v13.7.2 的逾時修正在真實裝置上仍可能卡住，這次加入了不依賴計時器的第二層防護：手動偵測登入是否其實已經成功、隨時可按的「取消並重試」按鈕，並補上先前遺漏的例外處理。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["登入狀態處理流程（onAuthStateChanged）", "管理員登入", "玩家登入"],
    added: [
      "processAuthStateChange：把原本直接寫在監聽器裡的整段邏輯抽成具名函式，並用 try/catch/finally 完整包住——先前這段邏輯完全沒有最外層的例外處理，若 getUserProfile() 拋出例外（不只是掛住，是真的丟出錯誤，例如行動網路不穩定造成的暫時性錯誤），會直接中斷函式執行，永遠不會清除 verifying 狀態",
      "window.cloudAuth.getCurrentUser()：直接讀取 Firebase 目前登入狀態，不透過事件",
      "逾時後的手動復原機制：計時器觸發時，不會直接放棄，而是先用 getCurrentUser() 確認登入是否其實已經成功（只是 onAuthStateChanged 事件本身沒有被觸發或處理完成），若是，直接手動呼叫同一份 processAuthStateChange 完成後續流程，不建立第二條競爭路徑",
      "隨時可見的「取消並重試」按鈕：只要畫面顯示驗證中狀態（不論是等待 signIn() 本身，或等待後續驗證），就會顯示，點擊立即清除狀態並登出重置，不需要等待任何計時器",
      "loginAttemptGeneration 世代計數器：取消並重試後，先前已經送出、尚未回應的登入請求即使稍後才完成，也會辨識自己已過期而不執行，避免舊請求的結果蓋掉使用者重新嘗試後的最新狀態"
    ],
    changed: [],
    fixed: [
      "**根本原因（本次追加發現）**：上一版（v13.7.2）雖然針對 setPersistence 與個別 await 呼叫加了逾時保護，但整段 onAuthStateChanged 監聽器邏輯完全沒有最外層 try/catch，若中途拋出非預期例外，會直接跳出函式、永遠不會執行到清除 verifying 狀態的程式碼——這是先前遺漏、且與計時器機制完全獨立的第二個問題點。同時，先前的修正完全依賴 setTimeout 計時器來偵測逾時，但無法排除在特定行動裝置 WebView 環境下，背景分頁/暫時失焦等情境可能造成計時器延遲或不觸發的可能性；這次不再只依賴單一計時器機制，改為同時提供手動偵測復原與隨時可用的取消按鈕，即使計時器本身不可靠，使用者也不會被困住",
      "修正驗證中畫面的取消按鈕，先前只在 authVerifying 為真時才顯示，遺漏了 signIn() 呼叫本身尚未完成、只有 busy 狀態為真的更早期階段——這段期間畫面文字已經顯示「正在驗證帳號權限」，卻沒有任何可操作的按鈕"
    ],
    removed: [],
    dataStructureImpact: "無變更。",
    firebaseImpact: "無新增讀寫路徑。",
    securityRulesImpact: "無變更。",
    permissionImpact: "無變更。",
    testResult: "已通過：新增情境測試直接模擬「getUserProfile() 拋出例外」「signIn() 成功但 onAuthStateChanged 事件永遠不觸發」兩種先前未覆蓋的失敗模式，驗證修正後皆能正確復原或提供明確的手動退出方式；另外驗證了取消按鈕在最早期（signIn() 呼叫本身尚未完成）就已經可見並可用、世代計數器正確避免舊請求結果覆蓋新嘗試、正常登入流程不受影響。連同其餘既有測試共 38 支全數通過。",
    knownLimitations: [
      "本環境仍然無法使用真實 LINE iOS 內建瀏覽器測試，這次的修正策略特意改為「不依賴任何單一機制」（計時器＋手動偵測＋隨時可用的手動退出），是為了在無法確認先前逾時機制在真實裝置上失效的確切原因時，提供多層互不依賴的保障，而不是重複同一種可能不可靠的做法",
      "如果這次修正後問題依然存在，會強烈建議取得裝置端可觀察的除錯資訊（例如透過遠端偵錯工具查看 console 訊息、或請使用者截圖手動點擊「取消並重試」後的實際畫面），才能進一步鎖定真正尚未發現的原因",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（程式邏輯與模擬情境測試）／未實測（真實 LINE iOS 內建瀏覽器裝置）",
    userNextSteps: ["下載本次新版 HTML", "實際以 iPhone LINE 內建瀏覽器測試首次開啟頁面並登入", "若問題仍然存在，請提供裝置端 console 訊息或畫面截圖以便進一步診斷"]
  },
  {
    version: "v13.7.2",
    updateLevel: "PATCH",
    updateLevelLabel: "修正",
    title: "修正手機端（LINE 內建瀏覽器）登入初始化競態，永久卡在「正在驗證帳號權限」",
    publicSummary: "修正 iPhone 上以 LINE 內建瀏覽器第一次開啟頁面時，登入畫面可能永久卡在「正在驗證帳號權限……」、必須手動重新整理才會恢復的問題。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["Firebase 初始化（setPersistence）", "管理員登入", "玩家登入（Google／Email）", "登入狀態處理流程"],
    added: [
      "withTimeout()（模組內）／withLoginTimeout()（主程式）：通用逾時輔助函式，讓任何可能掛住的 Promise 最多等待固定時間，逾時後回傳明確的失敗結果，而不是讓呼叫端永遠等待",
      "startVerifyingTimeout()／clearVerifyingTimeout()：涵蓋整個「驗證中」階段的 10 秒硬性上限，同時涵蓋 signIn() 呼叫本身，以及 onAuthStateChanged 內部 getUserProfile() 這個獨立的掛住風險點",
      "登入逾時或失敗時，管理員登入畫面新增明確的「重新驗證」按鈕；玩家登入畫面顯示提示文字，兩者皆不需重新整理頁面即可再次嘗試"
    ],
    changed: [
      "setPersistence(browserLocalPersistence) 現在有 4 秒逾時保護，逾時或失敗時自動退回 browserSessionPersistence，確保 Firebase Auth 初始化本身不會被特定瀏覽器環境的 IndexedDB 問題卡死"
    ],
    fixed: [
      "**根本原因**：Firebase 初始化流程中 `await authMod.setPersistence(authHandle, browserLocalPersistence)` 這一行完全沒有逾時保護。LINE 的 iOS 內建瀏覽器（WKWebView）在全新程序第一次載入時，已知會出現 IndexedDB 開啟請求永久懸置（既不成功也不失敗）的情況——這一行原本用 try/catch 包住，但 try/catch 只能捕捉「拋出例外」，無法處理「永遠不 resolve 也不 reject」的情況，導致整個 Firebase 初始化流程、以及所有依賴它的登入流程，永久卡住。手動重新整理之所以「有效」，只是因為重新整理後 WebView 的 IndexedDB 狀態通常已經穩定下來，並不是原本的競態被修正——這正是不能只用重新整理掩蓋問題的原因",
      "同步修正了另一個獨立的潛在掛住風險點：即使 signIn() 本身成功，onAuthStateChanged 內部呼叫的 getUserProfile()（讀取 Firestore）如果掛住，先前的程式碼一樣沒有任何逾時保護，會讓「正在驗證帳號權限」畫面永久卡住。現在兩個風險點都有獨立的逾時保護，不會互相依賴或漏未覆蓋的路徑"
    ],
    removed: [],
    dataStructureImpact: "無變更。",
    firebaseImpact: "無新增讀寫路徑；純粹是初始化時序與逾時保護的修正。",
    securityRulesImpact: "無變更。",
    permissionImpact: "無變更。",
    testResult: "已通過：新增情境測試直接模擬兩個真實掛住點（signIn() 永遠不 resolve、getUserProfile() 永遠不 resolve），驗證修正後皆能在逾時後正確清除驗證中狀態、顯示明確錯誤訊息、不需重新整理即可再次嘗試登入；同時驗證管理員與玩家登入皆有相同的逾時保護。連同其餘既有測試共 37 支全數通過。",
    knownLimitations: [
      "本環境無法實際使用 LINE iOS 內建瀏覽器測試，修正是依據對 WKWebView IndexedDB 已知行為模式的分析、以及對程式碼實際執行路徑的追蹤，模擬的是「呼叫永遠不 resolve」這個確切的失敗模式，但無法在真實裝置上重現原始的 IndexedDB 懸置現象本身",
      "逾時時間（Firebase 初始化 persistence 4 秒、登入流程整體 10 秒）為合理預設值，實際網路環境如果普遍較慢，可能需要依實際情況調整",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼 + 對已知 WKWebView IndexedDB 行為模式的分析",
    confidence: "已確認（程式邏輯與模擬情境測試）／未實測（真實 LINE iOS 內建瀏覽器裝置）",
    userNextSteps: ["下載本次新版 HTML", "實際以 iPhone LINE 內建瀏覽器測試首次開啟頁面並登入，確認不再卡住", "確認無誤後恢復後續 Phase 開發"]
  },
  {
    version: "v13.7.1",
    updateLevel: "PATCH",
    updateLevelLabel: "安全性改善",
    title: "Security Rules 二次安全審查修正：欄位白名單、型別驗證、staff 越權防護",
    publicSummary: "進一步收緊 Firestore 規則：公開玩家/賽事鏡像資料現在有明確的欄位白名單與型別驗證，工作人員無法自行修改賽事的指派名單，玩家自助建立帳號時無法夾帶額外的權限或積分欄位。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["Firestore Security Rules"],
    added: [],
    changed: [
      "publicPlayers/{uid}：write 拆分為獨立的 create／update／delete，create 用 keys().hasOnly()，update 用 diff().affectedKeys().hasOnly()，修正第一次建立文件時可能失敗的問題；delete 限定 admin 以上",
      "publicTournaments/{code} 讀取權限：從 isSignedIn() 改為 isStaffOrAbove()，避免任何登入玩家讀取非公開賽事的鏡像資料",
      "publicTournaments/{code} create/update 新增依 HTML 實際欄位整理的白名單與型別驗證",
      "tournaments/{code} update：staff 更新時新增檢查，異動欄位不得包含 assignedStaffUids／visibility／createdBy 這三個賽事擁有權/管理欄位",
      "users/{uid} create：玩家自助建立與工作人員由管理後台建立，分別依 HTML 實際寫入欄位建立精確白名單，並對角色/active/phoneVerified/profileCompleted 等安全敏感欄位加上具體值檢查"
    ],
    fixed: [
      "修正 publicPlayers 原本用同一條 diff(resource.data) 處理 create/update，可能導致第一次建立文件時判斷不明確、既有工作人員第一次進入玩家模式建立公開資料失敗的問題",
      "修正任何已登入 player 皆可讀取非公開賽事公開鏡像資料的問題",
      "修正已被指派的 staff 理論上可自行清空或竄改 assignedStaffUids、解除賽事存取限制的問題",
      "修正玩家自助建立帳號時，理論上可以夾帶 permissions、ladderPoints、ranking、approvalStatus 等未定義或受保護欄位的問題"
    ],
    removed: [],
    dataStructureImpact: "無變更；本次為純 Security Rules 修正，不涉及任何資料結構或 HTML 程式邏輯變更。",
    firebaseImpact: "無新增讀寫路徑。",
    securityRulesImpact: "本次是針對上一版 Rules 的二次安全審查修正，詳見交付的完整 firestore.rules。",
    permissionImpact: "無變更既有角色權限範圍；本次是讓規則更精確地落實已定義的權限矩陣，防止規則本身的漏洞被利用來繞過既定限制。",
    testResult: "已確認 HTML 應用層級測試（36 支）全數維持通過，因為本次未變更任何 JavaScript 邏輯，僅重寫嵌入說明文字中的 Security Rules 文字本身。firestore.rules.test.js 已擴充 12 項新情境測試，涵蓋本次審查的全部 8 個問題點，但**這些測試從未在真實 Firebase Emulator 執行過**（本環境無網路存取），需要您或工程團隊在有網路的環境執行後才能真正確認通過。",
    knownLimitations: [
      "publicTournaments 的 data 欄位本質上是字串化的 JSON，Rules 只能驗證它是字串型別與頂層欄位白名單，無法檢查字串內部實際包了哪些欄位——這是 Firestore Rules 語言本身的限制，「data 內部已排除 registrations」這件事仍然依賴應用程式碼正確處理",
      "目前沒有「已報名玩家可讀取非公開賽事」的例外設計，因為線上報名的正式寫入功能（Phase 3）尚未實作；未來若要加入，需要新增精確條件而非籠統放行",
      "Rules 測試檔從未在真實 Firebase Emulator 執行過",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼 + 逐條核對回報的安全性問題",
    confidence: "已確認（規則邏輯人工審查，並逐一比對 HTML 實際寫入欄位）／未實測（Firestore Security Rules 於真實 Firebase 環境的實際強制效果）",
    userNextSteps: ["在有網路連線的環境安裝 firebase-tools 與 @firebase/rules-unit-testing，執行 firestore.rules.test.js 確認全部通過", "將 firestore.rules 貼到 Firebase Console 並發布", "確認無誤後恢復後續 Phase 開發"]
  },
  {
    version: "v13.7.0",
    updateLevel: "MINOR",
    updateLevelLabel: "功能",
    title: "帳號與身分模式重新設計：一個帳號，多種可使用模式",
    publicSummary: "super_admin／admin／staff 現在可以用同一組帳號直接進入玩家模式，不需要另外申辦帳號（Firebase Email 本來就是唯一值，本來會被擋下）；登入後可在管理模式與玩家模式之間切換，不需要重新輸入密碼。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["登入狀態處理流程（onAuthStateChanged）", "管理員登入", "玩家登入", "帳號選單／玩家中心（新增模式切換按鈕）", "Firestore Security Rules"],
    added: [
      "activeMode 前端介面狀態（'admin'｜'player'），與 users/{uid}.role 完全分離，只決定目前顯示哪個介面，透過既有的儲存抽象持久化（對應您建議的 sessionStorage 概念，鍵名 bxh_active_mode_v1）",
      "pendingLoginIntent：登入當下記錄「使用者點的是哪個入口」，讓唯一的 onAuthStateChanged 監聽器據此判斷要進入哪個模式，不需要猜測",
      "roleAllowsMode()：集中判斷某角色是否允許某個模式（player 角色只能玩家模式；super_admin/admin/staff 兩種模式皆可）",
      "「切換至玩家模式」（帳號選單內）／「切換至管理模式」（玩家中心頁首）按鈕，純前端狀態切換，不重新輸入密碼、不呼叫任何建立帳號的函式、不修改 role",
      "completeExistingAccountPlayerProfile()：既有工作人員帳號第一次進入玩家模式且缺少 realName 時，用 updateDoc 只補齊缺少欄位，全程使用同一個 uid，不呼叫 createUserWithEmailAndPassword",
      "ensurePublicPlayerDoc()：進入玩家模式時檢查 publicPlayers/{uid} 是否存在，不存在才建立，只寫入 publicName／avatarUrl"
    ],
    changed: [
      "onAuthStateChanged 現在會先判斷登入意圖（管理／玩家）與角色是否允許該模式，角色不允許時直接拒絕並登出，不會出現「管理員登入成功」畫面後才發現沒權限的情況",
      "users/{uid} 自行更新白名單新增 realName 欄位，但加上「只有原本是空的時候才能設定」的規則限制，避免變成本名可以自由竄改"
    ],
    fixed: ["修正 super_admin/admin/staff 帳號因 Email 唯一而完全無法使用玩家模式的問題——這不是漏洞修正，而是先前版本從未實作『一帳號多模式』這個設計"],
    removed: [],
    dataStructureImpact: "無新增集合；users/{uid} 可能新增 realName/nickname/phone 欄位（原本没有的工作人員帳號，第一次進入玩家模式後才會補上），不影響現有欄位。",
    firebaseImpact: "無新增讀寫路徑；completeExistingAccountPlayerProfile 使用 updateDoc 而非 setDoc，確保不會意外覆蓋既有欄位。",
    securityRulesImpact: "users/{uid} 自行更新白名單新增 realName（附帶「原本必須是空值」的條件限制）；其餘規則未變更。",
    permissionImpact: "無變更既有角色權限範圍；activeMode 純粹是前端介面狀態，從未傳遞給 Security Rules 或用來判斷任何安全性決策，安全性仍完全依賴 users/{uid}.role 與 active。",
    testResult: "已通過：新增測試涵蓋您列出的全部 14 項情境（super_admin/admin/staff 雙入口登入、player 從管理入口被正確阻擋且顯示「此帳號沒有管理權限」、既有帳號進入玩家模式不需重新辦帳號、切換模式後 uid/role 不變、切回管理模式權限仍在、登入後不需 F5、publicPlayers 不含私人資料、登出清除 activeMode）。連同其餘既有測試共 36 支全數通過。Security Rules 本身「未實測」——本環境無法連線真實 Firestore 或執行 Firebase Emulator。",
    knownLimitations: [
      "「重新整理頁面後仍維持合理的登入狀態與模式」這項僅能驗證程式邏輯正確讀取已儲存的 activeMode，無法在本環境模擬真實瀏覽器重新整理動作本身",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（應用層級邏輯與情境測試）／未實測（Firestore Security Rules 實際部署效果、真實瀏覽器重新整理行為）",
    userNextSteps: ["將更新後的 Security Rules（users/{uid} update 分支新增 realName）貼到 Firebase Console 並發布", "下載本次新版 HTML 實際測試登入與模式切換", "確認無誤後繼續後續 Phase"]
  },
  {
    version: "v13.6.0",
    updateLevel: "MINOR",
    updateLevelLabel: "功能",
    title: "玩家中心與線上報名系統 Phase 2：玩家中心真實介面",
    publicSummary: "玩家登入後現在會看到全新的五分頁玩家中心（首頁／找賽事／已報名／戰績／會員資料），「找賽事」會即時從 Firebase 讀取真實的公開賽事資料。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["玩家中心（完整重建為五分頁介面）", "雲端同步模組（新增 queryPublicTournaments）", "Firebase 即時更新（修正捲動位置）"],
    added: [
      "玩家中心五分頁：首頁／找賽事／已報名／戰績／會員資料，手機版固定底部選單，桌面版上方選單，同一套邏輯依螢幕寬度切換排版",
      "首頁：BXH黑金玩家身份卡（頭像/徽章、公開顯示名稱、真實姓名、玩家編號、帳號狀態、參賽次數、冠軍次數、天梯積分、目前排名）＋即將上場與近期賽事摘要",
      "找賽事：真實 Firebase 查詢（queryPublicTournaments），區分進行中/即將開放/開放報名三類，顯示開放時間、截止時間、名額與狀態；支援關鍵字/日期/地區/賽制篩選＋清除篩選＋手動重新整理",
      "已報名：完整介面與空狀態（Phase 3 尚無真實報名資料前，誠實顯示「目前沒有進行中的個人賽程」）",
      "戰績：我的參賽紀錄／歷史名次／勝敗紀錄／BXH天梯摘要，無資料時顯示「尚無參賽紀錄」或「BXH天梯尚未啟用」",
      "會員資料：頭像、真實姓名、公開顯示名稱、玩家編號、Email、手機、登入方式、編輯資料/修改密碼（占位，尚未實作真正寫入）、登出",
      "queryPublicTournaments()：查詢 publicTournaments 集合（僅用單一 where 條件，避免需要複合索引），其餘篩選在前端進行"
    ],
    changed: [
      "Email 與登入方式從舊版玩家首頁移至「會員資料」分頁，首頁不再被帳號細節佔用大量版面",
      "applyRemoteState() 現在會在 Firebase 即時更新前後保存並還原捲動位置，不再跳回頁面頂端",
      "tournamentPhase（waiting/live/done）新增為 tournaments/publicTournaments 頂層欄位，供「找賽事」判斷進行中賽事"
    ],
    fixed: [],
    removed: [],
    dataStructureImpact: "publicTournaments／tournaments 新增 tournamentPhase、location、formatType、name 頂層欄位，供玩家瀏覽與篩選使用；不影響既有欄位或資料。",
    firebaseImpact: "新增 queryPublicTournaments() 對 publicTournaments 集合的讀取查詢（單一 where 子句，不需複合索引）。",
    securityRulesImpact: "無變更，沿用 v13.5.0 的規則（player 讀取 publicTournaments 已在上一版開放）。",
    permissionImpact: "無變更；「找賽事」查詢與顯示皆為唯讀，玩家仍無法修改任何賽事或報名資料，已用測試驗證。",
    testResult: "已通過：新增 11 項情境測試，涵蓋五分頁正確渲染與切換、首頁不再顯示 Email、已報名/戰績分頁的誠實空狀態文字（含明確驗證不再出現「功能開發中」字樣）、會員資料正確顯示 Email/手機/登入方式/玩家編號、找賽事觸發真實 Firebase 查詢且不虛構資料、篩選功能正確運作、玩家權限未被本次變更放寬、管理員/工作人員介面不受影響、Firebase 即時更新正確還原捲動位置。連同其餘既有測試共 35 支全數通過。",
    knownLimitations: [
      "「編輯資料」與「修改密碼」按鈕目前只顯示提示訊息，尚未實作真正的寫入邏輯",
      "找賽事的關鍵字/地區篩選是前端字串比對，賽事數量很大時效能與精確度會下降，未來如需更精確搜尋建議導入 Algolia 或 Firestore 複合索引",
      "「找賽事」的真實 Firebase 查詢結果本環境無法連線真實 Firestore 驗證，僅驗證了程式邏輯與畫面渲染正確；實際查詢行為（含索引是否足夠）需於真實環境確認",
      "已報名／戰績分頁的實際資料串接留待 Phase 3、Phase 5",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》"
    ],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（應用層級邏輯與畫面渲染）／未實測（對真實 Firestore 的查詢行為）",
    userNextSteps: ["下載本次新版 HTML 並實際以手機與桌面瀏覽器測試五分頁排版", "以真實 Firebase 專案測試「找賽事」查詢是否正確回傳資料", "驗收無誤後告知是否繼續 Phase 3"]
  },
  {
    version: "v13.5.0",
    updateLevel: "MINOR",
    updateLevelLabel: "安全性改善",
    title: "Security Rules 重大安全性修正：角色模型、公開/私人資料拆分、欄位級寫入保護",
    publicSummary: "修正一批 Firebase 權限漏洞：任何登入玩家原本可以讀取其他所有使用者的 Email/電話、讀取整場賽事的內部資料（含選手電話末三碼）、建立或刪除任何賽事。這些漏洞現已修正，玩家帳號的權限現在正確地被限制在自己的資料範圍內。",
    date: "2026/09/06",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署（本次規則變更範圍較大，請務必先於 Firebase Emulator 或至少測試專案完整驗證後再部署到正式環境）",
    modifiedAreas: ["Firestore Security Rules", "雲端同步模組（createRoom／pushUpdate／confirmMatchTransaction／joinRoom／subscribe）", "帳號管理（建立工作人員帳號）", "賽事設定（新增工作人員指派面板）"],
    added: [
      "三層工作人員角色 super_admin ＞ admin ＞ staff，所有角色檢查皆同時要求 active === true",
      "publicPlayers/{uid} 新集合：僅含 publicName／avatarUrl 等安全欄位，供公開排行榜與觀賽頁面讀取，取代直接讀取完整 users/{uid}",
      "publicTournaments/{code} 新集合：僅含安全公開欄位的賽事資料鏡像（不含 registrations 陣列，也就是不含選手電話末三碼），guest／未登入者一律改讀這裡，不再能讀取完整 tournaments/{code}",
      "assignedStaffUids 欄位與最簡易的指派介面：管理員可以將特定 staff／admin 指派給特定賽事，未指派時預設開放給所有在職工作人員（過渡期安全預設）",
      "使用獨立的暫時 Firebase App 實例建立工作人員帳號，修正原本會讓管理員自己的登入狀態被新帳號取代的問題",
      "firestore.rules.test.js：使用 @firebase/rules-unit-testing 撰寫的完整規則測試檔（本環境無法執行，已明確標示未實測，並附上執行指令）"
    ],
    changed: [
      "tournaments/{code} 讀取權限從「任何登入者」收緊為「僅限工作人員以上」；寫入權限從「任何登入者」收緊為「admin 以上，或被指派/未設限的 staff」",
      "users/{uid} 讀取權限從「任何登入者」收緊為「本人或 admin 以上」",
      "users/{uid} 自行更新的欄位保護從「只檢查 role/active 兩個欄位」改為 diff().affectedKeys().hasOnly([...]) 明確白名單（nickname/publicDisplayName/avatarUrl/phone/updatedAt），其餘欄位一律拒絕",
      "system/bootstrap 的判斷邏輯改用 exists() 安全寫法，修正文件尚未建立時可能導致規則評估失敗的問題",
      "guest／watch 網址與遊客加入賽事代碼的讀取路徑，全面改為讀取 publicTournaments 而非 tournaments"
    ],
    fixed: [
      "**重大**：修正任何登入玩家皆可讀取所有使用者完整資料（含 Email、電話）的漏洞",
      "**重大**：修正任何登入玩家皆可建立、修改、刪除任意賽事的漏洞",
      "**重大**：修正遊客／未登入者透過 watch 網址或賽事代碼，可讀取整份賽事內部資料（含選手電話末三碼）的漏洞——這個欄位是既有功能，本次修正前就已存在於資料中",
      "修正 users/{uid} 自行更新僅保護 role/active 兩欄位、其餘欄位（playerId、points、ladderPoints、ranking、approvalStatus、createdAt、verified、permissions、realName 等）皆可被自行竄改的漏洞",
      "修正 system/bootstrap 首次建立時可能因 resource.data 為 null 導致規則評估拋錯的問題",
      "修正管理員建立工作人員帳號時，因 Firebase Auth 客戶端 SDK 會自動切換登入身分為新帳號，導致寫入被新的（更嚴格的）規則拒絕的問題"
    ],
    removed: [],
    dataStructureImpact: "新增 publicPlayers、publicTournaments 兩個集合；tournaments 文件新增頂層 assignedStaffUids 欄位（預設空陣列）。不刪除、不搬移任何既有 tournaments 文件，賽事代碼（文件 ID）維持不變，不需要資料遷移。",
    firebaseImpact: "寫入邏輯改為每次同步時，額外寫入一份過濾後的公開資料到 publicTournaments；建立工作人員帳號改用暫時的次要 Firebase App 實例。",
    securityRulesImpact: "本次是全面性的規則重寫，詳見交付的 firestore.rules 完整檔案與回覆中的權限矩陣。",
    permissionImpact: "app 層級的既有權限判斷（ADMIN_ONLY_ACTIONS 等）未變更；本次主要是讓 Firestore Security Rules 的實際強制力對齊 app 層級原本就有的權限設計，不是新增 app 層級限制。",
    testResult: "已通過：新增 9 項應用層級情境測試（公開快照正確剔除敏感欄位、指派名單存取限制、角色分層邏輯）。連同其餘既有測試共 32 支全數通過。**Security Rules 本身「未實測」**——已撰寫完整的 firestore.rules.test.js（@firebase/rules-unit-testing），涵蓋 player 不能建立/修改/刪除賽事、不能讀取他人 Email/電話、不能修改天梯積分、inactive staff 不能寫入、admin 可執行授權操作、staff 僅能操作被分派賽事、guest 只能讀取公開資料且不能讀取完整 data blob、guest 與 player 都不能自行升權、super_admin 功能正常等情境，但本環境無網路存取，無法下載或執行 Firebase Emulator，因此這份測試檔從未被實際執行過，需要您或工程團隊在有網路的環境中執行後才能確認真正通過。",
    knownLimitations: [
      "assignedStaffUids 的過渡期「未設定＝開放給所有在職 staff」設計，代表尚未手動指派的賽事，任何在職 staff 仍可操作；如需要立即收緊特定賽事，需先手動指派。",
      "Rules 測試檔從未在真實 Firebase Emulator 執行過，僅為邏輯正確性的最佳猜測。",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。"
    ],
    dataSource: "本次對話內容 + 目前程式碼 + 逐條核對回報的安全性問題",
    confidence: "已確認（應用層級程式邏輯與情境測試）／未實測（Firestore Security Rules 於真實 Firebase 環境的實際強制效果）",
    userNextSteps: [
      "在有網路連線的環境安裝 firebase-tools 與 @firebase/rules-unit-testing，依 firestore.rules.test.js 內的指令實際執行測試，確認全部通過後才部署到正式環境",
      "部署前務必先確認現有 super_admin／staff 帳號的 users/{uid} 文件 role/active 正確",
      "將 firestore.rules 內容貼到 Firebase Console 並發布",
      "確認是否要為既有賽事手動設定 assignedStaffUids 以立即收緊存取範圍",
      "驗收無誤後才恢復 Phase 2 的後續開發"
    ]
  },
  {
    version: "v13.4.0",
    updateLevel: "MINOR",
    updateLevelLabel: "功能",
    title: "玩家中心與線上報名系統 Phase 1：報名設定與資料地基",
    publicSummary: "管理員現在可以在賽事設定中啟用線上報名，設定開放/截止時間、正取與備取人數、報名費等，並完成架構後發布。本階段尚未開放玩家實際報名。",
    date: "2026/09/05",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署（Firestore Security Rules 需另外於 Firebase Console 發布；建議索引需另外於 Firebase Console 建立）",
    modifiedAreas: ["賽事設定（新增線上報名設定面板）", "雲端同步模組（createRoom／pushUpdate）", "Firestore Security Rules"],
    added: [
      "賽事設定新增「線上報名設定」面板：啟用/不啟用切換、報名開放與截止時間、正取人數上限、備取啟用與人數上限、報名費、年齡限制、取消報名期限、活動說明、報名注意事項、公開/不公開顯示切換",
      "「將賽事標記為取消」／恢復賽事的切換",
      "「完成架構並發布」流程：發布前驗證必填資料、顯示完整預覽、確認後才正式發布",
      "computeRegistrationStatus()：依 cancelled > started > closed > full > scheduled > open 優先順序計算報名狀態",
      "Firestore tournaments 文件新增頂層報名相關欄位（registrationEnabled、registrationOpenAt/CloseAt、registrationStatus、capacity、waitlistEnabled/Capacity、confirmedCount、waitlistCount、registrationVisibility、publishedAt、eventDate、checkInAt、startAt、fee、timezone），供未來跨賽事查詢使用",
      "新增 tournaments/{code}/registrations/{uid}、tournaments/{code}/participants/{playerId}、users/{uid}/registrationRefs/{tournamentId} 三個子集合的 Security Rules（本階段僅建立地基，尚未開放玩家寫入）"
    ],
    changed: [],
    fixed: [],
    removed: [],
    dataStructureImpact: "state.meta 新增 12 個報名相關欄位，皆有安全預設值（registrationEnabled:false 等），舊賽事資料開啟時會自動補上預設值，不影響既有賽事。",
    firebaseImpact: "Firestore tournaments 文件新增多個頂層欄位（見上）；新增三個子集合但本階段沒有任何寫入操作。confirmedCount／waitlistCount 目前恆為 0（尚無真實報名資料，Phase 3 才會串接真實計數，本階段刻意不虛構數字）。",
    securityRulesImpact: "新增 isStaffOrAbove() 輔助函式；新增三個子集合規則，寫入權限暫時限定 super_admin／staff，Phase 3 開放玩家自助報名時會再修改。tournaments 主文件與 users／system 規則本次未變更。",
    permissionImpact: "所有報名設定相關操作（啟用/設定/發布/標記取消）皆已加入 ADMIN_ONLY_ACTIONS 白名單，玩家與遊客完全無法觸發，已用測試驗證。",
    testResult: "已通過：新增 13 項情境測試，涵蓋預設值、對戰表產生後鎖定設定、必填驗證（含日期先後順序、備取容量）、報名狀態依優先順序正確計算、發布前驗證與預覽、發布成功後狀態正確、以及玩家/遊客完全無法觸碰任何報名設定。連同其餘既有測試共 32 支全數通過。Security Rules 本身「未實測」——本環境無法連線真實 Firestore 或執行 Firebase Emulator。",
    knownLimitations: [
      "本階段僅涵蓋管理員端設定，玩家尚無法查詢或報名任何賽事（Phase 2、3 的範圍）。",
      "confirmedCount／waitlistCount 目前恆為 0，尚未串接真實報名資料。",
      "建議的複合索引已列於檔案頂端說明，但要到 Phase 2 才會真正被查詢用到，本階段無需建立。",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。"
    ],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（程式邏輯與情境測試）／未實測（Firestore Security Rules 實際部署效果）",
    userNextSteps: [
      "將更新後的 Security Rules 文字貼到 Firebase Console 並發布",
      "下載本次新版 HTML 並視需要部署至 GitHub Pages",
      "驗收無誤後告知是否繼續進行 Phase 2（玩家中心與賽事瀏覽）"
    ]
  },
  {
    version: "v13.3.1",
    updateLevel: "PATCH",
    updateLevelLabel: "修正",
    title: "修正玩家登入後需按F5才能進入玩家中心",
    publicSummary: "修正玩家與管理員登入後畫面沒有立即切換、需要重新整理才會生效的問題；同時修正玩家帳號若從管理員登入頁完成驗證會被誤導向管理系統的問題。",
    date: "2026/09/05",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["管理員登入", "玩家登入（Google／Email）", "登入狀態處理流程"],
    added: ["登入驗證期間顯示「正在驗證帳號權限……」，輸入框與按鈕同步停用，避免重複送出"],
    changed: [
      "onAuthStateChanged 現在是登入狀態與頁面導向的唯一權威來源；登入按鈕本身不再自行判斷角色或設定畫面，只負責執行 Authentication",
      "「記住電子郵件」的寫入時機從登入按鈕的處理邏輯移到 onAuthStateChanged 完成驗證之後"
    ],
    fixed: [
      "**根本原因**：管理員登入按鈕原本在拿到 Firebase 登入結果後，自己讀取 users/{uid} 並直接設定角色與畫面（appPhase=\"admin-success\"→\"app\"），這與另一個獨立運作的 onAuthStateChanged 監聽器形成兩條互相競爭、各自嘗試決定畫面的路徑。實際哪一個先完成、最終畫面停在哪裡，取決於 Firebase 內部非同步時序，這正是「有時候卡住、需要 F5」的行為不穩定的原因——重新整理之所以「有效」，是因為重新整理後只會乾淨地執行 onAuthStateChanged 這一條路徑，不會有競爭",
      "修正後移除管理員登入按鈕內重複的角色判斷與畫面切換邏輯，全部交由 onAuthStateChanged 統一處理",
      "修正玩家帳號透過管理員登入表單完成驗證時，會被導向管理員「登入成功」畫面及賽事管理系統的問題；現在統一由 onAuthStateChanged 依照實際角色導向對應入口，不論從哪個表單登入"
    ],
    removed: [],
    dataStructureImpact: "無新增或修改任何資料欄位。",
    firebaseImpact: "無新增或修改任何 Firestore 讀寫路徑；純粹是前端登入狀態處理流程的重構。",
    securityRulesImpact: "無變更。",
    permissionImpact: "無變更。",
    testResult: "已通過：新增情境測試，使用模擬真實 Firebase 非同步時序（signIn() 的 Promise 解析與 onAuthStateChanged 實際觸發之間刻意加入延遲）重現原始 bug 現象，驗證修正後玩家與管理員登入皆能在不重新整理的情況下正確進入對應畫面；並驗證快速連點不會觸發重複登入、Firestore 讀取變慢時仍正確顯示驗證中狀態、停用帳號正確被拒絕、玩家帳號透過管理員表單登入會被導向玩家中心而非管理系統。連同其餘既有測試共 31 支全數通過。",
    knownLimitations: [
      "本次範圍僅涵蓋登入流程本身的修正；本次需求中提出的玩家中心全面改版、線上報名、正備取管理、名單同步等大型功能尚未實作，詳見回覆說明中的範圍評估。",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。"
    ],
    dataSource: "本次對話內容 + 目前程式碼 + 直接重現回報的錯誤",
    confidence: "已確認（本次變更，含錯誤重現與修正後驗證）",
    userNextSteps: ["下載本次新版 HTML 並視需要部署至 GitHub Pages", "同步發佈更新後的 CHANGELOG.md", "確認是否要繼續進行線上報名系統的後續開發"]
  },
  {
    version: "v13.3.0",
    updateLevel: "MINOR",
    updateLevelLabel: "功能",
    title: "新增玩家登入、Google登入及玩家帳號申請",
    publicSummary: "玩家入口新增「玩家登入」與「申請帳號」，支援 Google 帳號登入與 Email 帳號申請，原本的姓名查詢功能保留並改名為「查詢賽事紀錄」。",
    date: "2026/09/05",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署（Firestore Security Rules 需另外手動於 Firebase Console 發布；Google 登入需另外在 Firebase Console 確認 Authorized domains）",
    modifiedAreas: ["玩家入口", "雲端同步模組（Authentication）", "Firestore Security Rules"],
    added: [
      "玩家中心：玩家登入／申請帳號／查詢賽事紀錄三選項＋返回身分選擇",
      "玩家登入頁：Google 登入（popup 優先，失敗自動改用 redirect）＋ Email／密碼登入＋忘記密碼",
      "玩家申請帳號頁：真實姓名／Email／密碼／暱稱（選填）／手機（選填）／同意資料使用說明",
      "Google 首次登入自動導向「完成玩家資料」，要求手動確認真實姓名，不直接套用 Google 顯示名稱",
      "登入後的玩家中心：帳號資訊、可能相符的歷史紀錄提示（不自動合併同名玩家）、BXH 天梯積分（標示功能開發中）",
      "LINE 內建瀏覽器偵測，Google 登入按鈕停用並提示改用 Safari／Chrome 開啟"
    ],
    changed: ["原本的「玩家查詢」畫面保留全部功能，改名為「查詢賽事紀錄」，移至玩家中心底下"],
    fixed: ["修正 Firestore users/{uid} 的 create 規則原本完全未檢查 role 欄位的安全缺口：任何剛登入的使用者理論上都能自行建立 role 為 super_admin／staff 的文件；修正後自行建立的文件只能是 role=='player'，或系統尚未有任何 super_admin 時的一次性 bootstrap，staff／admin 一律只能由 super_admin 建立", "同步修正 update 規則，使用者現在也不能自行把 active 改為 true"],
    removed: [],
    dataStructureImpact: "users/{uid} 新增 realName、nickname、phone、phoneVerified、provider、profileCompleted 欄位；既有 super_admin／staff 帳號文件缺少這些欄位不影響登入，僅在該帳號本身沒有相關資料時顯示為空。",
    firebaseImpact: "Authentication 新增 GoogleAuthProvider／signInWithPopup／signInWithRedirect／getRedirectResult。Firestore users/{uid} 新增上述玩家專用欄位，讀寫路徑未變更。",
    securityRulesImpact: "重大變更：users/{uid} 的 create 規則新增角色限制（見上述修正說明）；update 規則新增 active 不可自行變更。tournaments 與 system/bootstrap 規則本次未變更。",
    permissionImpact: "新增 player 角色的自助註冊流程，但 player 權限範圍本身未擴大：仍然不能修改角色、active、天梯積分、賽事結果、報到狀態、對戰表，或其他玩家資料。",
    testResult: "已通過：新增玩家登入/申請帳號完整情境測試（含 Google 首次登入要求補真實姓名、Google 再次登入不重複建立帳號、Email 申請與登入、忘記密碼、角色永遠只能是 player、玩家無法修改賽事資料、LINE 瀏覽器偵測與警示、登出流程、管理員/工作人員登入完全不受影響），連同其餘既有測試共 30 支全數通過。Firestore Security Rules 本身「未實測」——本環境無法連線真實 Firestore 或執行 Firebase Emulator。",
    knownLimitations: [
      "手機號碼驗證僅預留欄位與資料結構（phoneVerified 恆為 false），本次未啟用 SMS 驗證。",
      "同名玩家的歷史紀錄綁定僅顯示「發現可能相符的歷史紀錄，請由管理員確認綁定」提示，尚未建立管理員端的實際綁定確認介面。",
      "approvalStatus 欄位尚未加入資料結構；玩家申請目前為即時啟用，未強制要求管理員審核（符合本次需求，如未來需要審核機制可再加上此欄位）。",
      "BXH 天梯積分功能尚未建立，玩家中心對應區塊顯示「功能開發中」。",
      "Google 登入的 Authorized domains、Redirect 網域設定需要使用者自行於 Firebase Console 確認，本環境無法檢查。",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。"
    ],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（程式邏輯與情境測試）／未實測（Firestore 實際部署、真實 Google 登入流程、Firebase Console 網域設定）",
    userNextSteps: [
      "於 Firebase Console 確認 Google 登入 Provider 已啟用，且 GitHub Pages 網域已加入 Authorized domains",
      "將更新後的 Security Rules 文字貼到 Firebase Console 並發布",
      "下載本次新版 HTML 並視需要部署至 GitHub Pages",
      "以真實 Google 帳號與 Email 帳號實際測試登入/申請流程，確認 popup／redirect 行為符合預期"
    ]
  },
  {
    version: "v13.2.0",
    updateLevel: "MINOR",
    updateLevelLabel: "功能",
    title: "Firebase 雲端即時賽事核心升級 Phase 1：自動上雲＋固定賽事代碼",
    publicSummary: "建立賽事後會自動連接雲端並產生固定的 6 碼賽事代碼，不需要再手動點擊「啟動雲端」。",
    date: "2026/09/05",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署（Firestore Security Rules 需另外手動於 Firebase Console 發布，本次僅提供規則文字，未實際部署）",
    modifiedAreas: ["賽事建立流程", "雲端同步模組", "雲端狀態列 UI", "Firestore Security Rules"],
    added: [
      "新建賽事（含複製設定／建立空白賽事）自動嘗試建立雲端賽事並產生固定代碼，不需手動按鈕",
      "賽事代碼格式改為固定 6 碼＋「BXH-」前綴（例如 BXH-K7M2XQ），字元排除 O/0/I/1/L",
      "雲端狀態列改為綠／黃／紅／灰四色狀態＋文字說明，未建立代碼前顯示「等待賽事架構中」",
      "「重試連線」取代原本的「建立雲端賽事代碼」按鈕，依情境分別重新連線既有代碼或補建新代碼",
      "Firestore tournaments 文件新增頂層 visibility 欄位（目前固定為 public），供 Security Rules 判斷公開讀取權限"
    ],
    changed: ["賽事代碼從 3 碼改為 6 碼，舊格式代碼不再被接受（?watch= 與輸入代碼加入皆已更新驗證規則）"],
    fixed: [],
    removed: ["手動「建立雲端賽事代碼」按鈕（改為自動流程）"],
    dataStructureImpact: "本機賽事資料新增 cloudCode 使用新格式，欄位名稱未變更，舊資料仍可正常開啟；僅新產生的賽事代碼格式不同，既有已封存賽事的舊代碼不受影響（不會被覆寫）。",
    firebaseImpact: "Firestore tournaments/{code} 文件新增頂層 visibility 欄位；建立/加入/同步流程改為自動觸發，讀寫欄位結構本身未變更。",
    securityRulesImpact: "重大變更：移除 tournaments 集合原本「任何人可讀寫」的規則，改為「公開賽事任何人可讀，任何寫入一律需要登入」。system/bootstrap 與 users/{uid} 規則本次未變更。規則文字已更新於檔案頂端說明區，但需要手動於 Firebase Console 發布才會生效。",
    permissionImpact: "無變更既有角色權限；本次新增的規則收緊只影響「未登入者」的寫入能力（原本可寫，現在不行）。",
    testResult: "已通過：新增 10 項 Phase 1 情境測試（代碼格式驗證、自動建立、冪等性、重新整理後代碼不變、複製賽事產生新代碼、非管理員角色不會觸發建立、4 色狀態列、既有登入流程不受影響），並重新修正 3 支因代碼格式與按鈕異動而過時的既有測試；連同其餘既有測試全數通過。Security Rules 本身「未實測」——本環境無法連線真實 Firestore 或執行 Firebase Emulator，僅完成規則邏輯的人工審查（含修正一處會導致讀取不存在文件時規則拋錯的邏輯錯誤）。",
    knownLimitations: [
      "Security Rules 尚未區分「super_admin / admin / staff / player」的細部寫入權限，目前只做到「必須登入」這一層，更細的角色與指派限制留待 Phase 7。",
      "visibility 欄位目前恆為 public，尚未提供管理員介面可將賽事設為非公開。",
      "Security Rules 文字已提供但尚未實際部署至 Firebase Console，需要使用者手動複製貼上並發布。",
      "V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。"
    ],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（程式邏輯）／未實測（Firestore Security Rules 實際部署效果）",
    userNextSteps: [
      "部署新版 HTML 前，請先於 Firebase Console 確認現有 super_admin 帳號的 users/{uid} 文件 role/active 正確",
      "將更新後的 Security Rules 文字貼到 Firebase Console 並發布",
      "下載本次新版 HTML 並視需要部署至 GitHub Pages",
      "確認 Phase 1 驗收無誤後再告知進入 Phase 2"
    ]
  },
  {
    version: "v13.1.1",
    updateLevel: "PATCH",
    updateLevelLabel: "修正",
    title: "修正已封存賽事未顯示於賽事紀錄",
    publicSummary: "修正一個問題：已完成的賽事在「賽事紀錄」中可能因為篩選條件而不顯示。",
    date: "2026/09/05",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["賽事紀錄（篩選邏輯）", "資料儲存層（saveRecord 失敗回報）", "系統啟動流程（一次性索引修復）"],
    added: [
      "「清除篩選」按鈕，篩選條件有作用時才顯示",
      "區分「目前篩選條件下沒有賽事紀錄」與「尚無賽事紀錄」兩種空清單訊息",
      "系統啟動時自動檢查目前賽事若已標記為完成／封存，卻遺失於賽事紀錄索引中，會自動補回索引（不重建賽事、不影響其他歷史紀錄）"
    ],
    changed: ["賽事紀錄的日期篩選改為：優先使用賽事日期，賽事日期空白時改用完成時間（正規化為 Asia/Taipei 的 YYYY-MM-DD）進行比對，不再只做原始字串比對"],
    fixed: [
      "修正根本原因：已完成賽事若未填寫「活動日期」，只要賽事紀錄頁面套用任何日期篩選（包含當天日期），該筆紀錄就會被錯誤地篩掉，即使資料完整存在",
      "修正 saveRecord() 寫入失敗時被靜默吞掉、卻仍可能顯示「封存成功」的問題；本機寫入失敗時明確顯示「封存失敗：無法建立賽事快照，請確認儲存空間後重試」，並將狀態復原為未封存以便重試"
    ],
    removed: [],
    dataStructureImpact: "無新增或修改任何賽事資料欄位；本次修正的是既有欄位（meta.date／completedAt／archivedAt）的篩選與寫入驗證邏輯，不需要資料遷移。",
    firebaseImpact: "無變更。",
    securityRulesImpact: "無變更。",
    permissionImpact: "無變更。",
    testResult: "已通過（新增 11 項情境測試，直接重現並驗證原始回報的錯誤現象已修正，含本機寫入失敗、離線、重複開啟慶祝畫面、索引自動修復等情境；既有 28 支回歸測試全數通過）。",
    knownLimitations: ["V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。", "已封存賽事紀錄目前僅保存於本機（window.storage），未同步為 Firestore 的獨立歷史集合；跨裝置查看歷史紀錄需仰賴匯出／匯入備份。"],
    dataSource: "本次對話內容 + 目前程式碼 + 直接重現回報的錯誤",
    confidence: "已確認（本次變更，含錯誤重現與修正後驗證）",
    userNextSteps: ["下載本次新版 HTML 並視需要部署至 GitHub Pages", "同步發佈更新後的 CHANGELOG.md", "開啟後檢查先前「已封存但未顯示」的賽事是否已自動出現在賽事紀錄中"]
  },
  {
    version: "v13.1.0",
    updateLevel: "MINOR",
    updateLevelLabel: "功能",
    title: "完成賽事自動封存至賽事紀錄",
    publicSummary: "每場賽事完成並產生最終排名後，系統會自動將賽事儲存到「賽事紀錄」，不需要再手動建立。",
    date: "2026/09/05",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["裁判台（比分確認／簡易判定確認）", "賽事紀錄", "賽事資料儲存層", "Firebase 同步"],
    added: [
      "整場賽事完成並確認冠亞季殿後，自動封存為賽事紀錄（不需手動建立）",
      "自動封存的冪等保護：同一 tournamentId 只會建立一筆正式紀錄，重複開啟慶祝畫面或重新整理頁面都不會產生第二筆",
      "Firebase 離線佇列：雲端寫入失敗時先儲存本機並顯示「已儲存本機，等待雲端同步」，恢復連線後自動補傳並顯示「已同步雲端」",
      "「更正歷史結果」改為僅 super_admin 可用，且需重新輸入密碼驗證身分，並記錄修改前資料、修改者與修改時間"
    ],
    changed: ["賽事紀錄列表排序改依完成時間（completedAt/archivedAt）而非最後更新時間排序"],
    fixed: [],
    removed: [],
    dataStructureImpact: "新增 archivedAt、correctionLog 欄位；舊資料沒有這些欄位時視為未封存／無修改紀錄，可正常開啟，不需要資料遷移。",
    firebaseImpact: "寫入邏輯新增失敗重試佇列，讀寫的欄位與集合結構未變更。",
    securityRulesImpact: "無變更；建議之後將「更正歷史結果」的重新驗證，同步反映在 Firestore Security Rules 對已封存文件的寫入限制上（本次未調整 Rules 本身）。",
    permissionImpact: "「解除封存並編輯」從一般管理員權限收緊為僅 super_admin，並新增重新驗證密碼的步驟；其餘角色權限無變更。",
    testResult: "已通過（新增之自動封存 12 項情境測試、離線佇列 4 項情境測試，以及既有 27 支回歸測試全數通過）。",
    knownLimitations: ["V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。", "賽事紀錄總覽尚未有獨立的「{勝者} 勝」清單元件，目前僅在對戰表卡片與比賽詳情中套用正確格式。"],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（本次變更）",
    userNextSteps: ["下載本次新版 HTML 並視需要部署至 GitHub Pages", "同步發佈更新後的 CHANGELOG.md", "建議檢視並視需要更新 Firestore Security Rules，讓已封存文件的寫入限制與新的權限收緊一致"]
  },
  {
    version: "v13.0.1",
    updateLevel: "PATCH",
    updateLevelLabel: "修正",
    title: "版本更新移至獨立主選單",
    publicSummary: "「版本更新」現在是獨立的主選單頁面，不再放在賽事設定裡，任何身分都能查看目前版本。",
    date: "2026/09/04",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["主選單（新增「版本更新」分頁）", "賽事設定（移除版本資訊區塊）"],
    added: ["獨立的「版本更新」主選單頁面，含版本摘要卡片、系統與部署狀態、最近更新時間軸、CHANGELOG 查看／下載按鈕"],
    changed: ["版本資訊區塊從「賽事設定」移動至新的「版本更新」頁面（移動，非複製，賽事設定內已無版本資訊）"],
    fixed: [],
    removed: [],
    dataStructureImpact: "無新增或修改任何賽事資料欄位，不影響現有 tournaments/{code} 結構，舊資料可正常開啟。",
    firebaseImpact: "無變更。",
    securityRulesImpact: "無變更。",
    permissionImpact: "無變更，僅將既有分級顯示邏輯搬移至新頁面：super_admin/admin 可查看完整技術資訊及下載更新紀錄，staff 可查看版本摘要與公開更新內容，player/guest 只顯示目前版本與公開更新摘要。",
    testResult: "已通過（含新增之版本頁面路由、資料保存不受影響、賽事進度不重設等測試，詳見交付說明）。",
    knownLimitations: ["V1 至 V12 之歷史紀錄因缺乏舊版檔案、對話紀錄或版本資料庫欄位，暫時無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。"],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（本次變更）",
    userNextSteps: ["下載本次新版 HTML 並視需要部署至 GitHub Pages", "同步發佈更新後的 CHANGELOG.md"]
  },
  {
    version: "v13.0.0",
    updateLevel: "BASELINE",
    updateLevelLabel: "版本制度建立（非功能更新）",
    title: "版本管理制度建立",
    publicSummary: "系統開始記錄版本資訊。",
    date: "2026/09/04",
    time: "時間待確認",
    timezone: "Asia/Taipei（UTC+8）",
    environment: "Claude 開發環境",
    deployStatus: "尚未部署",
    modifiedAreas: ["賽事設定（新增版本資訊面板）"],
    added: ["系統內「版本資訊」面板", "APP_VERSION 版本常數", "CHANGELOG.md 版本紀錄檔"],
    changed: [],
    fixed: [],
    removed: [],
    dataStructureImpact: "無新增或修改任何賽事資料欄位，僅新增版本中繼資料常數，不影響現有 tournaments/{code} 結構。",
    firebaseImpact: "無變更。",
    securityRulesImpact: "無變更。",
    permissionImpact: "無變更，版本資訊面板依現有角色（super_admin/admin/staff/player/guest）分級顯示。",
    testResult: "尚未執行自動化測試（本次僅新增文件與唯讀資訊面板，未修改核心賽制、計分、權限或 Firebase 讀寫邏輯）。",
    knownLimitations: ["V1 至 V12 之歷史紀錄因缺乏舊版檔案、對話紀錄或版本資料庫欄位，暫時無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。"],
    dataSource: "本次對話內容 + 目前程式碼",
    confidence: "已確認（本次變更）",
    userNextSteps: ["如需完整歷史，請提供 V1 至 V12 的舊版 HTML 或 ZIP 檔案", "下載本次新版 HTML 並視需要部署至 GitHub Pages", "同步發佈 CHANGELOG.md"]
  }
];
const CHANGELOG_TEXT = "" +
"# BXH ARENA CHANGELOG\n\n" +
"本檔案為 BXH ARENA 的正式版本紀錄，只能追加，不得覆蓋或刪除舊紀錄。最新版本置於最上方。\n\n" +
"## v14.3.32｜玩家房間名單同步修復（2026/10/07）\n\n" +
"- 一般玩家房主可即時收到正備取名單，並可手動重試同步；快速報名名單由伺服器同步並保留報到資料。\n" +
"- 離開房間或切換帳號時停止舊名單讀取，避免舊結果覆蓋目前畫面。\n\n" +
"## v14.3.31｜玩家房間快速報名（2026/10/06）\n\n" +
"- 玩家一般房間可勾選立即開放報名，人數上限留空即不限人數；填寫上限時包含參賽中的房主與現場選手。\n" +
"- 報名時間與備取為進階選填；本人與兒童代報名共用規則，未填取消期限時可於開賽前取消。\n" +
"- 設定等待雲端確認後生效，失敗保留原設定，儲存完成後可再次操作。\n\n" +
"---\n\n" +
"## v13.13.1（Phase 3：賽事詳細頁與管理端報名管理介面，仍未完成，不建議部署）\n\n" +
"- **更新等級**：功能（PATCH，延續 v13.13.0 的 Phase 3 開發）\n" +
"- **日期**：2026/09/07\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署，且明確不建議部署（Rules 從未在真實 Emulator 驗證）\n\n" +
"### 修改位置\n- 賽事詳細頁（新畫面）\n- 管理端報名管理分頁（新分頁）\n- publicTournaments 欄位補齊\n- firestore.rules 欄位白名單\n\n" +
"### 新增內容\n" +
"- renderTournamentDetailScreen()：真正的賽事詳細頁，取代開發中提示\n" +
"- renderAdminRegistrationsTab()：正取/備取/已取消名單、遞補下一位、手動取消\n" +
"- 所有按鈕實際呼叫對應 Transaction 函式\n" +
"- getPublicTournamentFull/getMyRegistrationForTournament/listRegistrationsForAdmin\n\n" +
"### 調整內容\n" +
"- publicTournaments 補上 eventCancelled/cancellationDeadline/eventDescription/registrationNotes 實際寫入\n" +
"- 賽事詳細頁另外檢查備取名額，避免備取有名額時誤判已額滿\n\n" +
"### 修正問題\n" +
"- 修正 loadTournamentDetail() 檢查函式存在性時的筆誤，修正前詳細頁一律顯示網路錯誤\n\n" +
"### 資料結構影響\n- publicTournaments 新增四個先前設計但未寫入的欄位\n\n" +
"### Firebase 影響\n- 新增數個讀取呼叫，皆在既有 Rules 授權範圍內\n\n" +
"### Security Rules 影響\n- publicTournaments 白名單新增 eventDescription/registrationNotes\n\n" +
"### 權限影響\n- 無變更\n\n" +
"### 測試結果\n- 新增 UI 層級 click-through 測試 11 項，實際觸發按鈕點擊驗證 Transaction 被呼叫，連同既有測試共 48 支全數通過\n" +
"- **Firestore Rules 測試依然從未在真實 Emulator 執行過**\n\n" +
"### 已知限制\n" +
"- Rules 與 indexes.json 從未經真實編譯器驗證，是唯一阻擋部署的核心事項\n" +
"- 未分派 staff 進入報名管理分頁會看到錯誤訊息而非分頁被隱藏\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容（含十一輪以上 Phase 3 紀錄）+ 目前程式碼\n\n" +
"### 可信度\n- 已確認（UI click-through 測試）／未確認（Rules 真實編譯執行）\n\n" +
"### 使用者下一步\n- 於有網路環境執行 Emulator 測試\n- 確認未分派 staff 的使用者體驗\n- Emulator 驗證通過後才考慮部署\n\n" +
"---\n\n" +
"## v13.13.0（Phase 3 線上報名：核心整合，尚未完成，不建議部署）\n\n" +
"- **更新等級**：功能（MINOR）\n" +
"- **日期**：2026/09/07\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署，且明確不建議部署（Rules 未經真實 Emulator 驗證；賽事詳細頁與管理端報名管理介面尚未實作）\n\n" +
"### 修改位置\n- registrationFormDraft 草稿架構\n- targetGroup 活動組別\n- Phase 3 報名 Transaction（模組層）\n- 玩家已報名分頁\n- firestore.rules\n\n" +
"### 新增內容\n" +
"- registrationFormDraft：修正報名設定未儲存被覆蓋的 bug\n" +
"- targetGroup（open/children）取代自由輸入 ageLimit\n" +
"- joinTournamentAsPlayer/cancelRegistrationAsPlayer/promoteEarliestWaitlist/staffCancelRegistration 四個核心 Transaction\n" +
"- queryMyRegistrations/getPublicTournamentSummary：已報名分頁改用 collectionGroup 查詢\n" +
"- 統一錯誤分類 REGISTRATION_ERROR_MESSAGES\n" +
"- registrations 子集合完整 Rules（雙向一致性驗證）\n\n" +
"### 調整內容\n" +
"- users/{uid} 自我更新改為明確白名單\n" +
"- publicTournaments 新增 targetGroup/eventCancelled/cancellationDeadline 同步\n\n" +
"### 修正問題\n" +
"- 修正報名設定面板快速按鈕覆蓋未儲存欄位的問題\n" +
"- 修正 users/{uid} 自升權漏洞\n\n" +
"### 移除內容\n- registrationRefs 獨立文件（改用 collectionGroup 查詢）\n\n" +
"### 資料結構影響\n- 新增 registrations 子集合；confirmedCount/waitlistCount 改為真實計數\n\n" +
"### Firebase 影響\n- 報名/取消/遞補為多文件 Transaction，人工計算最壞 access-call 11-14 次，未經真實驗證\n\n" +
"### Security Rules 影響\n- 新增 registrations 完整規則、collectionGroup list 規則、users 自升權修正\n\n" +
"### 權限影響\n- 玩家僅能操作自己的報名；staff 僅能管理被分派/未設限賽事\n\n" +
"### 測試結果\n- 應用層 smoke test 通過，連同既有測試共 47 支全數通過\n" +
"- **Firestore Rules 測試從未在真實 Emulator 執行過**（環境網路被 403 阻擋）\n\n" +
"### 已知限制\n" +
"- **賽事詳細頁尚未實作**，玩家無實際報名入口\n" +
"- **管理端報名管理介面尚未實作**\n" +
"- Rules 語法/access-call 預算未經真實編譯驗證\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容（含十一輪 Phase 3 設計審查）+ 目前程式碼\n\n" +
"### 可信度\n- 已確認（既有功能回歸、新 UI smoke test）／未確認（Rules 真實編譯執行）／明確未完成（詳細頁、管理端介面）\n\n" +
"### 使用者下一步\n- 審核本次 Rules/測試檔是否符合十一輪審查結論\n- 於有網路環境執行 Emulator 測試\n- 決定是否繼續實作詳細頁與管理端介面\n\n" +
"---\n\n" +
"## v13.12.3（修正 publicTournaments visibility 權限不一致）\n\n" +
"- **更新等級**：修正（PATCH，安全性審查）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署（不宣稱 Rules 測試已在真實 Emulator 執行通過）\n\n" +
"### 修改位置\n- firestore.rules（publicTournaments update）\n- firestore.rules.test.js\n\n" +
"### 新增內容\n" +
"- 新增 3 項情境：staff 改 bracketView 成功、staff 改 visibility 失敗、admin 改 visibility 成功\n" +
"- 新增 bootstrap 缺欄位失敗、完整欄位成功測試\n\n" +
"### 調整內容\n" +
"- update 白名單拆分為 admin（含 visibility）與 staff（不含 visibility）兩條\n" +
"- 移除已不用的 canManagePublicMirror helper，改為分支各自明確判斷\n" +
"- 修正 bootstrap 相關測試欄位不完整的問題\n\n" +
"### 修正問題\n" +
"- **確認的權限不一致**：staff 先前可透過 publicTournaments 修改 visibility，與 tournaments/{code} 本身規則不符，已修正僅限 admin 以上\n" +
"- 修正兩項測試因欄位不完整而非測試意圖驗證的原因通過/失敗的問題\n\n" +
"### 資料結構影響\n- 無變更\n\n" +
"### Firebase 影響\n- 無新增讀寫路徑\n\n" +
"### Security Rules 影響\n- update 規則拆分為三個互斥分支\n\n" +
"### 權限影響\n- staff 完全無法修改 publicTournaments.visibility，即使被分派\n\n" +
"### 測試結果\n- 詳見報告五類分開列出的測試結果，**Rules 測試未在真實 Emulator 執行，不宣稱通過**\n\n" +
"### 已知限制\n" +
"- Rules 正確性僅經人工審查與應用層間接驗證\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼 + 使用者對 v13.12.2 的審查意見\n\n" +
"### 可信度\n- 已確認（程式碼審查）／未確認（真實 Emulator 執行結果）\n\n" +
"### 使用者下一步\n- 於有網路環境執行 firestore.rules.test.js 並回報實際輸出\n- 自行決定部署時機\n\n" +
"---\n\n" +
"## v13.12.2（安全性審查修正：publicTournaments 權限分層）\n\n" +
"- **更新等級**：修正（PATCH，安全性審查）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署（使用者要求先審核，本版本不宣稱 Rules 測試已通過）\n\n" +
"### 修改位置\n- firestore.rules（publicTournaments create/update）\n- firestore.rules.test.js\n\n" +
"### 新增內容\n" +
"- tournamentExistsFor/tournamentDataFor/canManagePublicMirror 安全 helper\n" +
"- 新增 8 項 Emulator 測試情境（未分派 staff、staff 建立、被指派 staff、super_admin 清理、admin 不可清理、staff 不可清理、無對應賽事不可建立）\n\n" +
"### 調整內容\n" +
"- create 從 isStaffOrAbove() 收緊為 isAdminOrAbove() + tournamentExistsFor\n" +
"- update 改為兩分支：admin/被指派staff 一般更新、僅 super_admin 可清理舊欄位\n" +
"- 修正既有錯誤測試「玩家自助建立」，補齊完整必要欄位\n\n" +
"### 修正問題\n" +
"- **確認漏洞**：isStaffOrAbove() 讓任何 staff 可建立假賽事或修改未分派賽事，已修正\n" +
"- 清理操作先前僅應用層檢查 super_admin，Rules 本身未限制，已補上\n" +
"- 修正過時的 data 欄位註解為 bracketView\n\n" +
"### 資料結構影響\n- 無變更\n\n" +
"### Firebase 影響\n- staff 更新時新增一次跨文件讀取確認指派\n\n" +
"### Security Rules 影響\n- create/update 大幅收緊，詳見上方\n\n" +
"### 權限影響\n- staff 僅能更新被指派/未設限賽事，不能建立；一般admin不能清理舊欄位\n\n" +
"### 測試結果\n- 詳見報告中五類分開列出的測試結果，**Rules 測試未在真實 Emulator 執行，不宣稱通過**\n\n" +
"### 已知限制\n" +
"- Rules 正確性僅經人工審查與應用層間接驗證\n" +
"- 部署順序的理論分析未經真實環境驗證\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼 + 使用者的安全審查意見\n\n" +
"### 可信度\n- 已確認（程式碼審查）／未確認（真實 Emulator 執行、真實部署行為）\n\n" +
"### 使用者下一步\n- 於有網路環境執行 firestore.rules.test.js\n- 審核部署順序建議\n- 自行決定部署時機\n\n" +
"---\n\n" +
"## v13.12.1（修正模式切換快取 Bug + courtAssignments 安全性 + 診斷與清理一致性）\n\n" +
"- **更新等級**：修正（PATCH）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署（使用者要求先審核，本版本不建議立即部署或清理）\n\n" +
"### 修改位置\n- 模式切換（switch-to-player-mode）\n- 公開鏡像 courtAssignments 欄位\n- firestore.rules.test.js\n\n" +
"### 新增內容\n" +
"- 切換玩家模式時明確重置 publicTournamentsCache/publicTournamentsError\n" +
"- firestore.rules.test.js 新增 assignedStaffUids 拒絕、舊欄位僅能移除不能賦值、讀取不存在代碼乾淨成功等情境\n\n" +
"### 調整內容\n" +
"- courtAssignments 改為白名單只保留 currentMatchId/nextMatchId/status\n" +
"- firestore.rules.test.js 欄位名稱從 data 更新為 bracketView，與現行程式碼一致\n\n" +
"### 修正問題\n" +
"- **根本原因**：publicTournamentsCache 是分頁 session 生命週期變數，模式切換時從未重置，導致同分頁內管理端發布新賽事後切換玩家模式，會繼續顯示舊快取而不重新查詢\n" +
"- courtAssignments 整包複製會外洩 lockedBy（工作人員UID）與 lockedAt，已改為明確白名單\n\n" +
"### 資料結構影響\n- 無變更\n\n" +
"### Firebase 影響\n- 無新增讀寫路徑\n\n" +
"### Security Rules 影響\n- 本次未變更規則邏輯本身，僅更新測試檔內容\n\n" +
"### 權限影響\n- 無變更\n\n" +
"### 測試結果\n- 詳見報告中分開列出的四類測試結果\n\n" +
"### 已知限制\n" +
"- 模式切換修正的是已確認、可重現的機制，無法斷言是使用者原始事故的唯一成因\n" +
"- Rules 無法驗證 bracketView 字串內部結構，此架構限制本版本未改變\n" +
"- firestore.rules.test.js 仍未在真實 Emulator 執行過\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼 + 使用者提出的具體矛盾與質疑\n\n" +
"### 可信度\n- 已確認（可重現的程式邏輯問題）／未確認（是否為原始事故確切成因）\n\n" +
"### 使用者下一步\n- 審核 firestore.rules 與測試檔內容\n- 確認後自行決定是否部署與清理\n- 真實環境測試模式切換後清單是否正確重新整理\n\n" +
"---\n\n" +
"## v13.12.0（修正玩家端看不到已發布賽事 + 公開資料安全漏洞）\n\n" +
"- **更新等級**：修正（MINOR）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 玩家端分類與時間解析\n- 公開賽事查詢錯誤處理\n- publicTournaments 寫入（三處）\n- 既有公開資料清理工具（新建）\n- Firestore Rules\n\n" +
"### 新增內容\n" +
"- 統一報名狀態枚舉 draft/scheduled/open/full/closed/cancelled，含舊值相容轉換\n" +
"- normalizeDateTime()：統一時間解析，支援多種型別，絕不拋錯\n" +
"- getEffectiveRegistrationStatus()：唯一分類函式，依優先順序判定\n" +
"- queryPublicTournaments() 回傳結構化結果，區分查詢失敗與 0 筆\n" +
"- buildPublicMirrorFields()：明確白名單重建公開鏡像\n" +
"- 既有公開資料清理工具（super_admin 限定）\n\n" +
"### 調整內容\n" +
"- 玩家端與管理端報名狀態判定統一使用同一分類函式\n" +
"- publicTournaments 寫入改用 bracketView 白名單，移除 assignedStaffUids\n" +
"- 讀取端相容新舊兩種格式，保證舊賽事不中斷\n\n" +
"### 修正問題\n" +
"- **確認修正**：publicTournaments 先前含完整私人 data 與 assignedStaffUids，已在真實環境證實存在，已修正並提供清理工具\n" +
"- 查詢失敗不再誤判為「沒有賽事」，正確區分權限/索引/網路問題\n\n" +
"### 資料結構影響\n- publicTournaments 新增 bracketView 欄位，舊文件仍相容運作\n\n" +
"### Firebase 影響\n- 查詢條件未變更，新增清理工具的維護性操作\n\n" +
"### Security Rules 影響\n- publicTournaments 白名單移除 data/assignedStaffUids，改為 bracketView\n\n" +
"### 權限影響\n- 清理工具限 super_admin\n\n" +
"### 測試結果\n- 已用真實 BXH-3DX6ZP 資料驗證：直接測試發現現行分類邏輯對此資料本身運作正確\n" +
"- 新增情境測試涵蓋全部 15 項驗收，連同既有測試共 44 支全數通過\n\n" +
"### 已知限制\n" +
"- **誠實揭露**：無法在本環境重現「管理端顯示成功但玩家端讀不到」的確切現象本身，已針對全部四個假設情境全面強化，但無法斷言確切根因，請部署後實際驗證並參考新增的 console 診斷紀錄\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼 + 使用者提供的真實 Firestore 欄位資料\n\n" +
"### 可信度\n- 已確認（安全問題、統一邏輯行為）／未確認且誠實揭露（真實根本原因）\n\n" +
"### 使用者下一步\n- 重新部署 firestore.rules\n- 真實環境驗證 BXH-3DX6ZP 或新建測試賽事\n- 執行公開資料清理工具\n- 若問題仍存在請提供 console 診斷輸出\n\n" +
"---\n\n" +
"## v13.11.0（修正切換賽事/離開賽事無反應問題）\n\n" +
"- **更新等級**：修正（MINOR）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 玩家中心/認證畫面外層\n- 切換賽事流程（新建）\n- 離開賽事流程（重寫）\n- 頂部雲端狀態列\n\n" +
"### 新增內容\n" +
"- previewTournamentByCode()：唯讀驗證，不觸碰目前連線\n" +
"- commitJoinedTournamentData()：共用的正式替換函式\n" +
"- 兩步驟切換視窗（輸入→預覽→確認）\n" +
"- commitLeaveTournament()：只清除本裝置連線狀態\n" +
"- 「尚未選擇賽事」管理員首頁\n" +
"- 離開前檢查同步狀態，提供重試\n\n" +
"### 調整內容\n" +
"- 切換賽事改為預覽後二次確認才真正切換\n" +
"- 離開賽事後導向專屬首頁，不留在原畫面或空白\n" +
"- 輸入相同代碼顯示提示，不清除畫面\n\n" +
"### 修正問題\n" +
"- **根本原因**：玩家中心與認證畫面外層先前只包含 renderModal()，未包含 renderCloudJoinModal()，導致按鈕內部狀態正確更新但畫面完全沒有彈窗——這與兩輪前狀態列消失是同一類問題\n\n" +
"### 資料結構影響\n- 無變更\n\n" +
"### Firebase 影響\n- 無新增讀寫路徑，預覽與確認共用同一次讀取結果\n\n" +
"### 權限影響\n- 無變更，staff 依然受 assignedStaffUids 限制\n\n" +
"### 測試結果\n- 已通過：新增情境測試對應全部 20 項驗收項目，連同既有測試共 42 支全數通過\n" +
"- 除錯過程中誠實記錄：一支診斷測試檔曾忘記停用真實 init()，一度誤判為新競態問題，後確認是測試腳本疏漏\n\n" +
"### 已知限制\n" +
"- 裁判台鎖定釋放僅清除欄位，本應用尚無真正跨裝置鎖定識別機制\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼 + 逐步排除法\n\n" +
"### 可信度\n- 已確認（程式邏輯與情境測試）／未實測（真實瀏覽器與行動裝置）\n\n" +
"### 使用者下一步\n- 下載新版 HTML 實際測試切換與離開流程\n- 多裝置測試同步中離開的阻擋機制\n- 確認無誤後恢復後續 Phase\n\n" +
"---\n\n" +
"## v13.10.0（修正「手動輸入賽事代碼」入口消失問題）\n\n" +
"- **更新等級**：修正（MINOR）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 玩家中心\n- 雲端狀態列\n- 手動輸入代碼視窗\n- 分享連結解析\n- Firestore Security Rules（publicTournaments 讀取）\n\n" +
"### 新增內容\n" +
"- resolveAndJoinTournamentByCode()：分享連結與手動輸入代碼共用的唯一函式\n" +
"- normalizeRoomCodeInput()：統一代碼正規化\n" +
"- joinRoom()/joinRoomPublic() 回傳結構化結果，區分 not-found/private/network\n" +
"- Enter 鍵/手機「前往」送出\n" +
"- 「最近查看」功能（僅 code/name/viewedAt，不建立假資料）\n" +
"- 「複製代碼」按鈕\n" +
"- canJoinCloudRoom() 新增 player 角色\n\n" +
"### 調整內容\n" +
"- 補回玩家中心的雲端狀態列\n" +
"- 網址代碼無效時自動導回並開啟手動輸入視窗，不再卡死\n\n" +
"### 修正問題\n" +
"- **根本原因**：玩家中心先前重建時未攜帶既有的雲端狀態列元件，導致輸入代碼入口消失\n" +
"- 修正 canJoinCloudRoom() 遺漏 player 角色\n" +
"- 修正 publicTournaments 讀取規則缺少 !exists() 安全判斷\n\n" +
"### 資料結構影響\n- 無變更，新增最近查看僅一個本機儲存 key\n\n" +
"### Firebase 影響\n- 無新增讀寫路徑，join 函式回傳格式改變\n\n" +
"### Security Rules 影響\n- publicTournaments 讀取規則新增 !exists() 判斷\n\n" +
"### 權限影響\n- canJoinCloudRoom() 新增 player，權限與遊客相同（唯讀公開資料）\n\n" +
"### 測試結果\n- 已通過：新增 12 項情境測試對應全部驗收項目；同時修正三個使用舊格式的既有測試檔，連同其餘測試共 41 支全數通過\n\n" +
"### 已知限制\n" +
"- 最近查看僅最小可行版本\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（程式邏輯與情境測試）／未實測（真實 Firebase 環境、真實 LINE 瀏覽器）\n\n" +
"### 使用者下一步\n- 重新部署 firestore.rules\n- 實際測試手動輸入與分享連結\n- 確認無誤後恢復後續 Phase\n\n" +
"---\n\n" +
"## v13.9.0（玩家中心「賽事資訊」頁面優化）\n\n" +
"- **更新等級**：功能（MINOR）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 玩家中心（賽事資訊分頁完整重建）\n\n" +
"### 新增內容\n" +
"- categorizePublicTournaments()：依 code 去重、優先順序分類、時間戳排序\n" +
"- 每分類獨立展開/收合，純前端狀態不寫入 Firestore\n" +
"- 篩選區預設收合\n" +
"- renderPreservingScroll()：操作保留捲動位置\n" +
"- 資料有效性檢查：僅顯示已發布、非封存、公開的賽事\n" +
"- 簡化賽事卡片與狀態對應操作按鈕\n\n" +
"### 調整內容\n" +
"- 「找賽事」更名為「賽事資訊」，選單與頁面文字全面同步\n" +
"- 資訊架構調整為進行中→開放報名→即將開放→搜尋篩選\n" +
"- 缺資料顯示「時間待公布」／「地點待公布」，不造成錯誤\n\n" +
"### 資料結構影響\n- 無新增欄位，純計算邏輯\n\n" +
"### Firebase 影響\n- 無新增讀寫路徑\n\n" +
"### 權限影響\n- 無變更，全程唯讀\n\n" +
"### 測試結果\n- 已通過：新增 15 項情境測試對應全部驗收項目，連同既有測試共 40 支全數通過\n\n" +
"### 已知限制\n" +
"- 「非測試資料」透過 publishedAt 間接判斷，無獨立標記欄位\n" +
"- 未新增「線上賽事」獨立標記概念\n" +
"- 賽事詳細頁與報名寫入仍在 Phase 3\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（程式邏輯與情境測試）／未實測（真實 Firebase 資料、真實手機瀏覽器）\n\n" +
"### 使用者下一步\n- 下載新版 HTML 測試\n- 以真實 Firebase 發布測試賽事確認效果\n- 確認無誤後繼續 Phase 3\n\n" +
"---\n\n" +
"## v13.8.0（動態多裁判台系統）\n\n" +
"- **更新等級**：功能（MINOR）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 裁判台（完整重建）\n- 賽事設定（戰鬥台數量變更保護）\n- 多裝置同步\n\n" +
"### 新增內容\n" +
"- state.courtAssignments：依 state.meta.stations 動態建立 court1～courtN，各自獨立狀態\n" +
"- rebuildCourtAssignments()：自動分派演算法\n" +
"- stationExecutionQueue()：每台各自的可執行佇列，天生不會搶場次\n" +
"- skipMatch()：跳過場次回到本台佇列第3順位\n" +
"- checkCanChangeStationCount() / redistributeStationsForCourtCount()：容量變更保護與重新分配\n" +
"- 響應式排版：1台單欄、2台並排、3台以上網格；手機版上下排列＋快速切換\n\n" +
"### 調整內容\n" +
"- 裁判台從單場切換全面改為同時顯示所有戰鬥台\n" +
"- 分派即自動 in_progress，移除手動「設為進行中」\n" +
"- applyRemoteState() 不信任遠端 courtAssignments，改為本地確定性重算\n\n" +
"### 移除內容\n- 上一場/下一場導覽箭頭\n\n" +
"### 資料結構影響\n- 新增 courtAssignments（純計算欄位，不需遷移）\n\n" +
"### Firebase 影響\n- courtAssignments 隨賽事資料同步，接收端確定性重算不依賴傳輸內容\n\n" +
"### 權限影響\n- skip-match 已加入 ADMIN_ONLY_ACTIONS\n\n" +
"### 測試結果\n- 已通過：新增 15+ 項情境測試對應全部驗收項目，連同既有測試共 39 支全數通過\n\n" +
"### 已知限制\n" +
"- 連續多次跳過的邊界情況未大量測試\n" +
"- 真實多裝置同時操作未實測，僅驗證確定性重算設計本身\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（程式邏輯與情境測試）／未實測（真實多裝置、真實響應式顯示）\n\n" +
"### 使用者下一步\n- 下載新版 HTML 實際測試不同台數\n- 確認響應式排版\n- 如有多裝置環境測試同時操作\n\n" +
"---\n\n" +
"## v13.7.4（修正建立雲端賽事代碼失敗）\n\n" +
"- **更新等級**：修正（PATCH）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署（**這次修正的是 Security Rules，必須重新部署到 Firebase Console 才會生效**）\n\n" +
"### 修改位置\n- Firestore Security Rules（publicTournaments）\n\n" +
"### 調整內容\n" +
"- publicTournaments 的 create/update 規則從「檢查對應 tournaments 賽事」改為「直接檢查寫入者是否為在職工作人員以上」，不再跨文件讀取\n\n" +
"### 修正問題\n" +
"- **根本原因**：上一輪安全性審查把 publicTournaments 的寫入權限改成需要讀取平行的 tournaments/{code} 文件，但 createRoom() 是先寫 tournaments、再另外寫 publicTournaments，兩次獨立、非交易的寫入。第二次寫入的規則卻要求讀取第一次寫入的文件，這種跨文件相依性不保證絕對可靠，導致 createRoom() 拋出例外、顯示「雲端連線失敗，暫時使用本機模式」——這是上一輪修正引入的問題\n" +
"- 修正後不再需要跨文件讀取，安全性未降低（真正的權限把關仍在 tournaments/{code} 本身的規則）\n\n" +
"### 資料結構影響\n- 無變更\n\n" +
"### Firebase 影響\n- 無新增讀寫路徑，純規則邏輯修正\n\n" +
"### 權限影響\n- 無變更\n\n" +
"### 測試結果\n- HTML 應用層級 38 支測試維持通過（本次未變更任何 JS 邏輯）\n" +
"- **未實測**：規則修正後在真實 Firebase 環境的實際效果\n\n" +
"### 已知限制\n" +
"- registrations/participants 子集合仍用相同模式，但目前無程式碼寫入，暫不修正，Phase 3 需一併檢視\n" +
"- 本次修正必須重新部署 Rules 才會生效，單獨更新 HTML 不會解決問題\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼 + 對 createRoom() 實際寫入順序與規則的逐行比對\n\n" +
"### 可信度\n- 已確認（程式碼與規則邏輯比對）／未實測（真實 Firebase 環境效果）\n\n" +
"### 使用者下一步\n- 將更新後的 firestore.rules 重新貼到 Firebase Console 並發布\n- 重新測試管理員登入後雲端狀態是否顯示已同步\n- 確認無誤後恢復後續 Phase 開發\n\n" +
"---\n\n" +
"## v13.7.3（登入初始化競態二次修正）\n\n" +
"- **更新等級**：修正（PATCH）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 登入狀態處理流程\n- 管理員登入\n- 玩家登入\n\n" +
"### 新增內容\n" +
"- processAuthStateChange 抽成具名函式並用完整 try/catch/finally 包住\n" +
"- getCurrentUser()：直接讀取 Firebase 目前登入狀態，不透過事件\n" +
"- 逾時後的手動復原機制：先確認登入是否其實已成功，成功則手動完成後續流程\n" +
"- 隨時可見的「取消並重試」按鈕，不需等待任何計時器\n" +
"- loginAttemptGeneration 世代計數器，避免舊請求結果覆蓋新嘗試\n\n" +
"### 修正問題\n" +
"- **根本原因（追加發現）**：onAuthStateChanged 監聽器完全沒有最外層 try/catch，getUserProfile() 若拋出例外會直接中斷、永遠不清除 verifying 狀態；且先前修正完全依賴 setTimeout，無法排除特定行動裝置環境下計時器不可靠的可能性\n" +
"- 修正取消按鈕先前只在 authVerifying 為真時顯示，遺漏了 signIn() 呼叫本身尚未完成的更早期階段\n\n" +
"### 資料結構影響\n- 無變更\n\n" +
"### Firebase 影響\n- 無新增讀寫路徑\n\n" +
"### 權限影響\n- 無變更\n\n" +
"### 測試結果\n- 已通過：新增情境測試模擬兩種先前未覆蓋的失敗模式，連同既有測試共 38 支全數通過\n" +
"- **未實測**：真實 LINE iOS 內建瀏覽器裝置\n\n" +
"### 已知限制\n" +
"- 本環境仍無法使用真實裝置測試，這次改為多層互不依賴的保障策略\n" +
"- 若問題依然存在，需要裝置端可觀察的除錯資訊才能進一步鎖定\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（程式邏輯與模擬測試）／未實測（真實裝置）\n\n" +
"### 使用者下一步\n- 下載本次新版 HTML\n- 實際以 iPhone LINE 瀏覽器測試\n- 若問題仍存在請提供裝置端 console 訊息或截圖\n\n" +
"---\n\n" +
"## v13.7.2（修正手機端 LINE 內建瀏覽器登入初始化競態）\n\n" +
"- **更新等級**：修正（PATCH）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- Firebase 初始化（setPersistence）\n- 管理員登入\n- 玩家登入\n- 登入狀態處理流程\n\n" +
"### 新增內容\n" +
"- withTimeout()／withLoginTimeout()：通用逾時輔助函式\n" +
"- startVerifyingTimeout()／clearVerifyingTimeout()：涵蓋整個驗證階段的 10 秒硬性上限\n" +
"- 登入逾時/失敗時的明確重試提示\n\n" +
"### 調整內容\n- setPersistence 新增 4 秒逾時保護，逾時或失敗時退回 session persistence\n\n" +
"### 修正問題\n" +
"- **根本原因**：`setPersistence(browserLocalPersistence)` 完全沒有逾時保護，LINE iOS 內建瀏覽器首次載入時 IndexedDB 可能永久懸置（不成功也不失敗），try/catch 無法捕捉這種情況，導致整個初始化流程卡死。重新整理「有效」只是因為 WebView 狀態剛好穩定下來，不是競態被修正\n" +
"- 同步修正 onAuthStateChanged 內部 getUserProfile() 若掛住，同樣缺乏逾時保護的問題\n\n" +
"### 移除內容\n- 無\n\n" +
"### 資料結構影響\n- 無變更\n\n" +
"### Firebase 影響\n- 無新增讀寫路徑，純初始化時序修正\n\n" +
"### 權限影響\n- 無變更\n\n" +
"### 測試結果\n- 已通過：新增情境測試直接模擬兩個真實掛住點並驗證逾時後正確恢復，連同既有測試共 37 支全數通過\n" +
"- **未實測**：真實 LINE iOS 內建瀏覽器裝置\n\n" +
"### 已知限制\n" +
"- 本環境無法使用真實 LINE iOS 瀏覽器測試，修正基於已知 WKWebView IndexedDB 行為模式分析\n" +
"- 逾時時間為合理預設值，可能需依實際網路環境調整\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼 + 對已知 WKWebView 行為模式的分析\n\n" +
"### 可信度\n- 已確認（程式邏輯與模擬測試）／未實測（真實裝置）\n\n" +
"### 使用者下一步\n- 下載本次新版 HTML\n- 實際以 iPhone LINE 瀏覽器測試\n- 確認無誤後恢復後續 Phase 開發\n\n" +
"---\n\n" +
"## v13.7.1（Security Rules 二次安全審查修正）\n\n" +
"- **更新等級**：安全性改善（PATCH）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- Firestore Security Rules\n\n" +
"## 安全性改善\n" +
"- publicPlayers/{uid}：write 拆分為獨立 create／update／delete，修正首次建立文件的問題\n" +
"- publicTournaments/{code} 讀取權限從 isSignedIn() 改為 isStaffOrAbove()\n" +
"- publicTournaments create/update 新增欄位白名單與型別驗證\n" +
"- tournaments update：staff 不得修改 assignedStaffUids／visibility／createdBy\n" +
"- users create：玩家自助建立與工作人員建立分別建立精確白名單與安全值檢查\n\n" +
"### 修正問題\n" +
"- 修正 publicPlayers 首次建立可能失敗的問題\n" +
"- 修正任何登入玩家可讀取非公開賽事鏡像資料的問題\n" +
"- 修正已被指派 staff 可自行竄改 assignedStaffUids 解除限制的問題\n" +
"- 修正玩家自助建立帳號時可夾帶 permissions/ladderPoints/ranking/approvalStatus 等欄位的問題\n\n" +
"### 資料結構影響\n- 無變更，純 Security Rules 修正\n\n" +
"### Firebase 影響\n- 無新增讀寫路徑\n\n" +
"### 權限影響\n- 無變更既有角色權限範圍，落實既定權限矩陣\n\n" +
"### 測試結果\n- HTML 應用層級 36 支測試維持通過（本次未變更任何 JS 邏輯）\n" +
"- firestore.rules.test.js 已擴充 12 項新情境，涵蓋本次全部 8 個問題點\n" +
"- **未實測**：Rules 測試檔從未在真實 Firebase Emulator 執行過\n\n" +
"### 已知限制\n" +
"- data 欄位是字串化 JSON，Rules 無法檢查字串內部欄位，屬 Firestore Rules 語言限制\n" +
"- 尚無「已報名玩家可讀私人賽事」的例外設計（Phase 3 尚未實作正式報名）\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼 + 逐條核對回報的安全性問題\n\n" +
"### 可信度\n- 已確認（規則邏輯人工審查＋逐一比對 HTML 實際欄位）／未實測（真實 Firebase 環境）\n\n" +
"### 使用者下一步\n- 在有網路環境執行 firestore.rules.test.js 確認通過\n- 將 firestore.rules 貼到 Firebase Console 並發布\n- 確認無誤後恢復後續 Phase 開發\n\n" +
"---\n\n" +
"## v13.7.0（帳號與身分模式重新設計：一個帳號，多種可使用模式）\n\n" +
"- **更新等級**：功能（MINOR）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 登入狀態處理流程\n- 管理員登入\n- 玩家登入\n- 帳號選單／玩家中心\n- Firestore Security Rules\n\n" +
"## 系統升級\n" +
"- activeMode 前端介面狀態（與 role 完全分離），透過既有儲存抽象持久化\n" +
"- pendingLoginIntent：記錄登入入口，讓唯一的 onAuthStateChanged 據此判斷模式\n" +
"- roleAllowsMode()：集中判斷角色可用模式\n" +
"- 「切換至玩家模式」／「切換至管理模式」按鈕，純前端切換，不重新輸入密碼、不建立帳號、不改角色\n" +
"- completeExistingAccountPlayerProfile()：既有帳號補齊玩家欄位，使用 updateDoc、同一 uid、不呼叫建立帳號函式\n" +
"- ensurePublicPlayerDoc()：檢查後才建立，只寫入安全欄位\n\n" +
"## BUG修復\n" +
"- 修正 super_admin/admin/staff 帳號因 Email 唯一而完全無法使用玩家模式的問題\n\n" +
"### 調整內容\n" +
"- onAuthStateChanged 先判斷登入意圖與角色是否允許該模式，不允許時直接拒絕，不會先顯示成功再發現沒權限\n" +
"- users/{uid} 自行更新白名單新增 realName（僅限原本是空值時可設定）\n\n" +
"### 修正問題\n- 見上方 BUG修復\n\n" +
"### 移除內容\n- 無\n\n" +
"### 資料結構影響\n- 無新增集合；users/{uid} 可能新增 realName/nickname/phone（既有工作人員帳號首次進入玩家模式時補上）\n\n" +
"### Firebase 影響\n- 無新增讀寫路徑；改用 updateDoc 避免覆蓋既有欄位\n\n" +
"### Security Rules 影響\n- users/{uid} 自行更新白名單新增 realName（附帶僅限原本為空值的條件）\n\n" +
"### 權限影響\n- 無變更既有角色權限；activeMode 純前端狀態，從未用於安全性判斷\n\n" +
"### 測試結果\n- 已通過：涵蓋全部 14 項要求情境，連同既有測試共 36 支全數通過\n" +
"- **未實測**：Firestore Security Rules 實際部署效果、真實瀏覽器重新整理行為\n\n" +
"### 已知限制\n" +
"- 重新整理頁面的驗證僅止於程式邏輯層級\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（應用邏輯與情境測試）／未實測（Rules 部署效果、真實重新整理）\n\n" +
"### 使用者下一步\n- 將更新後的 Security Rules 貼到 Firebase Console 並發布\n- 實際測試登入與模式切換\n- 確認無誤後繼續後續 Phase\n\n" +
"---\n\n" +
"## v13.6.0（玩家中心與線上報名系統 Phase 2：玩家中心真實介面）\n\n" +
"- **更新等級**：功能（MINOR）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 玩家中心（完整重建為五分頁介面）\n- 雲端同步模組（新增 queryPublicTournaments）\n- Firebase 即時更新（修正捲動位置）\n\n" +
"## 系統升級\n" +
"- 玩家中心五分頁：首頁／找賽事／已報名／戰績／會員資料，手機固定底部選單，桌面上方選單\n" +
"- 首頁：BXH黑金玩家身份卡＋即將上場與近期賽事摘要\n" +
"- 找賽事：真實 Firebase 查詢，區分進行中/即將開放/開放報名，支援篩選\n" +
"- 已報名：完整介面與誠實空狀態\n" +
"- 戰績：我的參賽紀錄／歷史名次／勝敗紀錄／天梯摘要，誠實空狀態文字\n" +
"- 會員資料：頭像、姓名、玩家編號、Email、手機、登入方式、編輯/改密碼/登出\n\n" +
"## 行動版優化\n" +
"- 手機版固定底部五分頁選單，桌面版自動切換為上方選單\n" +
"- Firebase 即時更新現在會保存並還原捲動位置，不再跳回頁面頂端\n\n" +
"### 調整內容\n- Email 與登入方式從舊版玩家首頁移至「會員資料」分頁\n\n" +
"### 修正問題\n- 無\n\n" +
"### 移除內容\n- 無\n\n" +
"### 資料結構影響\n- publicTournaments/tournaments 新增 tournamentPhase、location、formatType、name 頂層欄位，不影響既有資料\n\n" +
"### Firebase 影響\n- 新增 queryPublicTournaments() 對 publicTournaments 的讀取查詢（單一 where 子句）\n\n" +
"### 權限影響\n- 無變更，找賽事查詢與顯示皆為唯讀\n\n" +
"### 測試結果\n- 已通過：新增 11 項情境測試，連同既有測試共 35 支全數通過\n" +
"- **未實測**：對真實 Firestore 的查詢行為\n\n" +
"### 已知限制\n" +
"- 編輯資料/修改密碼按鈕僅顯示提示，尚未實作真正寫入\n" +
"- 已報名/戰績的實際資料串接留待 Phase 3、5\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（應用邏輯與畫面渲染）／未實測（真實 Firestore 查詢）\n\n" +
"### 使用者下一步\n- 實際以手機與桌面測試排版\n- 以真實 Firebase 專案測試找賽事查詢\n- 驗收無誤後告知是否繼續 Phase 3\n\n" +
"---\n\n" +
"## v13.5.0（Security Rules 重大安全性修正）\n\n" +
"- **更新等級**：安全性改善（MINOR）\n" +
"- **日期**：2026/09/06\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署（請務必先完整驗證後再部署到正式環境）\n\n" +
"### 修改位置\n- Firestore Security Rules\n- 雲端同步模組\n- 帳號管理\n- 賽事設定（新增工作人員指派面板）\n\n" +
"## BUG修復\n" +
"- 修正 users/{uid} 自行更新僅保護 role/active 兩欄位，其餘欄位皆可被自行竄改的漏洞\n" +
"- 修正 system/bootstrap 首次建立時可能因 resource.data 為 null 導致規則評估拋錯的問題\n" +
"- 修正管理員建立工作人員帳號時，Firebase Auth 客戶端 SDK 自動切換登入身分導致寫入被拒絕的問題\n\n" +
"## 安全性改善\n" +
"- **重大**：修正任何登入玩家皆可讀取所有使用者完整資料（含 Email、電話）的漏洞\n" +
"- **重大**：修正任何登入玩家皆可建立、修改、刪除任意賽事的漏洞\n" +
"- **重大**：修正遊客/未登入者可讀取整份賽事內部資料（含選手電話末三碼）的漏洞\n" +
"- 三層工作人員角色 super_admin ＞ admin ＞ staff，皆要求 active === true\n" +
"- 新增 publicPlayers、publicTournaments 兩個安全公開集合，取代直接公開完整私人文件\n" +
"- 新增 assignedStaffUids 賽事指派機制（含最簡易的管理介面）\n\n" +
"## 系統升級\n" +
"- firestore.rules.test.js：完整的 @firebase/rules-unit-testing 規則測試檔（本環境未實測，已明確標示）\n\n" +
"### 資料結構影響\n- 新增 publicPlayers、publicTournaments 集合；tournaments 新增 assignedStaffUids 欄位。不刪除/搬移任何既有文件，不需要資料遷移。\n\n" +
"### Firebase 影響\n" +
"- Authentication：建立工作人員帳號改用暫時的次要 App 實例\n" +
"- Firestore：新增兩個集合，寫入邏輯同步寫入公開鏡像\n" +
"- Security Rules：全面重寫，詳見 firestore.rules\n" +
"- Indexes：無新增\n\n" +
"### 權限影響\n- app 層級既有權限判斷未變更；本次是讓 Rules 的實際強制力對齊既有設計\n\n" +
"### 測試結果\n" +
"- 已通過：新增 9 項應用層級情境測試，連同既有測試共 32 支全數通過\n" +
"- **未實測**：firestore.rules.test.js 從未在真實 Firebase Emulator 執行過，本環境無網路存取，需自行於有網路環境執行後確認\n\n" +
"### 已知限制\n" +
"- assignedStaffUids 未設定時預設開放給所有在職 staff（過渡期安全預設）\n" +
"- Rules 測試檔未實際執行過\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼 + 逐條核對回報的安全性問題\n\n" +
"### 可信度\n- 已確認（應用層級邏輯）／未實測（Firestore Rules 實際強制效果）\n\n" +
"### 使用者下一步\n" +
"- 在有網路環境執行 firestore.rules.test.js 確認通過\n" +
"- 部署前確認現有 super_admin/staff 帳號資料正確\n" +
"- 將 firestore.rules 貼到 Firebase Console 並發布\n" +
"- 視需要為既有賽事設定 assignedStaffUids\n" +
"- 驗收無誤後恢復 Phase 2 開發\n\n" +
"---\n\n" +
"## v13.4.0（玩家中心與線上報名系統 Phase 1：報名設定與資料地基）\n\n" +
"- **更新等級**：功能（MINOR）\n" +
"- **日期**：2026/09/05\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署（Security Rules 需另外於 Firebase Console 發布）\n\n" +
"### 修改位置\n- 賽事設定（新增線上報名設定面板）\n- 雲端同步模組（createRoom／pushUpdate）\n- Firestore Security Rules\n\n" +
"### 新增內容\n" +
"- 賽事設定新增「線上報名設定」面板：啟用切換、開放/截止時間、正取/備取人數上限、報名費、年齡限制、取消期限、活動說明、注意事項、公開顯示切換\n" +
"- 「將賽事標記為取消」切換\n" +
"- 「完成架構並發布」流程：驗證必填資料、發布前預覽、確認後才發布\n" +
"- computeRegistrationStatus()：cancelled > started > closed > full > scheduled > open 優先順序\n" +
"- Firestore tournaments 文件新增頂層報名相關欄位，供未來跨賽事查詢\n" +
"- 新增 registrations／participants／registrationRefs 三個子集合的 Security Rules（本階段僅建立地基）\n\n" +
"### 調整內容\n- 無\n\n" +
"### 修正問題\n- 無\n\n" +
"### 移除內容\n- 無\n\n" +
"### 資料結構影響\n- state.meta 新增 12 個報名相關欄位，皆有安全預設值，舊賽事資料不受影響\n\n" +
"### Firebase 影響\n" +
"- Authentication：無變更\n" +
"- Firestore：tournaments 文件新增多個頂層欄位；新增三個子集合但本階段無任何寫入操作；confirmedCount/waitlistCount 恆為 0，不虛構數字\n" +
"- Security Rules：新增 isStaffOrAbove()；新增三個子集合規則，寫入暫限 super_admin/staff\n" +
"- Indexes：本階段不需要，Phase 2 起才會用到（已於檔案頂端列出建議索引）\n\n" +
"### 權限影響\n- 所有報名設定操作皆加入 ADMIN_ONLY_ACTIONS 白名單，玩家與遊客完全無法觸發\n\n" +
"### 測試結果\n- 已通過：新增 13 項情境測試，連同其餘既有測試共 32 支全數通過。Security Rules 本身「未實測」\n\n" +
"### 已知限制\n" +
"- 本階段僅涵蓋管理員端設定，玩家尚無法查詢或報名任何賽事\n" +
"- confirmedCount／waitlistCount 目前恆為 0\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（程式邏輯與情境測試）／未實測（Firestore Security Rules 實際部署效果）\n\n" +
"### 使用者下一步\n- 將更新後的 Security Rules 貼到 Firebase Console 並發布\n- 下載本次新版 HTML\n- 驗收無誤後告知是否繼續 Phase 2\n\n" +
"---\n\n" +
"## v13.3.1（修正玩家登入後需按F5才能進入玩家中心）\n\n" +
"- **更新等級**：修正（PATCH）\n" +
"- **日期**：2026/09/05\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 管理員登入\n- 玩家登入（Google／Email）\n- 登入狀態處理流程\n\n" +
"### 新增內容\n- 登入驗證期間顯示「正在驗證帳號權限……」，輸入框與按鈕同步停用\n\n" +
"### 調整內容\n" +
"- onAuthStateChanged 現在是登入狀態與頁面導向的唯一權威來源，登入按鈕只負責執行 Authentication\n" +
"- 「記住電子郵件」的寫入時機移到 onAuthStateChanged 完成驗證之後\n\n" +
"### 修正問題\n" +
"- **根本原因**：管理員登入按鈕原本自己讀取 users/{uid} 並直接設定角色與畫面，這與另一個獨立運作的 onAuthStateChanged 監聽器形成兩條互相競爭的路徑，最終畫面停在哪裡取決於 Firebase 內部非同步時序——這正是「有時候卡住、需要 F5」的原因，重新整理「有效」是因為之後只會乾淨執行 onAuthStateChanged 這一條路徑，不會競爭\n" +
"- 修正玩家帳號透過管理員登入表單完成驗證時，會被誤導向管理員畫面及賽事管理系統的問題\n\n" +
"### 移除內容\n- 無\n\n" +
"### 資料結構影響\n- 無新增或修改任何資料欄位\n\n" +
"### Firebase 影響\n- 無新增或修改任何 Firestore 讀寫路徑，純屬前端登入狀態處理流程重構\n\n" +
"### 權限影響\n- 無變更\n\n" +
"### 測試結果\n- 已通過：新增情境測試以模擬真實 Firebase 非同步時序重現原始 bug，驗證修正後玩家與管理員登入皆能不重新整理正確進入對應畫面；連同其餘既有測試共 31 支全數通過\n\n" +
"### 已知限制\n" +
"- 本次範圍僅涵蓋登入流程本身；玩家中心全面改版、線上報名、正備取管理、名單同步等大型功能尚未實作\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼 + 直接重現回報的錯誤\n\n" +
"### 可信度\n- 已確認（本次變更，含錯誤重現與修正後驗證）\n\n" +
"### 使用者下一步\n- 下載本次新版 HTML 並視需要部署至 GitHub Pages\n- 同步發佈更新後的 CHANGELOG.md\n- 確認是否要繼續進行線上報名系統的後續開發\n\n" +
"---\n\n" +
"## v13.3.0（新增玩家登入、Google登入及玩家帳號申請）\n\n" +
"- **更新等級**：功能（MINOR）\n" +
"- **日期**：2026/09/05\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署（Security Rules 需另外於 Firebase Console 發布；Google 登入需另外確認 Authorized domains）\n\n" +
"### 修改位置\n- 玩家入口\n- 雲端同步模組（Authentication）\n- Firestore Security Rules\n\n" +
"### 新增內容\n" +
"- 玩家中心：玩家登入／申請帳號／查詢賽事紀錄三選項\n" +
"- 玩家登入頁：Google 登入（popup 優先，失敗自動改用 redirect）＋ Email／密碼登入＋忘記密碼\n" +
"- 玩家申請帳號頁：真實姓名／Email／密碼／暱稱（選填）／手機（選填）／同意資料使用說明\n" +
"- Google 首次登入自動導向「完成玩家資料」，要求手動確認真實姓名，不直接套用 Google 顯示名稱\n" +
"- 登入後的玩家中心：帳號資訊、可能相符的歷史紀錄提示（不自動合併同名玩家）、BXH 天梯積分（標示功能開發中）\n" +
"- LINE 內建瀏覽器偵測，Google 登入按鈕停用並提示改用 Safari／Chrome 開啟\n\n" +
"### 調整內容\n- 原本的「玩家查詢」畫面保留全部功能，改名為「查詢賽事紀錄」，移至玩家中心底下\n\n" +
"### 修正問題\n" +
"- **安全性修正**：Firestore users/{uid} 的 create 規則原本完全未檢查 role 欄位，任何剛登入的使用者理論上都能自行建立 role 為 super_admin／staff 的文件；修正後自行建立的文件只能是 role=='player'，或系統尚未有任何 super_admin 時的一次性 bootstrap\n" +
"- 同步修正 update 規則，使用者不能自行把 active 改為 true\n\n" +
"### 移除內容\n- 無\n\n" +
"### 資料結構影響\n- users/{uid} 新增 realName、nickname、phone、phoneVerified、provider、profileCompleted 欄位；既有帳號不受影響。\n\n" +
"### Firebase 影響\n" +
"- Authentication：新增 GoogleAuthProvider／signInWithPopup／signInWithRedirect／getRedirectResult\n" +
"- Firestore：users/{uid} 新增上述玩家專用欄位，讀寫路徑未變更\n" +
"- Security Rules：**重大變更** — users/{uid} create 規則新增角色限制，update 規則新增 active 不可自行變更\n" +
"- Indexes：無變更\n\n" +
"### 權限影響\n- 新增 player 自助註冊流程，但 player 權限範圍未擴大：仍不能修改角色、active、天梯積分、賽事結果、報到狀態、對戰表或其他玩家資料\n\n" +
"### 測試結果\n" +
"- 已通過：新增玩家登入/申請帳號完整情境測試，連同其餘既有測試共 30 支全數通過\n" +
"- **未實測**：Firestore Security Rules 實際部署效果、真實 Google 登入流程、Firebase Console 網域設定，本環境無法連線真實 Firestore 或執行 Firebase Emulator\n\n" +
"### 已知限制\n" +
"- 手機號碼驗證僅預留欄位，本次未啟用 SMS 驗證\n" +
"- 同名玩家歷史紀錄綁定僅顯示提示文字，尚未建立管理員端實際綁定介面\n" +
"- approvalStatus 欄位尚未加入，玩家申請為即時啟用\n" +
"- BXH 天梯積分功能尚未建立\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（程式邏輯與情境測試）／未實測（Firestore 實際部署、真實 Google 登入流程）\n\n" +
"### 使用者下一步\n" +
"- 於 Firebase Console 確認 Google 登入 Provider 已啟用，且 GitHub Pages 網域已加入 Authorized domains\n" +
"- 將更新後的 Security Rules 文字貼到 Firebase Console 並發布\n" +
"- 下載本次新版 HTML 並視需要部署至 GitHub Pages\n" +
"- 以真實帳號實際測試登入/申請流程\n\n" +
"---\n\n" +
"## v13.2.0（Firebase 雲端即時賽事核心升級 Phase 1：自動上雲＋固定賽事代碼）\n\n" +
"- **更新等級**：功能（MINOR）\n" +
"- **日期**：2026/09/05\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署（Firestore Security Rules 需另外手動於 Firebase Console 發布）\n\n" +
"### 修改位置\n- 賽事建立流程\n- 雲端同步模組\n- 雲端狀態列 UI\n- Firestore Security Rules\n\n" +
"### 新增內容\n" +
"- 新建賽事（含複製設定／建立空白賽事）自動嘗試建立雲端賽事並產生固定代碼，不需手動按鈕\n" +
"- 賽事代碼格式改為固定 6 碼＋「BXH-」前綴（例如 BXH-K7M2XQ），字元排除 O/0/I/1/L\n" +
"- 雲端狀態列改為綠／黃／紅／灰四色狀態＋文字說明，未建立代碼前顯示「等待賽事架構中」\n" +
"- 「重試連線」取代原本的「建立雲端賽事代碼」按鈕\n" +
"- Firestore tournaments 文件新增頂層 visibility 欄位（目前固定為 public）\n\n" +
"### 調整內容\n- 賽事代碼從 3 碼改為 6 碼，舊格式代碼不再被接受\n\n" +
"### 修正問題\n- 無\n\n" +
"### 移除內容\n- 手動「建立雲端賽事代碼」按鈕（改為自動流程）\n\n" +
"### 資料結構影響\n- 本機賽事資料 cloudCode 改用新格式，欄位名稱未變更，舊資料仍可正常開啟；既有已封存賽事的舊代碼不受影響。\n\n" +
"### Firebase 影響\n" +
"- Authentication：無變更\n" +
"- Firestore：tournaments/{code} 新增頂層 visibility 欄位；建立/加入/同步流程改為自動觸發\n" +
"- Security Rules：**重大變更** — 移除 tournaments 集合原本「任何人可讀寫」的規則，改為「公開賽事任何人可讀，任何寫入一律需要登入」。system/bootstrap 與 users/{uid} 規則本次未變更\n" +
"- Indexes：無變更\n\n" +
"### 權限影響\n- 無變更既有角色權限；本次規則收緊只影響「未登入者」的寫入能力\n\n" +
"### 測試結果\n" +
"- 已通過：新增 10 項 Phase 1 情境測試，並修正 3 支因代碼格式與按鈕異動而過時的既有測試，連同其餘既有測試全數通過\n" +
"- **未實測**：Firestore Security Rules 本身無法在本環境連線真實 Firestore 或執行 Firebase Emulator 驗證，僅完成規則邏輯人工審查（含修正一處讀取不存在文件會拋錯的邏輯錯誤）\n\n" +
"### 已知限制\n" +
"- Security Rules 尚未區分 super_admin/admin/staff/player 的細部寫入權限，目前只做到「必須登入」，更細緻的角色與指派限制留待 Phase 7\n" +
"- visibility 欄位目前恆為 public，尚未提供管理員介面可將賽事設為非公開\n" +
"- Security Rules 文字已提供但尚未實際部署至 Firebase Console\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（程式邏輯）／未實測（Firestore Security Rules 實際部署效果）\n\n" +
"### 使用者下一步\n" +
"- 部署前請先於 Firebase Console 確認現有 super_admin 帳號的 users/{uid} 文件 role/active 正確\n" +
"- 將更新後的 Security Rules 文字貼到 Firebase Console 並發布\n" +
"- 下載本次新版 HTML 並視需要部署至 GitHub Pages\n" +
"- 確認 Phase 1 驗收無誤後再告知進入 Phase 2\n\n" +
"---\n\n" +
"## v13.1.1（修正已封存賽事未顯示於賽事紀錄）\n\n" +
"- **更新等級**：修正（PATCH）\n" +
"- **日期**：2026/09/05\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 賽事紀錄（篩選邏輯）\n- 資料儲存層（saveRecord 失敗回報）\n- 系統啟動流程（一次性索引修復）\n\n" +
"### 新增內容\n" +
"- 「清除篩選」按鈕，僅在篩選條件有作用時顯示\n" +
"- 區分「目前篩選條件下沒有賽事紀錄」與「尚無賽事紀錄」兩種空清單訊息\n" +
"- 系統啟動時自動檢查目前賽事若已標記完成／封存卻遺失於索引中，自動補回索引（不重建賽事、不影響其他歷史紀錄）\n\n" +
"### 調整內容\n- 賽事紀錄日期篩選改為：優先使用賽事日期，賽事日期空白時改用完成時間（正規化為 Asia/Taipei 的 YYYY-MM-DD）比對，不再只做原始字串比對\n\n" +
"### 修正問題\n" +
"- **根本原因**：已完成賽事若未填寫「活動日期」，賽事紀錄頁只要套用任何日期篩選（包含當天日期），該筆紀錄就會被錯誤篩掉，即使資料完整存在\n" +
"- 修正 saveRecord() 寫入失敗被靜默吞掉、卻仍可能顯示「封存成功」的問題；本機寫入失敗時明確顯示「封存失敗：無法建立賽事快照，請確認儲存空間後重試」，並將狀態復原為未封存以便重試\n\n" +
"### 移除內容\n- 無\n\n" +
"### 資料結構影響\n- 無新增或修改任何賽事資料欄位；修正的是既有欄位（meta.date／completedAt／archivedAt）的篩選與寫入驗證邏輯，不需要資料遷移。\n\n" +
"### Firebase 影響\n- Authentication：無變更\n- Firestore：無變更\n- Security Rules：無變更\n- Indexes：無變更\n\n" +
"### 權限影響\n- 無變更\n\n" +
"### 測試結果\n- 已通過（新增 11 項情境測試，直接重現並驗證原始回報錯誤已修正；既有 28 支回歸測試全數通過）\n\n" +
"### 已知限制\n" +
"- V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。\n" +
"- 已封存賽事紀錄目前僅保存於本機（window.storage），未同步為 Firestore 的獨立歷史集合；跨裝置查看歷史紀錄需仰賴匯出／匯入備份。\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼 + 直接重現回報的錯誤\n\n" +
"### 可信度\n- 已確認（本次變更，含錯誤重現與修正後驗證）\n\n" +
"### 使用者下一步\n- 下載本次新版 HTML 並視需要部署至 GitHub Pages\n- 同步發佈更新後的 CHANGELOG.md\n- 開啟後檢查先前「已封存但未顯示」的賽事是否已自動出現在賽事紀錄中\n\n" +
"---\n\n" +
"## v13.1.0（完成賽事自動封存至賽事紀錄）\n\n" +
"- **更新等級**：功能（MINOR）\n" +
"- **日期**：2026/09/05\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 裁判台（比分確認／簡易判定確認）\n- 賽事紀錄\n- 賽事資料儲存層\n- Firebase 同步\n\n" +
"### 新增內容\n" +
"- 整場賽事完成並確認冠亞季殿後，自動封存為賽事紀錄，不需手動建立\n" +
"- 冪等保護：同一 tournamentId 只會建立一筆正式紀錄，重複開啟慶祝畫面或重新整理頁面都不會產生第二筆\n" +
"- Firebase 離線佇列：雲端寫入失敗先儲存本機並顯示「已儲存本機，等待雲端同步」，恢復連線後自動補傳並顯示「已同步雲端」\n" +
"- 「更正歷史結果」改為僅 super_admin 可用，需重新輸入密碼驗證身分，並記錄修改前資料、修改者與修改時間\n\n" +
"### 調整內容\n- 賽事紀錄列表排序改依完成時間（completedAt/archivedAt）排序，而非最後更新時間\n\n" +
"### 修正問題\n- 無\n\n" +
"### 移除內容\n- 無\n\n" +
"### 資料結構影響\n- 新增 archivedAt、correctionLog 欄位；舊資料沒有這些欄位時視為未封存／無修改紀錄，可正常開啟，不需要資料遷移。\n\n" +
"### Firebase 影響\n- Authentication：無變更\n- Firestore：寫入邏輯新增失敗重試佇列，讀寫欄位與集合結構未變更\n- Security Rules：無變更（建議之後補強已封存文件的寫入限制，與新的權限收緊一致）\n- Indexes：無變更\n\n" +
"### 權限影響\n- 「解除封存並編輯」從一般管理員收緊為僅 super_admin，並新增重新驗證密碼步驟\n- 其餘角色（admin／staff／player／guest）權限無變更\n\n" +
"### 測試結果\n- 已通過（新增自動封存 12 項情境測試、離線佇列 4 項情境測試，既有 27 支回歸測試全數通過）\n\n" +
"### 已知限制\n- V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。\n" +
"- 賽事紀錄總覽尚未有獨立的「{勝者} 勝」清單元件，目前僅在對戰表卡片與比賽詳情中套用正確格式。\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（本次變更）\n\n" +
"### 使用者下一步\n- 下載本次新版 HTML 並視需要部署至 GitHub Pages\n- 同步發佈更新後的 CHANGELOG.md\n- 建議檢視並視需要更新 Firestore Security Rules，讓已封存文件的寫入限制與新的權限收緊一致\n\n" +
"---\n\n" +
"## v13.0.1（版本更新移至獨立主選單）\n\n" +
"- **更新等級**：修正（PATCH）\n" +
"- **日期**：2026/09/04\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 主選單（新增「版本更新」分頁）\n- 賽事設定（移除版本資訊區塊）\n\n" +
"### 新增內容\n- 獨立的「版本更新」主選單頁面，含版本摘要卡片、系統與部署狀態、最近更新時間軸、CHANGELOG 查看／下載按鈕\n\n" +
"### 調整內容\n- 版本資訊區塊從「賽事設定」移動至新的「版本更新」頁面（移動，非複製，賽事設定內已無版本資訊）\n\n" +
"### 修正問題\n- 無\n\n" +
"### 移除內容\n- 無（賽事設定內的版本資訊區塊已搬移，不是刪除；資料保存等既有功能維持原位）\n\n" +
"### 資料結構影響\n- 無新增或修改任何賽事資料欄位，不影響現有 tournaments/{code} 結構，舊資料可正常開啟。\n\n" +
"### Firebase 影響\n- Authentication：無變更\n- Firestore：無變更\n- Security Rules：無變更\n- Indexes：無變更\n\n" +
"### 權限影響\n- 無變更，僅將既有分級顯示邏輯搬移至新頁面：\n" +
"  - super_admin／admin：可查看完整技術資訊及下載更新紀錄\n" +
"  - staff：可查看版本摘要與公開更新內容\n" +
"  - player／guest：只顯示目前版本與公開更新摘要\n\n" +
"### 測試結果\n- 已通過（新增之版本頁面路由測試、賽事設定內容確認測試、切換頁面不重設賽事進度測試等，詳見交付說明）\n\n" +
"### 已知限制\n- V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（本次變更）\n\n" +
"### 使用者下一步\n- 下載本次新版 HTML 並視需要部署至 GitHub Pages\n- 同步發佈更新後的 CHANGELOG.md\n\n" +
"---\n\n" +
"## v13.0.0（基準版本／版本制度建立）\n\n" +
"- **更新等級**：基準（版本制度建立，不視為功能更新）\n" +
"- **日期**：2026/09/04\n" +
"- **時間**：時間待確認\n" +
"- **時區**：Asia/Taipei（UTC+8）\n" +
"- **更新環境**：Claude 開發環境\n" +
"- **部署狀態**：尚未部署\n\n" +
"### 修改位置\n- 賽事設定（新增版本資訊面板）\n\n" +
"### 新增內容\n- 系統內「版本資訊」面板（依角色分級顯示）\n- APP_VERSION／APP_VERSION_DISPLAY 版本常數\n- CHANGELOG.md 版本紀錄檔（本檔案）\n- 未來自動版本判定規則（MAJOR / MINOR / PATCH）\n\n" +
"### 調整內容\n- 無\n\n" +
"### 修正問題\n- 無\n\n" +
"### 移除內容\n- 無\n\n" +
"### 資料結構影響\n- 無新增或修改任何賽事資料欄位，不影響現有 tournaments/{code} 結構，舊資料可正常開啟。\n\n" +
"### Firebase 影響\n- Authentication：無變更\n- Firestore：無變更\n- Security Rules：無變更\n- Indexes：無變更\n\n" +
"### 權限影響\n- super_admin／admin：可查看完整版本摘要與技術細節，可下載本檔案\n" +
"- referee（staff）：可查看目前版本與最新更新摘要，不顯示技術細節\n" +
"- player／guest：僅顯示目前版本（例如 V13）\n\n" +
"### 測試結果\n- 尚未執行自動化測試（本次僅新增文件與唯讀資訊面板）\n\n" +
"### 已知限制\n- V1 至 V12 之歷史紀錄目前無法回溯，詳見《BXH ARENA 歷史版本回溯報告》。\n\n" +
"### 資料來源\n- 本次對話內容 + 目前程式碼\n\n" +
"### 可信度\n- 已確認（本次變更）\n\n" +
"### 使用者下一步\n- 如需完整歷史，請提供 V1 至 V12 的舊版 HTML 或 ZIP 檔案\n" +
"- 下載本次新版 HTML 並視需要部署至 GitHub Pages\n" +
"- 同步發佈本 CHANGELOG.md\n\n" +
"---\n\n" +
"## V1 - V12（尚未取得版本檔案）\n\n" +
"目前沒有 V1 至 V12 的舊版 HTML、ZIP、對話紀錄或版本資料庫欄位可供比對，因此本次不建立這些版本的紀錄，避免虛構不存在的歷史。若您能提供舊版檔案，未來可依實際差異補齊。\n";


window.BXHVersionArchiveReady=true;
