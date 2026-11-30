# BXH-6SW48P — 開賽穩定性及事故復原（2026-11-28）

基準：main `e991f3df408a5eb018ff3bf96caf64e3ff867642`（#903、#904 均已合併）。本文只記錄程式碼與 PR 證據，未取得事故當日完整操作與交易日誌，故不把推論當成已證實的時間線。

## 根因與界線

- 報到：`core.js` 的 `syncLatestOnlineRosterBeforeLock` 與 `bracketRosterIsCurrent` 會在開賽前重讀並判斷參賽者；整房寫入另有 roster、QR fence。原 `BXHBracketCommit.verify` 比較配對 signature，並未直接核對私有名單的出賽身分或抽籤操作 ID。
- 派場：`cloud-runtime.js` 的 `pushUpdate` 同時寫入抽籤、開賽及整房資料。遇到既有 courtRetirementPlan 時，即使只有非正式開賽的預排，也會要求所有舊非 BYE 場次 ID、派場 revision、station 均保留。新抽籤生成新的場次 ID，故舊快照重送並不能消除衝突。不可全域移除版本 fence，否則可能覆蓋真實派場。
- #903：最高管理員可匯入經審閱的外部單淘汰配對，僅在未開賽及靜止場地計畫時允許重建預排。這是窄範圍的復原，不是正式架構解耦。
- #904：獨立的歷史賽果補登交易，不結算積分；本專案不修改歷史賽果、積分或該入口。
- `registration-flow-v2/backend/lifecycle.cjs` 已具備 draw/start 分離的伺服器操作、操作回執與報名隊列檢查，但 draw/start 內部仍會重建 courtAssignments；不是所有房型使用此路徑。

## 第一階段候選 #906

明確拒絕的 court-dispatch/lifecycle/exit stale 抽籤候選持久化標記。手動按鍵與重載後走只讀核對，不再反覆寫入原候選；公私配對不一致則仍阻擋。一般單人單淘汰開賽的雲端讀回與交易檢查加入首輪唯一 ID 集合比對；同人數但不同出賽身分不允許開始。較舊抽籤確認視窗也不能默默啟動新抽籤操作。已核准的管理員覆寫仍走既有獨立驗證，未放寬權限。

## 永久架構建議與驗收

| 階段 | 所有權與狀態 | 驗收條件 |
|---|---|---|
| 報名與報到 | V3/QR canonical roster；未開賽可變更，保留報到稽核 | 已確認報名與 checked-in ID 精確比對；差異為新增/移除/報到變更；同數異人、零報到、重送、晚到皆驗證 |
| 抽籤 | immutable draw operation ID + roster/check-in revisions + entrant IDs + first-round slots | 不寫入開賽或比分；相同操作 ID 回傳原回執；換籤時重新預覽；不同房間、過期版本拒絕 |
| 開賽 | 獨立交易再次核對 draw ID 與 canonical entrant 集合 | 開賽鎖定名單；開始前版本錯誤不嘗試修改歷史資料；回應遺失讀回；不得被舊派場預排阻擋 |
| 派場 | draw ID + court revision 專屬調度，預排和 live dispatch 明確區分 | 重抽僅置換未開賽預排；開始後只能正常調度命令；不可覆蓋既有比分、PASS、裁判台或退休計畫 |
| 緊急復原 | 最高管理員唯讀 preview → 明確確認 → 版本交易 → 操作回執 | 顯示精確差異、拒絕已開賽/有實際賽果/其他房間/過期/撤權。不得觸及歷史結果或積分 |
| Challonge | 解析匯出資料成 #903 標準 preview；ID mapping 不以顯示名猜測 | 逐筆對映、拒絕重複或缺漏；由原生引擎建立晉級及派場；不得匯入成績 |
| 回歸 | 155、160、192 三種隔離測試；雙端正式程式來源固定 | 報名→報到→抽籤→開賽→派場→全部對戰→賽後預覽；含併發、回應遺失、拒絕與復原；核對實戰場數、名單、歷史/積分未修改 |

## 協調

V3 前端 #905、後端 #466 目前負責報名及一般賽事設定，保留其 canonical admission/summary，P0 不另建報名服務。S2 #816 負責分桶比分與 PASS；P0 不更改計分服務與 engine。PTN 擴充 #893 已有 192 人隔離驗收，僅可使用其測試設計，不能把它當成小北門正式賽型全流程證據。各候選發佈前重新核對實際線上函式來源，獨立審查，不合併、不發布、不操作正式資料直到使用者授權。

## 隔離回歸增補

`tests/bracket-recovery-full-engine.test.cjs` 使用原生受信任抽籤與三席計分 transition，155／160／192 人各六台、晚報到→舊籤拒絕開賽→重抽→正式開賽欄位檢查→各台各自送分→季軍/決賽確認，每組完成 N 場（含季軍），合計 507 場及 1,521 個 score/confirm 操作。本機三組通過；資料完全為合成，未執行結算或實際 Firestore I/O。

既有 `registration-flow-v2/tests/start-320.cjs` 保留預設 320 人行為，另可用 `BXH_START_SIZE=155|160|192` 進行 QR、名單、操作重送、抽籤、開賽及公私一致性 Firestore Emulator 驗收。新增隔離 CI matrix，結果待查。此兩種測試尚非一次連續真實瀏覽器／Firestore／賽後結算全流程，也不代表 V3 房型完成驗收。

## Challonge 移轉候選：已審閱的首輪席位交換格式

最高管理員既有 JSON 匯入入口接受新增 `challonge-reviewed-slots-v1` 交換格式，並轉為 #903 原生預覽；目前不是直接讀取 Challonge 帳戶、任意 CSV 或賽果 API。須由主辦先依原始籤位審閱外部 ID 與 BXH 選手 ID 的一對一映射。範例（合成兩人）：

```json
{
  "type": "challonge-reviewed-slots-v1",
  "previewOnly": true,
  "roomCode": "BXH-EXAMPLE",
  "roomId": "example-room-id",
  "registrationRosterRevision": 12,
  "qrCheckinRevision": 8,
  "expectedExistingDrawId": "previous-draw-id",
  "bracketSize": 2,
  "slots": ["external-101", "external-102"],
  "mapping": [
    {"challongeId": "external-101", "playerId": "player-A"},
    {"challongeId": "external-102", "playerId": "player-B"}
  ]
}
```

`slots` 為樹狀圖底層由左至右的位置，BYE 為 `null`。已有抽籤必填 `expectedExistingDrawId`，尚無既有 draw ID 可省略。不得透過名稱猜測 ID，不接受重複、未使用映射、缺漏、過期房間版本或任何賽果欄位。成功轉換仍須經既有確認與版本交易；不改報到、不開賽、不匯入比分。一般無裁判台退休計畫時，交易也明確重新讀取並驗證 active super_admin。尚待真實 Challonge 匯出來源、已登入瀏覽器與現行 Rules 隔離驗證。

## 派場快照解耦增補

正式 `court-retirement.js` 的 `request`/`move` 即使在未開賽，也會為被移動的場次增加 `dispatchRevision`。新抽籤具有新場次 IDs，原整房 fence 因此無法接受合法預排替換。候選抽籤另外保存 `baseCourtSignature`（實體台數、退休/退出計畫、預排與舊場次派場/比分欄位），交易必須核對當下相同版本，並驗證未開賽、未有實戰、靜止已完成計畫、無鎖定/PASS/離線待同步、正確首輪 roster 和原生傳遞，以及新場次 ID 不與舊場次重疊、裁判台參考僅能指向同台的新場次。此條件以外保留既有派場 fence；舊版沒有 forecast base 的操作不能使用新路徑。

另外，普通抽籤/開賽核對 canonical 首輪參賽者，公私預排與名單讀回需一致；已拒絕的 roster/dispatch 候選只能讀回不重送，開賽確認遇明確 stale 也讀取新快照，待人員重新核對。普通抽籤只置換符合條件的預排，場地計畫、裁判席位與既有比分/歷史結果保留。這是既有整房交易中的生命週期隔離，尚非獨立 server callable / 獨立 Firestore 文件的完整重構，V3 與 S2 交界仍需驗收。

## 最高管理員緊急復原預覽

一般單人單淘汰等待房的管理頁新增「緊急復原預覽」。須為 active super_admin，先讀回一致公私快照，顯示本機/雲端人數、名單新增/移除/報到差異、雲端可出賽和配對數、名單與報到版本、場地計畫與鎖定台數。預覽不套用或寫入；確認前重驗房間、身分與快照版本，變更則要求重新預覽。確認僅同步本機管理畫面，後續重新抽籤需另行操作；沒有開賽、比分、歷史或積分操作。V2 server controller 不重複此入口。UI 權限撤回、預覽過期、讀回不一致均有隔離測試。

## 連續隔離驗收及相容性證據（更新）

固定候選 `585e4a549c58c4f53b460a65531213dbd3ea564a` 的 [P0 Firestore Emulator matrix](https://github.com/memoryalwaysbibo/BXH_ARENA_Production/actions/runs/46176043838) 三項成功。使用既有 V2 報名/報到資料夾具、實際晚到 QR handler、原生 draw/start handlers，並在同一房間以六個獨立合成裁判身分呼叫既有 `createScoringHandler` 交易直到季軍與冠軍全部確認：

| 人數 | 完成場數（含季軍） | 成功送分/確認操作及唯一稽核回執 | 重送 | 積分交易 |
| --- | ---: | ---: | ---: | ---: |
| [155](https://github.com/memoryalwaysbibo/BXH_ARENA_Production/actions/runs/46176043838/job/141074821641) | 155 | 465 | 1 | 0 |
| [160](https://github.com/memoryalwaysbibo/BXH_ARENA_Production/actions/runs/46176043838/job/141074821680) | 160 | 480 | 1 | 0 |
| [192](https://github.com/memoryalwaysbibo/BXH_ARENA_Production/actions/runs/46176043838/job/141074821314) | 192 | 576 | 1 | 0 |

每組核對公私選手名單/版本、全部比分與冠亞季殿；重送不增加回執。此為同一 Firestore demo room 連續測試，不是所有初始報名者逐人註冊實測、不是真實登入/裁判 DOM/App Check、不執行積分結算。候選相同最新程式碼亦通過 307 項聚焦本機測試及前端靜態驗證。獨立 Chromium（系統安裝版本）通過一般抽籤、V2 開賽、最高管理員復原過期與只讀確認、社群報名（桌面／手機／窄手機）及 12 組樹狀圖操作。

隔離 worktree 試合併（未 commit/push、未修改來源分支）：P0 `585e4a5` + V3 #905 `e72cc6f` 無衝突，90 項相關測試通過；P0 + S2 #816 `411f0ff` 無衝突，110 項原生計分/PASS/開賽測試通過。P0 與 V3 重疊唯一檔案為 core.js，與 S2 無重疊檔案；不代表兩候選所有發布條件已完成。以上為固定版本證據；最新 PR CI 仍須按當下提交查核。

### Challonge JSON 交換候選（2026-11-30）

`challonge-reviewed-export-v1` 由主辦審閱的 JSON wrapper 包含房號、房間 ID、名單/報到版本、既有 draw ID、`bracketSize`、`mapping`（外部 ID 用字串）、`participants`（`[{"participant":{"id":…}}]`）、`matches`（`[{"match":{…}}]`）及 `byeSlots`。Match 採 v1 風格 `id`、`round`、`player1_id`、`player2_id`、兩側 `playerN_prereq_match_id`、`winner_id`、`state`、`scores_csv`；圖必須單一決賽根節點、正輪次、無重複或敗者線。缺少首輪 BYE match 時，第二輪直通選手需在 `byeSlots` 明確填寫 `外部場次ID:1` 或 `:2` 對應 0/1（該側首輪左/右葉），禁止猜測。僅支援此審閱格式；未知、缺漏及混合格式拒絕。

使用既有 #903 確認入口，解析圖保留原始首輪葉位置，檢查勝方推進及完整身分集合，同時生成外部場次/原比分唯讀核對清單。尚未將外部比分轉換為 ARENA 計分，禁止將 #904 的事故專用 4:2 方式作為通用比分匯入。真實 Challonge 匯出樣本未取得，因此不能宣稱所有 API/CSV 版本已支援。合成 155/160/192 人圖、154/159/191 個主賽結果，排列反轉、同名、原比分保留、BYE 及錯誤圖拒絕測試通過；未寫入歷史賽果及積分。
