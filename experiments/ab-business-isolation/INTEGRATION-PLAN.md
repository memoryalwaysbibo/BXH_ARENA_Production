# A/B 整合候選與發布門檻

基準 main 2b37aa3。PR #939 為隔離實驗，不是正式 A/B 寫入發布。目的為使用既有 Firestore 降低大型文件讀寫、避免獨立操作的競爭。#937 正式授權異常獨立追蹤；撤銷開賽與賽果重製另案。

## 1. 現行來源與整合切面

| 範圍 | 原始碼來源 | 正式整合要求 |
|---|---|---|
| V1 名單、手動更新、同步 | `modules/main-app/core.js:syncLatestOnlineRosterBeforeLock/startAdminRosterWatch`；`modules/cloud/cloud-runtime.js:pushUpdate` | 保留現行名單及版本權威；先減少無關投影，不直接替換寫入 |
| QR/人工報到 | `qr-checkin/backend/firebase-callable.cjs`、`onsite-commit.cjs`、`qr-checkin-fence.cjs` | 保留既有報到管理、審計、版本與更新契約；不得把衍生列當報到權威 |
| V2 | `registration-flow-v2/backend/queue.cjs`、`management.cjs`、`lifecycle.cjs` | 既有佇列所有權、結果確認及開賽事務；不要新增平行 writer |
| V3 | `registration-flow-v3/hold-service.cjs`、`summary-sync.cjs`、`roster.cjs` | 已確認名單與待審核分離；保持容量/ledger/正式版本 |
| A→B | `bracket-commit.js`、`readBracketFromServer`、V2 lifecycle | 核對經確認的抽籤與開賽狀態；觀察資訊不能替代既有安全檢查 |
| 一般 B 計分 | `confirmMatchTransaction`、`mutateMatchTransaction`、`referee-seats/functions/scoring-core.cjs` | 保持既有裁判台契約及跨場晉級原子性 |
| 已分桶 B | `modules/scoring/four-court-lifecycle.cjs`、`referee-seats/functions/bucket-scoring-service.cjs`、`bucket-public-projection.cjs` | 優先重用既有分桶所有權及版本，不另建比分權威 |
| 結算及封存 | `performAutoArchiveState`、`four-court-archive.cjs`、`group-stages/settlement.cjs` | 保留正式帳本、結果與封存收據，不由投影發放積分 |
| 切換／回復 | `bucket-migration-service.cjs`、`docs/four-court-buckets.md`、`docs/scoring-field-candidate.md` | 沿用經確認的受控機制；不得直接移除 manifest 或從舊快照覆蓋新比分 |

此表為 repo 盤點而非完整部署清單。尚須核對正式 Functions revision、Rules release、實際啟用標記及其他 writer。正式環境資訊未知時只標記未知，不代為變更。

## 2. 重要區別：獨立投影、權威寫入

- A：獨立列的候選只適用不需全房交易一致性的操作；名單容量、正備取互換、報到收據、抽籤資格不能拆成彼此不相干的業務交易。
- B：優先重用既有四台一桶的逐筆計分；不另外做每場權威寫入。跨桶結構與賽果約束維持現有正式機制。
- 目前 #939 的逐列 Firestore 效能證據是合成模型，不能當作正式 B 分桶遷移驗收，不可直接套用至一般房。
- R2、舊版 writer、PTN、社群、團體、多賽制、TEST-S1、撤銷開賽均不得默認納入首輪切換。

## 3. 第一個實際接線：觀察既有讀回

已檢查 `readBracketFromServer` 舊回覆只有 ok/data/publicData，未帶完整 root 版本；參見 integration-boundary.test.cjs。若直接以這份回覆重建 A/B 版本，可能把未知的 V3 formal、QR、等待名單等資訊誤當 0。

下一個接線的範圍應限於原本合法讀回的觀察用途：完整來源驗證與最少必要的版本摘要。既有回覆形狀、角色檢查、資料作用域、原有失敗處理不變；來源缺失、逾時、不同步一律標成未確認。新舊投影平行比較但不控制正式畫面、不發起額外寫入、不建立第二套授權或前端開賽確認。現有讀回失敗時不產生可用 shadow。後端可信版本證據未具備前，不以 shadow 當開賽或計分收據。

## 4. 可逆試點與回復驗收（設計，未執行）

| 階段 | 進入條件 | 停止與回復 |
|---|---|---|
| P0 離線／隔離環境 | 基礎測試、現行來源與版本契約 | 無影響正式資料；失敗只保留實驗報告 |
| P1 唯讀 shadow | 確認測試來源及全部合法讀取範圍；觀察結果不控制原流程 | 停用觀察、維持原資料來源 |
| P2 專用新房 | 另行授權 staging/發布；核對實際角色、Rules、App Check、所有 writer 及回復驗收 | 任一不一致、授權異常或未知結果停止擴大；保留已確認來源與收據 |
| P3 有界試點 | 再行授權房間範圍與維護時段；確認一致性、性能、端到端回復 | 依既有受控程序回復；不可直接刪版本或用切換前快照覆蓋新資料 |
| P4 擴大 | 受控實測、可靠回復、相容性全部通過；另行發布授權 | 出現資料、權限或延遲回歸停止推廣 |

安全驗收範圍：最高管理員既有權限不變；各正式身分僅本來獲授權範圍；未授權資料與操作保持拒絕；原本裁判台、排行榜與歷史賽果不受影響。此處不改寫安全規則或新增測試帳號權限。完整驗收在獨立授權測試環境執行，不能以 Admin SDK 壓測當成角色驗收。

## 5. 發布判定

目前：**NO-GO 作為正式寫入功能發布**。本 PR 可供離線開發審查，尚未完成實際讀寫入口、版本關聯、所有角色與賽制、正式回復、部署差異及 CI 驗收。正式部署及新增 CI 不在本次授權。

效能驗收要以相同實際業務、相同資料量與相同一致性要求的端到端 A/B 比較為準，包含讀寫量、成功率、交易 callback 重試、P50/P95、同步延遲及完整性；不得引用移除共用總數的獨立 row 模型延遲作為正式賽事承諾。
