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

## 第二階段：有界 A/B 聚合監聽

`observer.cjs` 為純離線觀察者生命週期：每次連接綁定一個 room 與 generation，切房、解除監聽及晚到事件忽略；僅把已確認的 synthetic 事件分送 A/B，不提供權限或正式 transport。單一觀察者異常不阻擋同批其他事件。

第三個 Emulator 測試模式 `split-aggregate` 與 `split` 使用同樣合成文件／相同交易；只將每文件監聽改成兩個 scoped query 輸出 source 變更。記錄訂閱數、snapshot callback 數（含初始）、變更文件事件及最終完整 readback。這不是正式 Firestore Rules 或 query/index 驗收，不能直接以此 query 替換現行授權監聽。

第一輪三組測試（shared → split → aggregate）：

| 指標 | shared | split | split-aggregate |
|---|---:|---:|---:|
| 成功操作／監聽觀察 | 30/30 | 30/30 | 30/30 |
| 邏輯訂閱數 | 2 | 14 | 2 |
| Snapshot callback（含初始） | 32 | 44 | 27 |
| 監聽變更文件事件 | 30 | 30 | 30 |
| 額外交易嘗試 | 24 | 10 | 10 |
| 交易文件讀取 | 108 | 80 | 80 |
| 成功文件寫入 | 60 | 60 | 60 |
| commit P95 ms | 7022.25 | 3250.88 | 3289.37 |
| request-to-snapshot P95 ms | 7021.60 | 3250.12 | 3288.95 |
| 整批 ms | 24552.65 | 15348.97 | 15708.45 |

聚合將細粒度監聽 14→2、callback 44→27；文件變更數未減，且與 split 相比 P95 微幅增加。減少訂閱不等於每次讀取計費或正式網路延遲一定變少。目前仍要驗證正式 query 授權、權限撤銷、房間 scope 與 listener 成本；不轉換現有房間。

反向順序第二輪（aggregate → split → shared）：三組皆 30/30 完成、鏡像一致。聚合相較 split：訂閱 14→2、callback 44→26、文件變更仍 30、額外交易嘗試 10→11、commit P95 3276.9→3415.59ms。兩輪相同方向的結果支持聚合減少訂閱與 UI callback 負荷，但沒有證明相較細粒度分流的交易速度提升。所有量測檔保留於 evidence。沒有新增 CI 或發布變更。

## 第三階段：現行來源形狀與 A/B 交接（離線）

新增 `source-adapter.cjs`，使用現行私人 `data` 與公開 `bracketView` 的合成快照，以及既有 bracket signature、公開名單轉換及 V3 roster projector 驗證相容性。不讀取正式房間、不建立寫入授權。V1/V2/V3 必須有一致的版本標記、正取 ID／名稱／報到狀態及名單與 QR 版本；V3 另需來源提供已核實的 canonical formal revision。相同姓名保留個別 ID。備取 shadow 不代表完整報名或待審核清單，不能用來重建正式報名。

僅在來源已確認開始、兩份快照的階段／開始時間／對戰結構一致、有效選手與對戰參照吻合時產出離線交接投影，保留名單、QR、formal、抽籤版本及外部提供的世代。不是正式開賽收據；版本核對也不等於授權驗證。此候選僅涵蓋一般個人單淘汰來源形狀，未涵蓋團體、票券、分桶、完整備取同步或撤銷開賽。B 端實際讀回、晉級、結算契約與完整交接驗證仍待完成。

驗證：離線專項 21/21；既有抽籤、名單同步、V3 roster 與報到確認回歸 132/132；正式前端規格檢查通過。這些為本機結果，不是正式角色／Rules 驗收，也沒有新增性能實測。本目錄仍未接入正式執行入口。

## 第四階段：B 計分、晉級與結算狀態讀回（離線）

盤點一般 `confirmMatchTransaction` 仍更新私人 room JSON、公開 bracketView，另可能寫入 duty log；既有裁判後端 `scoring-core.cjs` 將比分、確認、晉級及名次透過 publicProjection 投影。封存流程 `core.js:performAutoArchive` 區分 ladder、archive、sync-pending、completed；積分已發放不等於封存已成功。

新增 `scoring-readback.cjs`，在已確認的開賽交接候選之後，比對合成私人／公開 readback 的比賽欄位，固定開賽時間、抽籤識別及初始對戰位置，防止跨世代或倒序快照混入。整組匹配後才輸出同批改變的比賽與名次；未變更比賽不再送給 B 觀察者，輸出不含 A 名單、會員資訊、裁判 UID 或逐球日誌。保留來源狀態，不重新計算結果或呼叫結算。公私版本不一致時保持上一份投影。

測試接入現行 publicProjection 的合成來源：V1/V2/V3 初始三場；一場確認加下游晉級只輸出兩場差異；重複內容輸出零場。檢驗不同步的比分／晉級、舊世代、未知參賽者、結算待同步與封存狀態。仍需要外部已確認來源及單調的快照 sequence，目前不是正式事件序列或權限憑證。此階段範圍僅固定對戰結構的個人單淘汰標準賽；動態季軍戰、分桶、團體、多賽制與撤銷開賽尚未整合。僅顯示已有積分／封存狀態，不驗證積分帳本、不提供發放入口。既有公私整份文件輸入未縮小；此階段減少的是 B 投影輸出，而非已量測的 Firestore 讀寫量。

驗證：專項 27/27、既有 scoring/bridge/bracket/backfill 回歸 97/97，前端規格 51/51。此階段沒有重新執行 Emulator 效能測量或正式 Rules 驗收。未變更部署、CI、正式流程或資料。

## 第五階段：結算收據、帳本及分桶封存（離線）

現行一般／正式天梯流程由 `performAutoArchiveState` 分離積分與封存，正式積分呼叫只傳房號（分桶另帶 roomId/epoch），不讓前端重新計算積分。現行 `group-stages/settlement.cjs` 使用 `ladderTransactions/{parentCode}_{uid}`、計畫 settlement 收據及公私房間同一 transaction；既有分桶 `modules/scoring/four-court-archive.cjs` 核對 epoch、完整 bucket vector、賽果與 ranked settlement 收據。不建立第二套結算或帳本。

新增 `settlement-readback.cjs`：
- 分組正式積分：依已確認的合成完整來源核對房間、季別、收據、有效／入帳人數、唯一 ledger、名次與積分差額；僅返回季別及人數摘要，不輸出會員 ID、逐人分數或報名資料。缺少完整帳本或來源不是同一確認快照不可用於判定。
- 分桶：直接重用既有 archive verifier，不重新實作封存契約；一般／ranked 結算回讀都保留既有版本與收據門檻。
- 重複呼叫只讀回相同結果；不發放積分、不觸發重試、不確認正式帳本。既有 completion-flow mock 測試另驗證積分成功但封存失敗的重試只入帳一次。這不等同正式 callable 交易競爭實測。

專項 32/32；一般賽事完成、天梯公式／入口、分組 core、分桶封存與收據既有回歸 40/40；前端規格 51/51。分組 coordinator 完整整合測試需要指定 demo-bxh-group-stages 與 loopback Firestore Emulator 8199，初次未設定環境即由測試 guard 停止，未連線預設／正式專案；本階段尚未執行該整合測試。一般 ranked 實際後端逐筆 ledger 及 TEST-S1 帳本未納入此 adapter，沒有宣稱全賽制／全帳本完成。下一階段以完整賽事生命週期、重連、跨房併行及既有分桶整合為驗收門檻。無正式資料、Rules、CI、部署變更。

## 第六階段：完整生命週期離線串接

新增 `lifecycle.test.cjs`：V1/V2/V3 各建立兩個合成房間，A 房 128 筆報到事件與 B 房 128 人／127 場個人單淘汰確認事件交錯。利用現行 publicProjection、名單與開賽 adapter、觀察者 generation、B readback adapter 核對完整流程。測試結果各版本皆為 128 位有效參賽者、127 場結果、253 筆實際改變的對戰列；重複事件、跨房晚到事件、斷線後舊 generation、鏡像不同步事件均不套用，B 房 A 名單凍結。先收到 sync-pending，再收到合成已確認封存來源；不是正式計分或積分結算壓測。

每個版本 127 次對戰確認，合成 private JSON 共 4,054,161 bytes，B delta event JSON（含事件 metadata 及名次變化）共 59,216 bytes，約 98.5% 減少。範圍不含初始化、監聽重新載入及結算訊息，仍需完整來源快照作輸入；只代表這組 fixture 的投影輸出大小，不是 Firestore 讀寫、傳輸量、延遲或費用的實際降低。

本機專項 35/35，合併既有名單、QR、計分、抽籤、結算及分桶封存相關回歸 209/209，前端規格 51/51。完整分組 coordinator 整合仍未驗收。

### 正式發布前尚未滿足的條件

- 必須核對目前正式 main 與候選基準之間的變動、所有實際寫入者，以及既有 R2/分桶/撤銷開賽的交互影響。
- 實際 A/B 儲存／同步服務尚未串入現行授權入口，也沒有定義正式 migration、回復或版本 fencing；不能將目前 adapter 視為 production-ready。
- 正式 QR-only revision、V3 formal revision、備取完整資料及多來源不一致的恢復策略；實際重連必須有一致的讀回版本，不可由前端自行生成 confirmed 或 sequence。
- 完整團體、季軍戰、雙淘汰、積分帳本（一般及 TEST-S1）、分桶與撤銷開賽；正式角色與資料範圍驗收維持原政策。
- 需正式唯讀監測或經另行授權的隔離 staging 確認真實負載與延遲，不以合成結果推論 87 筆事故原因，也不以 #939 代替 #937 授權修復。

### 擴大本機 Firestore 壓力測量（80 筆／模型）

使用同一 loopback demo Emulator v1.19.8 與 Admin SDK；新增 `BXH_AB_LAB_SIZE=expanded`，32 筆 A 報到及 48 筆 B 計分交錯、每波 6 筆並行，順序 shared → split → aggregate。維持原 30 筆預設。原始數據 `evidence/emulator-expanded-shared-first.json`。

| 指標 | shared | split | aggregate |
|---|---:|---:|---:|
| 成功／監聽確認 | 80/80 | 80/80 | 80/80 |
| 額外 callback 嘗試 | 57 | 29 | 28 |
| 交易文件讀取 | 274 | 218 | 216 |
| 提交文件寫入 | 160 | 160 | 160 |
| JSON payload 讀取 bytes | 6,369,652 | 628,712 | 628,998 |
| JSON payload 寫入 bytes | 3,721,290 | 398,120 | 398,118 |
| 訂閱數 | 2 | 34 | 2 |
| Snapshot callback（含初始） | 82 | 114 | 69 |
| 觀察文件變更 | 80 | 80 | 80 |
| Commit P95 ms | 3615.13 | 3446.80 | 3310.17 |
| Request-to-observation P95 ms | 3614.69 | 3446.39 | 3310.00 |
| 整批 ms | 53376.62 | 44130.72 | 44386.30 |

3 組全數成功且鏡像一致；aggregate 相較 shared 額外重試下降約 51%、讀取次數下降 21%、JSON 寫入量下降 89%、commit P95 下降約 8%，整批用時下降約 17%。相較 split 訂閱 34→2，但整批略慢。這是單次擴大量測，過往反向順序有 P95 退化；仍不能確認正式延遲或正式交易競爭改善。Emulator 內有 transaction lock timeout 並成功重試；SDK metadata lookup 警告未影響本機結果。未接觸正式 Firestore 或更改 Rules。容量與實際交易內容、資料安全及部署驗收仍未完成。

本階段補上 B 封存後變更的離線拒絕測試：同一已封存 projection 不接受不同賽果；正式更正必須沿用另案契約。遠端 main 唯讀核對仍是候選基準 2b37aa3；本 PR 變更限 experiments/ab-business-isolation。

## 第七階段（第一輪）：版本一致性與發布前門檻

實際 `qr-checkin/backend/qr-checkin-fence.cjs` 的既有 full-state fence 會獨立增加 QR revision，且保留既有報到欄位；V3 `summary-sync.cjs` 的 canonical formal revision 則獨立於 runtime roster。原候選只比較 roster revision，可能漏掉 QR-only 更新。

新增離線 `roster-recovery.cjs`，由已確認的公私讀回比對四個版本：roster、QR、formal、onsite waitlist runtime。任何分量倒退、版本完全相同但資料不同、來源版型遷移均保留上一份投影；相同內容與版本視為重複，不因名單排列改變而重送。開始交接採已檢視版本與已確認開始讀回一致的保守候選，凍結 A 端；不產生開賽憑證、不修改正式寫入或 Rules。

**新發現的整合門檻：** 既有 QR full-state fence 在確認開賽本身也可能增加 QR revision，即使名單沒有變。新增測試確認離線候選不可把這種增量推斷成正式開始收據。正式接線必須有既有可信交易結果所提供的前後版本關聯，辨別正常 fence 推進與真的名單衝突，不能將目前保守 readback comparator 直接作為現場開賽攔截器。無版本的 legacy 來源、完整備取、跨版本遷移與正式重連仍需正式契約；不假定前端 sequence 是權威。

驗證：專項 42/42；既有 roster/QR fence/V3/bracket 回歸 139/139；前端 51/51。遠端 main 仍為 2b37aa3（唯讀核對）。本輪沒有重新量測性能。

### 發布評估：目前不建議正式合併部署為運作功能

| 門檻 | 現況 |
|---|---|
| 合成流程與本機量測 | 有完整記錄；不代表正式延遲保證 |
| 條件與版本契約 | QR/formal/waitlist 分量離線對照；開始交易的前後版本確認仍需接線 |
| 實際寫入者及作用域 | 舊、新入口與分桶需完整盤點；候選未替代任何 writer |
| 角色／Rules | 現有政策不變；需隔離環境實際授權回歸 |
| 資料遷移、恢復及舊版本 | 尚未建立正式遷移，禁止自行轉換現有房間 |
| 其他賽制、結算、撤銷開賽 | 未完成完整整合與相容驗收 |
| 發布 | 不合併、不部署、不新增 CI |

建議下一個可逆整合切面：先將 A/B 投影作為隔離的唯讀 shadow 與原本資料進行逐筆對照，在有既有授權的測試來源驗證完整讀回邊界，不改主畫面及正式儲存，再依一致性及性能結果決定是否推進真正的資料寫入隔離。不得將 shadow 當權威資料或以它取代正常授權。

### 第七階段（第二輪）：唯讀 shadow 平行比對

`shadow-compare.cjs` 接受已確認合成快照及獨立 reference view，並以現有 roster-recovery/scoring-readback 在記憶體中比較。輸出僅 matched/divergent/unavailable 與原因類別／計數；不輸出人員名單、私有資料、逐場資料或原始例外。不修改來源，不影響原本 read/write 或畫面，不新增 production listener。

測試從目前 checkout 載入實際 `core.js:tournamentEligiblePlayers/eligiblePlayers`、`cloud-runtime.js:buildPublicMirrorFields/computeTournamentPhase`，以及 referee `publicProjection`。僅與比較無關的 event-info formatter 模擬為空物件；未載入整個前端、未呼叫交易或驗證正式 Rules。
- V1/V2/V3 各 6 筆合成 source：初始名單、報到更新、開賽、比分、完成及結算待同步、封存；18/18 matched。
- 注入公私名單不同步：unavailable，下一份一致讀回恢復 matched，原輸入不變。
- 使用實際 QR fence 推進開賽版本：原 source phase 為 live，shadow 仍回報 review-required；具體證明目前候選尚未支援正式開始交易的前後版本確認契約，不影響原開賽。
- 人工 reference 差異、跨房來源與 reference 例外各獨立分類，不隱藏為 matched。未執行完整歷史賽制、帳本、裁判 UI、真正讀寫及正式監聽。

本輪專項 48/48；既有 roster、QR、V3、抽籤、裁判及 completion-flow 回歸 182/182；前端規格 51/51。沒有新的性能量測。下一步應優先核對既有正式開賽確認結果實際包含的前後版本，再以離線同一來源交易的回讀契約完善 shadow，而不是對前端備註或權限拒絕增加放行條件。發布評估維持未就緒。

### 第七階段（第三輪）：開賽版本與交易回覆診斷

核對本 repo 現行實作：
- 一般 `cloud-runtime.js:pushUpdate` 在 transaction 內更新 QR/onsite fence 與公私資料。一般開賽回覆為布林成功，不是完整前後版本收據。既有 bracketCommit 的特定回覆含 committed data/publicData，不可與一般開賽回覆混用。
- `registration-flow-v2/backend/lifecycle.cjs` 的 start transaction 會一併寫入私房、公開鏡像、既有 operation log；start result 是 ok、startedAt、drawId，沒有完整 pre/post vector。現行 `bracket-commit.js:createServer` 另做成對回讀核對，不以 callable 成功單獨視為畫面確認。
- 前端 server lifecycle 依既有啟用範圍選路，不是單憑 V1/V2/V3 報名標記自動選路。未核實正式啟用清單或改變任何路由。

新增離線 `start-observation.cjs`：只對既有已確認來源做前後診斷，區分內容異動、版本倒退、QR fence 相符的增量、其他版本異動、回覆不一致。即使名單完全相同且 QR 正常推進、回覆 drawId/startedAt 相符，仍標記 versionBinding: unavailable，不推斷原子交易關聯、不產生開賽收據、不提供任何放行決策。保守 roster-recovery.start 與既有 shadow 未改為接受該增量；正式接線仍需可信來源提供版本證據。

5 組新測試使用現有 QR fence 與 publicProjection、合成 receipt 形狀；不是實際 callable、正式交易或授權驗證。專項 53/53，既有抽籤、恢復、名單、V3 與 QR 回歸 157/157，前端 51/51。無新性能量測。正式發布仍未就緒，下一步先明確定義只供觀察的交易結果版本資訊以及來源一致性驗收，另行評估實際後端整合；保留原權限、Rules 及回復路由。

### 第七階段（第四輪）：實際 V2 來源整合驗證

新增 `start-readback-emulator.cjs`：僅能在專用 loopback demo project 執行，使用兩位合成參賽者與原有正常 V2 管理員流程，直接呼叫既有 draw/start handler，經本機 Firestore transaction 實際讀回前後公私資料，不改來源函式或規則。測試結果見 `evidence/start-readback-emulator.json`：
- 抽籤成功，開賽成功，公私 phase 均 live。
- QR revision 2→3，名單、formal、waitlist 等比較分量沒有異動。
- 實際 start result keys = drawId、ok、startedAt。
- 觀察分類 consistent-with-qr-fence；receiptObserved=true；versionBinding=unavailable。
這次證明正常版本推進確實發生在既有開賽 transaction，而不只是手工合成 fence，仍不表示正式工作人員權限已修復。使用 Admin SDK 與合成管理員，未測正式 Security Rules 或 App Check。此輪只覆蓋公私 root 都標記 V2 的一般個人單淘汰合成來源；現有 start-320 fixture 也顯示 public root 並非每種來源都帶 queue marker，完整實際來源相容性仍需補驗，不自行推斷缺少的 marker。

觀察契約（設計要求，未接入 production）：任何正式整合須由原本已授權的交易執行者在交易完成後提供關聯性的前後資料版本觀察資訊。觀察內容僅限操作關聯、房間／世代關聯、名單/QR/formal/waitlist 版本差異與既有成功回覆；只有實際成功交易才能提供，不能由客戶端自填或由 shadow 生成。既有結果回覆及錯誤行為不變，診斷故障不得改變主要操作結果；回讀不同步保留未確認狀態。不可將診斷結果用作開賽授權或取代正常安全檢查。若來源不提供該資訊，維持 unavailable。

執行方式：使用 Firestore Emulator 1.19.8、Firebase Admin SDK 13.10.0，loopback 127.0.0.1:8274，project demo-bxh-ab-start-readback；專用新空白 lab，設定 `GCLOUD_PROJECT` 與 `FIRESTORE_EMULATOR_HOST` 後跑本腳本。SDK metadata 警告不影響本機結果。

本輪專項 53/53，再跑既有回歸 157/157、前端 51/51，另實際本機來源整合一次成功。無正式部署、CI、安全規則或權限變更。尚未建立正式交易遙測接線或 A/B 寫入分流。

## 第八階段（第一輪）：實際分流投影儲存候選（僅本機）

新增 `materialized-lab.cjs`，僅能對專用 loopback demo project 執行。使用上一階段的 projection／start adapter／scoring readback 輸出，寫入獨立的合成 lab collection，而非原正式房間。A 與 B 各自有 scoped cursor 及逐筆 participant/match rows；每次更新以單一 transaction 提交該 lane 的變更列及 cursor，無需讀或寫另一 lane。維持原始來源 (whole-room snapshot) 不變；此實驗是衍生投影儲存，不是切換正式權威資料。

實際本機 Firestore Emulator 1.19.8：A 房 32 筆報到、B 房 4 次計分 + 確認結果 + 封存共 6 次更新，前 4 次與 A 同時交錯。結束後所有資料讀回一致。另測一次重播與一次缺號：重播無寫入、缺號交易拒絕且 cursor 保留，收到後續完整版本才能繼續。靜止後重新讀取 scoped 資料可以重建 A/B 顯示，不是完整線上斷線重連實測。證據 `evidence/materialized-lab.json`。

| 指標 | 本機實測 |
|---|---:|
| A/B 正常更新 | 32/32、6/6 |
| 工作階段 transaction cursor 讀取 | 40 |
| 工作階段安排的文件寫入 | 75 |
| 序列化讀取 bytes | 3058 |
| 序列化寫入 bytes | 5924 |
| 重播避免寫入 | 1 |
| 缺號保留舊 cursor | 通過 |

讀寫計數為 transaction callback 內的讀取／安排寫入，包含一次重播與一次缺號讀取，不含初始化與結束讀回；不是 Firestore 帳單或網路量。每 lane 的單一 cursor 仍可能是同房熱點；本輪無對照性能測量、無正式寫入者整合。相較前期模擬的新增價值是將實際投影輸出寫入本機交易並驗證持久化。正式整合必須補齊來源事件可信度、版本關聯、嚴格作用域、重播與內容一致性、監聽恢復、遷移與安全驗收；不可把 lab cursor 當正式收據。使用專用空白 Firestore Emulator localhost 8275，`GCLOUD_PROJECT=demo-bxh-ab-materialized` 與 `FIRESTORE_EMULATOR_HOST=127.0.0.1:8275` 執行。無正式寫入、規則修改、CI 或部署。

本輪專項 53/53、既有功能回歸 209/209、前端 51/51，另本機持久化 lab 成功。

### 第八階段（第二輪）：同房 cursor 競爭與監聽重連

新增 `cursor-lab.cjs`：僅專用 demo Emulator，單一合成房間的 A 階段 16 筆獨立報到列、B 階段 12 筆獨立計分列，每波 4 個並行交易。A、B 分別測試，不在同一房仍報到時同時開賽。比較每個更新額外讀寫同一 lane cursor（含總數）與只更新獨立 row 的模型；後者沒有全域 cursor／原子總數，**不是等價的完整業務契約**，只用於識別熱點與區分可獨立／需要整體一致性的事件。跨場晉級、容量、抽籤、結算不在此模型。

兩輪皆成功，順序反轉以減輕先後影響。原始資料 `evidence/cursor-shared-first.json`、`evidence/cursor-scoped-first.json`。

| 指標 | 第一輪 shared → independent | 反向輪 shared → independent |
|---|---:|---:|
| 正常操作成功 | 28→28 | 28→28 |
| 額外交易 callback（扣除 28 正常及 2 重播） | 26→0 | 25→0 |
| 交易 callback 文件讀取 | 112→30 | 110→30 |
| callback 安排文件寫入 | 108→28 | 106→28 |
| Commit P95 ms | 6632.29→19.26 | 3507.03→40.61 |

每組 A、B 在第一次 4 筆更新後解除 listener，再完成剩餘更新，重新訂閱實際 Firestore query，分別恢復 12 與 8 筆期間未觀察的列；最終全部一致，兩個重播無新增寫入。此為解除與重新訂閱而非真實網路故障，未觀察到晚到 callback，且不保證重連期間每個中間事件都重播。query 讀取與初始化未計入 transaction 指標。第一輪同機亦執行一般回歸測試，延遲數字不能視為受控生產基準；第二輪結果方向一致。SDK metadata lookup 警告不影響測試。

結論：合成獨立 row 用途，共用 cursor 是顯著競爭點；建議保留獨立操作逐筆更新，只在需要一致性時使用既有正式交易與經確認的完整來源。不能移除名單容量、進位、結算等原子約束，也不能直接套用本 lab 的 cursor 模型到正式 Rules。需要後續實際合法來源、版本與聚合契約以及正式角色驗收。

執行：專用空白 Firestore Emulator 1.19.8、loopback 8276、demo-bxh-ab-cursors、既有 Admin SDK；設定 `GCLOUD_PROJECT=demo-bxh-ab-cursors FIRESTORE_EMULATOR_HOST=127.0.0.1:8276` 後執行 `node experiments/ab-business-isolation/cursor-lab.cjs`，`BXH_AB_CURSOR_ORDER=scoped-first` 可反轉。專項 53/53、既有回歸 209/209、前端 51/51；沒有正式讀寫、Rules、CI 或部署。

### 第八階段（第三輪）：正式接線邊界與發布設計

新增 [整合與發布門檻](INTEGRATION-PLAN.md)，逐項核對現行來源、既有分桶能力與可逆試點／回復範圍。新增 `integration-boundary.test.cjs`，載入原有 `readBracketFromServer` 函式，在合成 snapshot transport 上驗證成功讀回仍只有 ok/data/publicData（root-only 版本資訊缺失），失敗不產生任何可用來源。這是實際 source 形狀驗證，不是正式角色、Firestore Rules 或新傳輸驗收。專項 55/55、既有回歸 209/209、前端 51/51。

決策：B 優先重用現有分桶架構，不新增平行權威；A 保留正式名單管理與原子一致性。先完成既有授權讀回的 shadow 觀察接線，再做有界試點。無正式寫入、權限、規則、CI 或部署變更，正式發布仍 NO-GO。

### 第八階段（第四輪）：既有讀回入口的第一個接線候選

本輪首次在實際 frontend source `modules/cloud/cloud-runtime.js` 修改一個窄範圍接線（仍在 #939 未合併分支）。`AB_READBACK_OBSERVATION_ENABLED=false` 固定關閉；沒有新 UI、遠端開關、全域 raw snapshot hook、資料傳輸或 Firebase 寫入。觀察只在原本 `readBracketFromServer` 公私讀回成功後可執行，僅輸出固定版本欄位的 matched/mismatch/missing/partial/invalid 及 phase 比對類別，不含 UID、房號、姓名、revision 數值、文件或例外。原成功回覆仍為 ok/data/publicData，原錯誤行為不變。觀察本身為診斷，不提供開賽、計分或授權判定。實際完整 shadow、交易關聯及分流權威寫入仍未接線。

`integration-boundary.test.cjs` 直接執行真實源碼切片，測試預設關閉、隔離 harness 啟用、分類輸出、無額外讀取、相同回覆、讀回失敗與 logger 例外不改變結果。專項 57/57，既有回歸 209/209，前端 51/51。未改 index cache key（不是發布）、未新增 CI、未部署、未修改 Rules 或正式資料。啟用／部署須另行授權且完整驗收；不能直接翻轉 flag 作為正式測試。

### 第八階段（第五輪）：實際讀回中的 A/B 內容觀察

在既有預設關閉的 `observeAbReadback` 內加入一般個人單淘汰的公私投影內容比較：正取 ID/名稱/報到狀態、對戰位置/參賽者、比分/勝負/狀態，以及既有名次/封存摘要。名單順序不同不構成差異，重複或缺失 ID 不可標成一致。固定類別輸出，仍不保留或輸出姓名、UID、房號、完整資料或逐場比分；沒有額外讀寫。

既有 scoreStorage 或 scoreBucketProjection 來源不使用一般 root matches 比對（可能是過期快照），標示 existing-bucket 並保留原有分桶機制。團體、多賽制、季軍、附魔及 ticket 不進一般內容比較。此為範圍辨識，不是新路由、授權或分桶遷移。此步只核對所列欄位，不能視為完整名單/帳本或一致性驗收；完整正式 projection 接線、權威寫入與部署仍待完成。

實際 cloud-runtime 函式切片測試：同名獨立識別、異動分類、分桶來源排除、無效 ID、原回覆與讀取次數不變。專項 60/60，既有回歸 209/209，前端 51/51。預設旗標仍 false；未啟用、未部署、未新增 CI、未修改正式 Rules 或資料。

### 第九階段（第一輪）：現行實際 A/B writer 並行及名單鏡像修正候選

新增 `real-writers-lab.cjs`，沿用現有 QR checkin handler 與四台分桶 scoring handler，兩間合成房同時運作，在專用 demo Emulator 內執行 8 筆合法人工報到與 8 筆逐筆加分/撤回。沒有改 routing、原權限、App Check 或 Rules。前後證據分存 `evidence/real-writers-baseline.json` 和 `evidence/real-writers-fixed.json`。

實際基準發現：QR writer 更新公私名單內容及 QR revision 均成功，但 private registrationRosterRevision=8、公 mirror registrationRosterRevision=0。此為目前 checkout 的可重現正常資料一致性問題，**不是已確認 #937 授權拒絕根因或正式環境實測**。修正候選只在 `qr-checkin/backend/firebase-callable.cjs` 的既有報到 transaction 同步公開名單的 registrationRosterRevision，未改任何檢查、授權、交易讀寫範圍或其他回覆；修正後 8/8、8/8 公私版本一致。新增既有 QR concurrent scan regression assert。

既有 B 分桶逐筆計分在兩輪皆不修改私房根或公開文件；各 8 筆收據與稽核都保留，後續公開投影追上。A 仍需公私房根同交易更新；尚未改為獨立列權威。交易 callback 額外嘗試基準 A 6、B 4；修正後 A 6、B 3；此單欄位修正不是性能優化，兩輪延遲不推論效能因果。測試使用 Admin SDK 及合成正常身分，未驗證正式 Rules 或 App Check 原生服務。

本輪測試：A/B 專項 60/60，既有功能回歸（含 QR core、guard）257/257，前端規格 51/51；完整 QR Firestore Emulator 47/47，包括新增版本一致性斷言；實際 A/B writer lab 基準與修正後各 16/16 成功。使用既有 demo-bxh-four-court-buckets/8188（A/B lab），demo-qr-checkin/8091（QR suite），不接正式專案。修正留在 #939，未合併、未發布、未新增 CI；正式發布必須核對真正 Functions 來源/revision 及安全、版本相容性。下一步 A 的獨立資料儲存契約仍需保留現有權威與原子約束；B 優先沿用現有分桶，不新增 writer。

### 第九階段（第二輪）：既有報到收據與最小 A 投影

新增 `attendance-readback.cjs`，純離線、輸入由呼叫端另行取得的同來源完整 current roster + checkinReceipts；使用既有 player ID／receipt document identity，比對目前參賽者狀態。摘要只含人數與原因，未確認（含 legacy 無收據）、收據差異、已移除參賽者歷史收據明確區分；不能將收據清單當成報名名單或將缺少收據視為未報到。最小記憶體投影只有 id、已確認 receipt checkedIn、coverage；未知狀態為 null，有衝突不輸出可用列。不是權威抽籤池、不新增存取權限、不設置正式 reader/writer。

現有 A/B writer lab 追加靜止後讀回既有 checkinReceipts，實際本機 Emulator 報到 8/8、收據 8/8、名單比對 8/8 一致；私人與公開 roster/QR revisions 各 8，B 8/8 計分仍不改私房及公開根，並追上公開投影。證據 `evidence/attendance-readback-lab.json`；此額外 receipt query 僅實驗事後驗證，不加入正式網路路徑，不代表正式讀取成本下降。現行 writer 仍更新完整 root，分流實際寫入權威尚未完成。正式資料讀回須有一致快照、穩定參賽者生命週期及原授權，不能從不完整／不同時間的 source 確認。專項 66/66、既有回歸 257/257、前端 51/51。無正式環境變更、新 CI 或部署。

### 第九階段（第三輪）：獨立報到列與整體確認成本

新增 `attendance-materialization-lab.cjs`，固定專用 loopback demo Emulator，不呼叫正式 checkin handler 或建立新授權。比較合成公私整份投影與公私獨立最小列兩種持久化模型。相同 32 位合成選手、32 筆報到與 8 筆取消報到，每波 4 筆並行，另重播一筆不寫入；每次兩文件 atomic 投影、分別維持每人版本。完成後在靜止狀態讀回全域範圍、公私資料與獨立已知合成來源核對；最後 24 位 checkedIn 一致。這不是可用來開賽的正式抽籤池。

實測證據 `evidence/attendance-materialization-lab.json`（Firestore Emulator 1.19.8，demo-bxh-ab-attendance/8277，whole→scoped）：

| 指標 | 整份文件 | 獨立列 |
|---|---:|---:|
| 正常操作 | 40/40 | 40/40 |
| 額外 transaction callback（不含一次重播） | 30 | 0 |
| 工作階段文件讀取 | 142 | 82 |
| callback 安排寫入 | 140 | 80 |
| JSON payload 讀取 bytes | 1,977,662 | 3,472 |
| JSON payload 安排寫入 bytes | 1,949,736 | 3,340 |
| Commit P95 ms | 3472.82 | 25.17 |
| 整體確認文件讀取 | 2 | 64 |
| 整體確認 JSON bytes | 27,842 | 2,684 |
| 整體確認 ms | 49.49 | 10.39 |

工作階段統計含重播讀取、不含初始化與確認；寫入計數為 callback 安排寫入（含失敗重試），成功文件寫入兩組各 80。payload 是合成資料 JSON，whole 私有玩家包含人工 synthetic profile，非正式資料量或帳單。單輪延遲不能外推。獨立列模型省去每次大型資料重送，但整體確認讀取文件數由 2 增至 64，需要在正式設計衡量確認頻率與既有原子一致性成本；尚未處理真實併發名單變更、授權、稽核/收據與跨來源版本關聯。原 checkin 權威未替換。

本輪專項 66/66、既有功能回歸 257/257、前端 51/51，Emulator 兩組 80/80；未部署、未新增 CI、未改正式權限或資料。執行方式：專用空白 loopback Firestore，`GCLOUD_PROJECT=demo-bxh-ab-attendance FIRESTORE_EMULATOR_HOST=127.0.0.1:8277` 後，以既有 Admin SDK 執行 lab。正式整合下一關是現行合法 writer 的完整一致性契約，不將本 lab 的 projection 當正式來源。

### 第九階段（第四輪）：名單確認的版本與收據一致性觀察

新增 `confirmation-observation.cjs`：僅比較兩份由既有可信來源取得的合成 readback，不產生開賽或授權結果。核對公私名單、QR/formal/roster/waitlist 版本與現有收據，分開統計新增、移除、正備取狀態、報到、姓名、報到需求異動；相同版本內容異動、版本倒退、phase 變化和來源不完整皆不默認成一致。只有人數、欄位類別及 coverage 的診斷輸出，不傳個資。V3 hold 等全量權威仍需既有來源；不以 runtime waitlist shadow 當完整報名資料。

既有 `real-writers-lab.cjs` 新增本機唯讀 transaction（paired roots + receipt query），使每次觀察使用同一讀取快照。正常實際 QR handler 完成八筆報到，前後觀察 0→8、attendance=8；再使唯讀觀察與正常取消報到交易同時發起，本輪觀察得到完整舊狀態 8（沒有混合資料），取消完成後重新讀回 7 且 attendance=1。符合 read-only snapshot 不是鎖定未來開賽的證據：必須在實際既有業務交易核對最新來源，不得用舊觀察決定開賽。正備取變動、版本倒退及 phase 變化是合成單元測試，未執行實際 promotion/start 併行。

證據 `evidence/confirmation-review-lab.json`；8/8 A、8/8 B 及一次取消報到成功，B 既有根文件未變、後續公開追上。唯讀觀察及取消報到不計入 A/B 工作負載指標；沒有性能因果推論。專項 71/71、既有回歸 257/257、前端 51/51。尚未將這個 read-only transaction 接入正式路徑（它增加 receipt query，需評估成本及原授權）；不改正式資料、Rules、CI 或部署。

## BXH-648T5M 基準後第一輪：共用同步重試排程

依 S-Check 時間線及 Cloud Audit Logs（見 evidence/production-baseline-20261202.md），既有 core.js 發現 15 秒 queueCloudSyncRetry：尚未完成的 async tick 可能與下一次 tick 重疊，重複排入 whole-room write；一般 retry 回覆為 definitive permission failure 時原 interval 亦未停止。這是原始碼可核對的改善點，不等於已確認 23:44–23:49 的正式拒絕必定由此 timer 造成。

本輪候選修改 core.js：單一 timer 同時只執行一個 retry；綁定既有 room/登入 context，延遲排程不再執行其他 context 的工作；一般同步明確授權拒絕時停止自動 timer、保留 pending 與人工恢復，原本暫時性錯誤與封存待同步路徑仍保留。沒有修改任何授權條件、Rules、後端 API 或資料。不能把此候選視為 #937 修復。封存路徑本身的錯誤分類、實際 S1 送分 504、抽籤交易競爭及正式 15 秒來源仍需分開核實。

新 cloud-retry.test.cjs 使用實際函式切片測試重疊、拒絕停止、暫時性及封存恢復、context 變化；專項 75/75，既有 community quick registration、bracket commit、completion flow 257/257，前端規格 51/51。無正式發布、CI、資產 cache key 或正式資料變更。

### BXH-648T5M 基準後第二輪：P0 抽籤與裁判送分、P1 整合回歸

P0-A：現行 bracket retry 已有提交單次、in-flight write 等待、交易成功回覆及未知結果 readback 的機制。本輪只消除同一輪 stale/conflict 診斷的重複讀：已成功取得的當輪 readback 可用於差異顯示；發起後續 write 前清除該診斷快照，沒有可用讀回時仍沿用原 fresh read。交易安全檢查、寫入判定、重試規則及名單差異不變；既有 QR 名單衝突測試確認只做原 3 次成對回讀，不再增加第 4 次診斷回讀（少 2 次文件讀取）。未修改正式抽籤交易本身。

P0-B：既有 S1 UI 每 match 有 in-flight guard 和 station permission/upload UI，本輪於 command busy set 加上同房同帳號同裁判台 guard，避免不同 match 的命令重疊；其他台仍可並行。現有 operationId、提交回覆、timeout 未確認狀態、joinRoom 回讀均不變，不將逾時視為未提交、不自動再送分。此改善未證實可消除正式 504，仍需實際服務時間與 receipt correlation。
P1：前一版背景重試改動與本次前端一起回歸，未新增正式寫入或權限。專項 75/75、community quick registration/bracket/referee upload/recovery/completion 回歸 279/279、前端 51/51。未部署、未新增 CI；未核實正式 504 或週期性拒絕來源。

### BXH-648T5M 基準後第三輪：逾時讀回與權威比分恢復

P0-A：V2 server draw/start 確認最多三次 readPair；UI 逾時不會取消底層讀取。本輪將同一輪確認內未完成的讀取共用，避免短時間啟動多份相同讀回；完成或失敗後才允許下一次 fresh read，新的交易確認輪不共用舊讀回。原先配對、房間、receipt、開賽時間與錯誤判定保持不變。合成 timeout 測試確認 3 個等待窗口只有 1 個 read、1 次 send，結果保持未確認（不把遲到回覆當完成）。

P0-B：現行裁判命令失敗回讀改用既有 joinRoom serverOnly 選項，不用可能回到本機 cache 的一般讀回；分桶路徑利用既有 server-only root read，不需先取得普通 root 再讀一次確認。沒有新增重送比分，也沒有修改成功回覆、操作 ID、權限或後端交易。測試確認逾時仍為未確認且只送一次命令。未證明正式 HTTP 504 根因解決，正式 S1 服務延遲仍需核對。

專項 75/75，既有 community quick registration/bracket/referee upload/recovery/completion 回歸 281/281，前端 51/51。未部署、未新增 CI、未改正式資料或安全檢查。

### BXH-648T5M 基準後第四輪：實際後端讀取盤點與批次讀取候選

P0-A：以 30 位合成線上已報到選手執行原 V2 draw/start handler 本機 Firestore Emulator（原 2 人 lab 擴充），計量每次交易的 document snapshots 和 query calls。抽籤及開賽各 1 次 transaction callback、35 個文件結果、2 次 query calls，皆成功；35 為 5 個既有根／控制／收據等 snapshot 結果加 30 個確認報名結果，空 query 計作 query call 而非文件結果，非計費數。兩次現行交易均有完整核對，不為效能移除必要讀取。證據 evidence/start-readback-30-emulator.json。與 BXH-648T5M 同參賽人數，但不是正式賽事重播、未驗證該房實際 V2 選路或權限。無結論關於正式交易延遲。

P0-B：legacy S1 scoring-service.cjs 的 5 個必要 snapshot 讀取改在 SDK 支援時使用同一 getAll 批次（不支援維持原讀取行為）；原本授權、mirror、receipt、狀態及寫入都不變。既有 diagnostics fixture 比對兩種讀取方式的結果及 staged writes 相同，5 次單獨 SDK get→1 次 getAll、文件數仍為 5；重播不重複寫。完整 referee-seats/firestore.test.cjs 在專用 demo Emulator 8278 通過 6/6。未做受控端到端延遲比較，不宣稱計費或 HTTP 504 已改善。此路徑仍更新完整 root/mirror，需正式計分儲存模式與服務日誌再評估分桶適用性。

本輪專項 75/75、既有前端及 scoring/diagnostics/partner 回歸 349/349、前端 51/51、S1 Emulator 6/6、30 人 V2 抽籤及開始各成功一次。無正式資料、Rules、CI 或部署變更。

### BXH-648T5M 基準後第五輪：既有 writer 的大型文件寫入量

擴充 `real-writers-lab.cjs`，在同一專用 demo Emulator 比較正常 legacy 計分與既有分桶計分。兩輪各以兩個獨立合成房，A 8 筆人工報到（每波 4）、B 四台各加分/撤回一次（8 筆），使用現有 handler 與相同 fixture 規格。既有角色、安全檢查、收據、稽核、版本及公開結果驗證不變。透過 transaction wrapper 量測 staged root/other write 次數與 JSON bytes（含重試、不含 initialization、事後核對及 bucket 公開追趕）。證據 evidence/write-footprint-legacy.json、write-footprint-bucket.json。

| 指標 | Legacy 輪 A | Bucket 輪 A | Legacy B | Bucket B |
|---|---:|---:|---:|---:|
| 成功操作 | 8 | 8 | 8 | 8 |
| 額外 callback | 7 | 6 | 3 | 3 |
| root staged writes | 30 | 28 | 22 | 0 |
| root JSON bytes | 28570 | 26900 | 103093 | 0 |
| other staged writes | 45 | 42 | 22 | 33 |
| other JSON bytes | 10185 | 9506 | 3054 | 22563 |
| P95 ms | 3524.32 | 3538.78 | 3360.99 | 3361.58 |

B 既有分桶把逐筆送分的 root 寫入降為零；其他寫入包括桶及既有收據、稽核，合計 JSON 106147→22563 bytes（約 79% 減少），但不含後續公開追趕，不能當完整帳單或正式效能。兩輪 B 只有一桶，仍有共同桶競爭；此次 P95 幾乎相同，沒有證明延遲下降。A 原 QR writer 實際每筆成功仍有兩個 root 更新與三個收據/稽核/操作寫入，不能把先前獨立投影 lab 的寫入成本當已實作正式 writer。這些是原業務 handler 在合成資料上的量測，沒有改變正式 writer，沒有將已有 marker 的房間轉換為 legacy。

專項 75/75，相關 QR、裁判、分桶、抽籤與結算回歸 215/215，前端規格 51/51。下一關是確認正式 BXH-648T5M 的計分模式與實際服務時間，避免重複建立既有 B 桶；A 需完整原子一致性與資料權威切換方案，不能直接刪除必要 root writes。未部署、未新增 CI、未修改正式環境。
