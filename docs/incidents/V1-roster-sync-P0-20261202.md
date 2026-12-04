# V1 名單同步 P0 — 第一批工作日誌（2026-12-02）

## 基準與界線
- 前端 main `34d8d2f7cd8758f4ee0e7e0ab88879c88b4811a3`；後端 main `bfd998662856dc7b604bb927c5b8e6fb94e1be35`。
- 兩倉獨立分支 `fix/v1-roster-sync-p0`。未改正式 Rules、房間、旗標、比分、積分或賽果。無正式 CI、合併、部署授權。
- #937 已處理抽籤衝突/差異及保護，#939 A/B 離線、#942 / Functions #494 公開 V1 lobby 顯示；本案不重做，#938 及 V3 不納入。

## 原因與責任
- 使用者提供 BXH-648T5M 兩次延遲、最長 131.94 秒、32/31、管理端讀後 2.72 秒、最多六版差異及同版不同內容；667 筆 log 無已知拒絕/競爭/逾時。手機請求是否抵達仍未知，103 次 invalid-source-path 不認定相關。
- 程式碼證實：registration 文件為線上正備取狀態來源；現場新增及報到狀態另存在房間 runtime；publicTournaments 為公開白名單鏡像。既有 syncRegistrationRoster 後端交易需全域及房間 rollout gate，且跳過開賽/既有對戰表/selection/onsite ownership；回補 callable 限既有 super_admin，絕不改其授權。
- 舊觸發器只比較 players/teams，未同步鏡像 registrationRosterRevision、備取投影或 counters；admin fallback 在前端讀 registration 並寫 runtime。管理端 listener 終止時 stop 且 render 條件 !adminRegistrationsError 阻止重訂閱。上述可解釋症狀，但未證實唯一事故根因或現行已部署函式原始碼等值。

## 第一批修改
- 前端 listener terminal transient error：1/2/4/8/16 秒有限重訂閱；成功 reset；context/generation 避免跨房/帳號，權限拒絕不自動重試；沿用錯誤與手動同步 UI。
- 後端獨立未接線候選：同交易讀 gate、兩房文件及 registrations；比較實際名單及 counters，不只版本；保留現場與 QR 欄位、拒絕重複及較新公開版本；私有正備取，公開只原安全 players 與 counters，不額外公開備取個資。等值重送不寫，保留 S-Check 原樣。
- 尚非正式機制，需核對 live source、正式寫入者與 rollout 啟用契約，再接 trigger；不能靠單純移除 gate 或新增放行。

## 驗收
- 前端五組本機 Node：10+61+11+80+13=175/175。含新增暫時錯誤重試及拒絕不重試。語法及 diff 通過。
- 後端純投影 4/4、模擬交易 2/2：同版異內容、版本更新、重複、V2 排除、無管理員、重送 no-op、鎖定/未啟用零寫入。非真 Firestore Emulator。
- 尚未做真 Emulator/Auth Rules/手機斷線與 32 人雙房、抽籤原子核對、普通合法管理員/工作人員及 V1/V2/V3、S1/S2 全矩陣；不得稱 P0 已修復。

## 成本與風險
- 前端健康時沒有新增輪詢；終止型暫時失敗每次最多五次重新訂閱，可能重讀 N 筆文件。長期離線仍需手動同步。
- 交易候選每事件 3 房間/設定讀取 + N registration 讀取；變更才雙文件寫入，重送 0 寫入；同一突發多事件會多讀，尚未量測成本。正式方案需評估事件聚合或 writer transaction 內投影，避免整表反覆寫。
- 現場新增必須盤查原子 roster/receipt、防重複/操作 ID、並發與既有權限；抽籤與開賽需核對最新伺服器快照並在提交交易再檢查，與 #937 交界需審核。暫不寫入或更換現場入口。

## PR
- 前端 [#943](https://github.com/memoryalwaysbibo/BXH_ARENA_Production/pull/943)；後端 [#496](https://github.com/memoryalwaysbibo/BXH_ARENA_Functions_Production/pull/496)，皆草稿、獨立分支。提交使用 [skip ci]，不手動執行正式 CI；正式 CI、合併、部署須黑爸授權。
## 第二批 — 交易與真 Firestore Emulator
- 候選新增 registration event handler factory（僅在測試手動交付事件，不是新部署觸發器）。有效正/備取欄位變更才讀取；metadata-only 及非活躍報名事件零讀零寫；延遲事件永遠查當前 registrations，不採事件快照覆寫。無新增輪詢或排程。
- 投影補強：舊 registrationId 缺 source 不再重複、備取順位/時間、升正取保留 ID 並去除備取欄位、拒絕無效/溢位版本、partial onsite ownership、QR 公私 fence 不一致、已鎖定及資料大小（400 筆讀取上限，850 KiB 文件預算）；不觸碰其他版本及社群/團體等所有權。
- 交易唯讀驗證器 createVerifier / verifyInTransaction：同一交易核對實際私有正備取、公鏡像、統計與版本，未投影/同版異內容時拒絕，零寫入。供既有已授權抽籤提交交易整合，非新 callable、非權限憑證、未連接前端正式抽籤。
- 前端 #943：原五次 retry 用完後，僅真實 browser online event 在同房/帳號時重新啟動，權限拒絕不會被 online 重試。無定時輪詢。
- 測試：Node 純投影 8/8、模擬交易 3/3、事件契約 2/2；真 Firestore Emulator v1.19.8 / firebase-admin 13.10.0 / demo-v1-roster-p0、localhost:8098，7/7（32 筆同時報名、延遲/重送、正備取升降及取消、同名不同人、V2/V3 與鎖定隔離、較新公版不寫、同版異內容拒絕、雙房 QR 稽核及讀回、同交易抽籤示意 marker）。測試使用 Admin SDK 及專屬全拒絕的 emulator Rules；不代表正式 client Rules/Auth/部署觸發器交付已通過。首輪併發案例約 4.74 秒含 fixture、交易與檢查，非正式端到端速度；Emulator SDK 發出 metadata lookup 403 warning 但套件 exit 0，未作任何正式房間存取。
- 前端五組 175/175 再驗；新案例覆蓋 5 次退避耗盡、online 重啟及 permission-denied 不自動恢復。
- 成本：單筆相關事件 3 + N 讀、0 或 2 寫，未相關事件 0/0；32 筆 fixture 三個並發事件只一個雙文件更新，另兩個 no-op。交易重試會增加讀量，尚未量測帳單；一次抽籤原子 preflight 3+N 額外讀，可和既有 transaction 讀取合併。400 上限是保守測試限制，超出停止而非部分投影，容量須獨立驗收。
- 現場新增盤查：V2 addLocal 已有 session operation ID / queue receipt 與後端 authorizer；V1 peopleQuickAddPlayers 在 queue 不適用時使用本機 guest ID + saveState，失敗若結果不明有重送重複風險。既有名稱比對不能作唯一身分或防重憑證；需使用同一 operationId、actor+room+request hash、同交易寫公私及 receipt；不應切 V1 到 V2 queue 或擴大既有角色。原有現場新增入口未變更。
- 正式阻擋：目前 repo overlay 不等同 live source；既有 syncRegistrationRoster 與候選不得雙重部署。需確認新 V1 房間的 server-owned rollout/新建流程與舊房安全切換（正式房間不修改）、常態後端 trigger 與現場 writer 同交易責任、既有 #937 抽籤路徑整合。現行 admin override 路徑可能提供跳過一般同步的選項，P0 候選不新增任何 override，整合時一致性不符須 fail closed。公開備取姓名由 #942/#494 處理，本案不擴大公開欄位。尚缺真手機、普通合法管理員及 staff Rules、S1/S2 真正交鏈及成本負載驗收。
- 跨倉草稿 #943/#496 保持；未正式 CI、未合併部署、未變更任何正式房間。

## 第三批 — S-Check 追加驗收
事故取樣、寫入者盤查、51/46 重現、安全恢復及抽籤名單一致性契約：[S-Check 交接報告](V1-roster-sync-S-CHECK-20261202.md)。前端 175/175、後端 Node 15/15、真 Emulator 12/12，合計 202/202。前端本批僅更新文件，不更動抽籤控制器。未證實 permission-denied 根因，正式觸發器尚未接線，雙 PR #943/#496 草稿，未正式 CI/合併/部署。

## V2.0 計畫第一輪
[計畫與驗收日誌](V1-roster-sync-PLAN-V2.md)：專項 273/273、額外回歸 151/151，合計 424/424。現場操作 ID / receipt transport 仍為未接線候選，實際 390px Chromium 斷線恢復通過。本次不碰抽籤控制器/S1，需 live source/Rules 唯讀核對與黑爸正式 CI/合併/部署授權。

## 正式來源唯讀核對
黑爸已授權處理唯讀來源。12/02 正式 Rules 指紋已由既有成功預檢日誌取得；歷史候選與 11/27 已驗證的 sync/backfill source pins 不同，不能直接發布。後端 [#496](https://github.com/memoryalwaysbibo/BXH_ARENA_Functions_Production/pull/496) 新增固定範圍唯讀 capture 與離線校對工具，5/5 測試通過。仍缺目前 source bytes 與 Rules 全文；維持草稿，未正式 CI、合併、部署。詳見後端工作日誌。

## 等待正式來源期間：現場收據補強
前端離線候選現場新增使用 roomId+operationId、完整 readback proof，保留待確認、拒絕錯誤 receipt，延遲舊成功不清除更新操作，superseded 不自行重建。專項 6/6；後端真 demo Firestore 21/21。正式 authorizer/transport 未接線，保留原 #943/#496、權限與發布閘門。

## 等待正式來源期間：交錯交易補驗及本機入口
新增 `tests/v1-roster-local-acceptance.sh`，本機/合成 Chromium 可重跑。後端 #496 補驗線上 pending projection 阻擋現場新增、取消後釋位、QR/現場併發及歷史 identity 歧義保護；不修改正式 UI 路由、抽籤控制器或計分。
本輪重跑：前端 226/226、Chromium 12/12、後端 Node 27/27、Python 3/3、Firestore Emulator 25/25，共 293/293。保留正式來源阻擋與 black-dad 發布閘門。

## #942/#494 介面相容
INC-03 不納入 V1、不等待其歷史日誌。#942 head d428b6a 的 3-file patch 僅於 scratch 工作樹與 #943 39a4e52 合併測試，無衝突；lobby standard 38/38、P0 Node 226/226、Chromium 12/12。#494 B 為公開報名名單展示，不能作 A 抽籤權威；名額只計 online registration，A runtime 包含現場選手/QR。未修改 #942/#494、未合併草稿、無正式 CI/部署。最終發布需保留兩案 core.js 修改且核對 fresh cache URL。

## 12/03 正式來源回補與抽籤前核對
#496 正式來源五個 generation 及 Rules SHA-256 已核對，QR/admin 報到私有版遞增但公版不變已重現。#943 在既有 backend V1 official individual 路徑的明確抽籤/開始動作增加唯讀 server proof（雙 roster revision、公私 confirmed ID/姓名/報到、active 正備取身份/姓名、雙方計數），51/46、同版異內容、來源姓名改變及計數偏差停止操作。讀取非同一交易，最終 draw transaction 必須重新核對，未修改控制器。無新增輪詢、無 B 寫入、無正式資料變更。V1 現場 receipt adapter 尚未接正式 legacy writer；保持既有權限，不能借 V2 授權。成本一次 preflight 路由 1 + 公私 2 + active rows 上限 401 讀，0 寫；未測正式帳單。維持雙草稿 PR #943/#496、正式 CI/合併/部署需黑爸授權。
本輪前端 Node 227/227、Chromium 12/12；後端 Node 29/29、Python 3/3、Emulator 32/32。合計 303/303（不重複累計舊輪）。

## 12/03 四項整合第二輪
#943 opt-in non-QR V1 official individual，既有直接 client 管理授權 paired onsite transaction、server active query preflight、穩定 operation IDs 與不明結果 read-only recovery；不經 V2 queue 授權代寫，不使用本機 optimistic whole-state。實際 Active Rules demo 普通 admin、房主 staff、assigned staff 正常管理／並行；actual #943 method 兩人並行 51→53/53。QR 管理房合法直接提交觸發既有 Rules 評估上限，候選停止且保持原資料；不放寬 Rules、不強制放行，不能用此結果宣稱事故根因。最終 draw/start 已在原 pushUpdate 讀 public peer 與內容、count、版本、QR fence 核對，仍缺 server active query 同交易整合。後端 gate/backfill/rollback 隔離通過，#496 詳 INTEGRATION-ACCEPTANCE-20261203.md。未發布；QR onsite、durable server receipt、最終 authority query 是 release blockers。

## 12/03 第四輪
既有 V1 paired guard 再核對公鏡像 JSON 內的 roster owner/scope（含 V2/V3、team、score bucket、ticket 等排除），防相同 revision 但異 owner 的資料提交。原 V1 現場新增及抽籤權限不擴大；仍需正式可信入口，#496 RELEASE-GATE-20261203.md 明列待取得的窄範圍證據，保持草稿及發布阻擋。
本輪 315/315 隔離驗證（前端 Node 237、Chromium 12、bracket 60、captured Rules 6）；不累計前輪。

## 12/03 P5 收據恢復獨立開發
新增 offline `createOnsiteReceiptRecovery`，已知 operationId 下只查精確歷史收據及目前 proof，完全沒有 send、姓名 payload、寫入或自動新增。狀態區分 confirmed-current、historical-committed、superseded、pending 與 context-changed；歷史成功不代表現有名單，角色／房間切換停止舊結果。本次仍未接正式 API 或改 UI；跨裝置 operationId 的可信交付與正式授權 transport 尚待 P5-1。六個新增前端案例及跨倉 demo 回歸通過，無正式部署。

## 12/03 P5 授權後隔離接線候選
新增原 onsite operation / readonly recovery 共用 transport adapter，僅送出原操作欄位、不序列化本機 uid/role；已登入的可信 transport 由外部注入，無正式 endpoint。與 #496 專用 demo-only bindings 實際串接同一 receipt，保留原 operationId、已確認操作不重複新增。未修改抽籤控制器、共用 core/cloud、計分、角色流程或正式權限；正式身份／原業務授權／部署清冊仍待審核。P5 新入口不在正式程式開啟。
