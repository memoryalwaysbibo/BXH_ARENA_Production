# A/B 賽事業務隔離 — 離線候選

2026-12-02。基準：Production main `2b37aa3`。獨立於 #937、R2 與撤銷開賽專案。12/01 BXH-TRZZUU 報到、BXH-DZ4G33 計分同時延遲與 87 筆交易競爭為使用者回報的事故證據，不代表兩房共用同一文件或已確認根因。本目錄未加入正式 HTML/Functions、無新 Firebase Rules、無部署、無 CI 變更。

## 現行原始碼盤點

| 業務 | 來源／目前行為 | 共用範圍及限制 |
|---|---|---|
| A：V1 名單及設定 | `modules/main-app/core.js` 的 `saveState`、`syncLatestOnlineRosterBeforeLock`、`startAdminRosterWatch`；`modules/cloud/cloud-runtime.js` 的 `pushUpdate` | 一般儲存經前端佇列；雲端交易同時寫私人 room JSON、公開 bracketView。線上名單監聽另有同步路徑。 |
| A：QR／人工報到 | `qr-checkin/`、`peopleSetOnsiteCheckIn`、既有使用者／工作人員報到管理 | 專用收據及版本仍需保留，不能將前端報到狀態當作正式權威。 |
| A：V2 | `registration-flow-v2/backend/queue.cjs`、`management.cjs`、`lifecycle.cjs` | 特定房間及既有正式入口有獨立佇列／生命週期契約；不改動其啟用狀態。 |
| A：V3 | `registration-flow-v3/hold-service.cjs`、`summary-sync.cjs`、`roster.cjs` | 待審核與已確認名單分開；摘要獨立同步，容量 ledger 仍可能是同房競爭點。 |
| B：一般計分與晉級 | `confirmMatchTransaction`、`referee-seats/` | 一般對戰表交易仍可能同時序列化公私房及稽核；不可破壞原子晉級及結果一致性。 |
| B：既有分桶 | `docs/four-court-buckets.md`、`docs/scoring-field-candidate.md`、`referee-seats/functions/bucket-scoring-service.cjs` | 已有逐桶分離設計；一般計分與結構性跨桶確認不同，不應另建平行比分權威。 |
| B：結算 | `release/buckets/`、後端既有 scoring/settlement release | 依已核實正式比分及結算紀錄；不納入此次寫入候選。 |
| 即時監聽 | `cloud-runtime.js:subscribe`、`applyRemoteState`、`startAdminRosterWatch` | 一般管理 room subscription 收到整份 private runtime；已有 marker 的分桶房才走既有 lifecycle。A/B 無關更新目前不必然能避免衍生重繪。 |

兩房根文件是不同文件，單靠這個盤點無法解釋跨房延遲。共用衍生文件、同步工作及服務容量需要另外的正式唯讀監控證據。

## 候選邊界

- `projection.cjs` 只接受離線合成、已確認的來源事件，建立記憶體內 A 名單投影及 B 比分投影。不是新增授權、後端寫入服務或正式資料遷移器。
- A：初始化完整讀取後，個別參賽者版本事件只通知 A 訂閱；V1/V2/V3 共用正規化契約，不把 V3 pending 當成正式參賽。
- 交接：來源必須已經完成正式開賽，名單版本與有效選手 ID 必須相符，保留抽籤版本及世代。B 不從未確認的 A 草稿開始。此 prototype 不產生正式開賽憑證；任何實際實作均須依原後端授權、原子一致性及版本核對。
- B：在交接後接受合成已確認比分事件，單場版本只能前進，僅通知 B，A 保持凍結。不得從此候選或本機資料生成正式賽果／積分。
- 現行 V1/V2/V3 adapter、取消／撤銷開賽、跨桶晉級、真實身份與權限、完整舊寫入者盤點、來源與鏡像一致性、重連及回復仍是正式整合門檻。尚未接入任一正式入口。
- 未切換現行 Firestore collection、Rules 或 live listener。正式部署與 CI 必須另行核准。

## 離線驗證

`node --test experiments/ab-business-isolation/*.test.cjs`（不需依賴套件）。`node experiments/ab-business-isolation/benchmark.cjs` 為確定性 write-set 模型，80 個合成操作（A 32、B 48）同時待處理，兩房各自文件鍵；每輸入以兩筆文件讀寫估計，重試以相同 document key 模擬。payload bytes 為 JSON 模型，非 Firestore 線路或帳單。每輪等於一個模型処理階段，非毫秒。不得把模型衝突次數與 87 筆正式 ABORTED 比較。

| 指標 | 共用 room 模型 | 分流模型 |
|---|---:|---:|
| 成功操作 | 80 | 80 |
| 模型競爭 | 1624 | 616 |
| 模型文件讀取（含重試） | 3408 | 1392 |
| 模型成功文件寫入 | 160 | 160 |
| 模型 payload 讀取 bytes | 39292536 | 2770522 |
| 模型 payload 寫入 bytes | 1844720 | 188402 |
| 模型完成 P95 輪次 | 44 | 28 |
| A/B 訂閱通知 | 80/80 | 32/48 |

上述模型無共用跨房根文件，分流也不會取消同一計分桶的競爭。實體 Firestore lab 另見 `emulator.cjs`，限定 loopback 與 demo project；它是兩個合成 documents 的可比較交易基準，不執行正式服務或宣稱正式權限驗收。實機延遲、交易競爭及 Firebase Rules 成本須另測。

### 真實本機 Firestore Emulator（合成業務）

Emulator 1.19.8、firebase-admin 13.10.0，固定 demo 專案與 loopback；不使用正式資料、正式權限測試或部署。每次 12 筆報到、18 筆計分，6 筆一波；兩個房間同時交錯操作，對照每次更新兩個大型文件與更新兩個範圍較小的文件。測量程式包含 transaction callback 次數、資料大小、commit 回覆及 snapshot 觀察時間。初始寫入／監聽初始化／事後驗證不計入工作負載。鏡像同步在此 lab 同步，未模擬正式收據、公開 worker、跨桶晉級、計費或完整安全政策。操作請求到監聽時間與 commit 後監聽延遲不同；即使事件早於回覆，不能宣稱網路延遲為零。

第一輪（shared → split）及反向順序（split → shared）結果保留在 `evidence/`。兩輪所有操作都成功；額外 transaction callback 均下降，序列化 payload 各降約 90%。但反向順序中 split 的 P95 5,492ms 高於 shared 3,553ms，整批亦較慢；延遲改善尚未成立。每房細粒度監聽數從 2 增為 14，正式方案需以有界訂閱或現有分桶讀取避免監聽成本轉移。

本機執行：先準備專用 demo Emulator 與已核對 Firebase Admin SDK，再使用 `NODE_PATH` 指向測試依賴，設定 `FIRESTORE_EMULATOR_HOST=127.0.0.1:8271` 及 `GCLOUD_PROJECT=demo-bxh-ab-isolation` 執行 `node experiments/ab-business-isolation/emulator.cjs`。設 `BXH_AB_LAB_ORDER=split-first` 可反轉順序。SDK 在此環境有 metadata lookup 警告，未影響本機結果；未連線正式 Firestore。

第三輪為目前量測程式（追加每筆資料及鏡像核對），結果 `evidence/emulator-shared-first-final.json`：30/30 均成功，額外 callback 25→11、文件讀 110→82、已提交寫 60→60、JSON 寫入約 1.39 MB→145 KB；request-to-snapshot P95 6,719→3,438 ms，全部 30 筆均被監聽觀察且先於收據返回。三輪對照中有一輪 P95 退化，不能外推正式延遲。正式 A/B 相容性、實際跨房工作負載、訂閱聚合與完整授權驗收仍需後續審查。
