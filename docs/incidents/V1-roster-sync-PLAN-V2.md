# V1 名單同步 P0：V2.0 自動推進工作日誌
黑爸已同意 V2.0 計畫開始；前端 #943 / Functions #496 沿用，切勿重啟專案。正式 CI、合併、部署、房間及旗標各自仍需授權，實戰驗收由黑爸執行。

| 階段 | 進度與門檻 |
|---|---|
| P0-01 事故盤點 | 完成第一輪：S-CHECK-HANDOFF-20261202.md；程序級確認，未確認真實 permission-denied 因果 |
| P0-02 根源修復 | 隔離來源補丁完成：prepare-writers.cjs、writer-contract.cjs；固定三份 source SHA，原 trigger、一般 QR、admin check-in source 不直接改動。V1 official individual scope，原 auth、App Check、其他版本與 onsite owner 不改；公開較新則拒絕。 |
| P0-03 權威同步 | 現有 registration trigger 的已讀 snapshot 接入 reconcileLoaded；同一交易不重複讀房間；原 backfill 授權不變。在既有 gate、explicit allowlist、兩房旗標及 V1 official 個人下使用完整投影；其他既有路徑保留。prepare-integration.cjs 建立 offline source layout/hash manifest，不是可部署 ZIP；live source 未核對。 |
| P0-04 內容一致性 | 報名、取消、遞補、QR、版本 gap、同版不同內容隔離驗收通過；正常現場追加保留既有選手順序，不因 local/online 排序造出額外 mismatch。 |
| P0-05 現場新增 | onsite-add.cjs 交易候選：原 authorizer 必須注入，無 callable/新角色。actor+room+operationId/requestHash、穩定 guest IDs、容量與 roster preflight、公私+receipt 同交易、重送唯讀、拒絕換 payload 與不再有權角色。前端 unbound onsite-operation.cjs 保留 pending ID/hash、確認讀回才清除，不自動落回舊本機寫入。真 Emulator 測試使用 test-only authorizer，並非正式角色放行。正式 client transport、原 V1 授權入口及實際 Rules 仍缺。 |
| P0-06 手機恢復 | 390px Chromium 合成頁，真實 offline/online event + 原 listener source 通過，permission-denied 不重試；既有報名 feedback browser suite 11/11。非真手機/真 Firebase。 |
| P0-07 跨版本與成本 | 專項、V2/V3、S1/S2 回歸進行；無計分核心或抽籤控制器改動。 |
| P0-08 S-Check 交接 | 工作日誌、契約續更；正式驗收及 live source 比對前保持 draft。 |

## 成本模型
- 原 QR/管理報到 source 修正：只補既有鏡像欄位，原交易文件讀寫數不增。沒有新輪詢。其他版本維持原行為。
- 完整 V1 projection：3 + N reads/transaction，0 或 2 writes；重送一致 0 writes。既有 trigger 同一 transaction 使用 preloaded snapshots，沒有再讀 3 份房間/設定。候選 private room event 未接線，以避免雙工/重複投影；真正 root 修改須優先由原 writer 正確提交。
- 現場收據候選：4 + N + 原 authorizer reads（一個額外 receipt doc），3 writes（私有、公有、receipt）；replay 4 + authorizer reads、0 writes。併發重試按 Firestore 實際收費另計；尚無正式成本/高峰吞吐樣本。

## 硬性發布閘門／所需資料
現有 repo main 仍為前端 34d8d2f、後端 bfd9986。可讀歷史候選非目前部署世代；本機沒有 gcloud/正式 source access。需要 S-Check 或黑爸提供目前已部署 syncRegistrationRoster、backfillRegistrationRoster、tournamentCheckin、adminOverrideCheckin 之 source generation、SHA-256、完整相關 ZIP 與現行 V1 管理現場新增授權/Rules（只讀，不含憑證/token）。固定 source pin 如不完全相符，必須重審差異，不可用舊 fixture 覆寫。既有 read-only workflow 只會在 main 特定變更觸發；不可為擷取而自動推 main。待授權才執行正式 CI。未證實 permission-denied 因果；不改 #937/#938、A/B、V3、S1 或其他服務。正式房間零寫入。

## 本次驗收結果（自動推進第一輪）
- 專項前端 223/223（含既有報名 feedback 45、現場收據前端候選 3）；專項後端 Node 21/21；真 Firestore Emulator 17/17；Chromium 12/12（報名 feedback 11、390px 管理 listener offline/online 1）。共 273/273。
- 額外回歸：V2 專用 demo emulator recovery 22/22、retired pilot 1/1、V3 roster/permissions/summary/legacy/review 16/16、S2 four-court-buckets 112/112；合計 151/151，另兩份 S1/團體計分 UI guard 腳本通過。共可計數 424/424（非全專案測試）。V2 初跑缺 firebase-functions，補裝 7.3.2 後全通過；本機 firebase-admin 13.10.0、Node 24、Firestore emulator 1.19.8，與正式 CI pin 有差異。S2 operator CLI 初跑因 sandbox 子程序無 JSON，改允許本機 test subprocess 後 112/112。未運行正式服務。
- 隔離真實資料庫的原 QR writer 受付普通 player 自助掃描、assigned staff manual，未授權 player manual 拒絕且零寫，收據 / audit 恰一次；原 backfill 普通 admin 仍拒絕。原 admin-checkin transition 校對 V2/V3 完全等值。
- 現場 adapter 首次 emulator 暴露 local/online 分組排序會將合法追加誤判 mismatch，已修正保留既有順序並補測，最終 17/17。合成併發現場收據約 3.5 秒（含 emulator transaction retry），不能外推正式環境效能。
- 剩餘：live source generation 與目前授權/Rules 的唯讀核對、可信新房 rollout（不能由 client 自行設定旗標）、現場正式 transport/authorizer 接線、運行時與真手機/實戰、正式 CI 與部署。未與其他 PR 混合。
