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
