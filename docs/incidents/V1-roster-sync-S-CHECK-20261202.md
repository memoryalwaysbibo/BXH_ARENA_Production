# S-Check 交接｜BXH-648T5M／V1 名單同步 P0
日期：2026-12-02（台灣時間）。續接前端 #943、後端 #496，未另開專案。範圍限定名單同步；不修改抽籤控制器、S1 計分交易、其他後端服務、正式 Rules 或房間。

## 1. 事故證據（S-Check 提供，未重讀正式私有資料）
| TW time | private | public | gap |
|---|---:|---:|---:|
| 20:53:12 | 38 | 38 | 0 |
| 21:03:29 | 44 | 38 | 6 |
| 21:03:32 | 44 | 44 | 0 |
| 21:03:51 | 45 | 44 | 1 |
| 21:20:00 | 51 | 46 | 5 |
| 21:22:52 | 51 | 46 | 5 |
| 21:22:53 | 51 | 51 | 0（抽籤提交成功） |

21:03:29 至 21:03:32 觀察到追齊相隔三秒。21:20:00、21:22:52 兩個採樣均為 51/46（相隔 172 秒）；並非連續觀測，不推定中途狀態。21:22:53 版本同時追齊與抽籤成功為時間相關性；沒有提交 trace、Rules 拒絕條件及逐筆操作對照，**不得推論版本差異是 permission-denied 根因**。38/38、44/44、51/51 也不證明內容一致。103 次 invalid-source-path 仍不歸因本案。

## 2. 寫入者盤查及重現
下列為 main 歷史來源與現有候選的程式證據，並非已驗證當晚 live revision 或事件身份。

| 操作 | 來源及判定 |
|---|---|
| 參加／取消造成 registrations 變更 | `release/qr-checkin/writers/backend/overlays/registration-roster-sync.js`：私有 registrationRosterRevision +1，公開 players/teams 更新但**未設定公開 registrationRosterRevision**；equal-player no-op 也不檢查版本或 counters。已於本機真 Emulator 直接執行未修改的 overlay 重現 50/46 → 51/46；第二次無寫入仍不收斂。這是明確的版本同步缺陷，不是設計兩條獨立版號。正式房未啟用既有 gate 的證據仍須遵守，不能認定本 trigger 當晚執行。 |
| QR／一般報到 | `release/qr-checkin/{writers/backend,general/function}/firebase-callable.cjs`：非 onsite draw commit 時私有 roster revision +1，mirror.players 同交易更新，公開 roster revision 未同步；另有獨立 qrCheckinRevision fence（不可混為 roster 版號）。這是明確可達版本落差路徑。尚未核對當晚 live source 與個別操作。 |
| 既有管理端逐筆報到覆核 | `release/admin-checkin/functions/service.cjs`：changed 時只增私有 roster revision，公開 players 同步。純函式測試直接執行未修改 transition，普通 admin 五次合法既有報到 46/46 → 51/46，同版落差但內容一致；未呼叫正式服務、未新增 override。證實程式可重現，不代表當晚由該入口造成。 |
| 正備取／取消 | `frontend/modules/cloud/cloud-runtime.js` 的直接交易（promote/demote/cancel）更新 registration、私有 runtime、公鏡像，buildPublicMirrorFields 帶 runtime revision；`release/registration-promotion/functions/service.cjs`、`release/qr-checkin/writers/backend/overlays/roster-service.js` 明確同步 revision。正常同交易設計應一致；尚無證據指它們造成 648T5M 的 gap。 |
| 現場新增 | `frontend/modules/main-app/core.js` peopleQuickAddPlayers：V2 queue 路徑已有 operationId、V1 fallback 本機 guest ID + saveState，最終公鏡像由 buildPublicMirrorFields 建構；未知提交結果時重送及 receipt 尚未解決。未證實它造成當晚 gap。 |
| 抽籤提交 | 現有前端公鏡像 builder 帶 private revision，可能解釋成功提交後數值追齊；未重現/執行正式抽籤，不改控制器、不以此判定拒絕原因。 |

要把每一筆 gap 歸屬到真實操作，仍需相同時間窗的 registration/QR audit、operation 收據、Cloud Run trace + deployed source revision、私有及公開文件 updateTime 的唯讀對照。未取得者標示未知，不以猜測補齊。

## 3. 名單一致性契約 v1（交給後續抽籤維修）
1. 對 opted-in V1 官方個人房，線上正備取以 registrations 現況為準；現場訪客與報到以最新私有 runtime／既有 QR 稽核寫入為準；公開為合法白名單投影，絕不可取代權威資料。
2. 私有正取、私有備取按唯一 registration identity 或現場 player ID 核對；家庭選手 ID 保留；同名不等於同人，重複/缺 ID 拒絕。取消者不得留在線上名單，升正取保留原玩家 ID。
3. 公開 players 只含既有 id、name、checkedIn；與私有 confirmed roster 逐筆相符（含現場）。公開 confirmedCount/waitlistCount 皆與線上 registrations 計數一致，現場 guest 不算線上名額。備取姓名既有授權呈現由 #942/#494 處理，本候選不增公開備取個資。
4. registrationRosterRevision 是同一個邏輯名單版本，不是私有／公開兩個獨立計數；既有 QR fence 是不同契約，須各自公私一致。已確認交易後公私 roster 版一致且內容符合上述條件。非原子事件投影窗口允許短暫 pending，但不能視為已驗證，亦不能讓管理員登入成為修復前提。
5. 驗證必須檢查內容、狀態、計數、版號；41/41 仍可能錯，51/46 可能內容完全一致但版本契約不符。返回 differences（privateConfirmed、privateWaitlist、publicConfirmed、counters、revision）及兩版號；不回傳個資。
6. 51/46 復原：同交易讀現在的兩房及 registration，確認所有權/旗標/未開賽及未鎖定、完整資料與 QR fence；只在確有差異時重建合法投影、以新修復交易版本 52/52 同時提交。**不是把公開 46 強制改為 51**，不從過期事件覆寫資料；公開較新、無效或溢位版本、重複識別、其他所有權、鎖定或 QR fence 不同均停止。重送已收斂交易零寫入。
7. 抽籤前：`verifyInTransaction(tx, db, code)` 在既有已授權交易內再核對最新內容，失敗不得提交，不新增 callable 或強制放行。先前唯讀結果只是診斷，不足以授權之後的寫入。不擴大本案到抽籤控制器。
8. 私有房事件候選僅在 waiting/opted-in V1 roster 欄位變更時觸發（報到、現場新增可能沒有 registration event），其餘比分/非名單事件不讀 DB。此 factory 未部署；正式整合須避免雙觸發器、驗證自身 no-op 事件成本及公開-only 異常診斷，不能靠新增輪詢或全表盲寫。

## 4. 回歸測試
- 本次實際通過：前端五組 175/175；後端 Node 15/15（投影 8、交易 3、事件 3、舊寫入者 1）；真 Firestore Emulator 12/12；合計 202/202。語法及 diff 檢查通過。
- 既有 32 筆、重送、取消/遞補、雙房 QR、較新公開版拒絕及不改 V2/V3/lifecycle 測試繼續保留。
- 新增 51/46 名單缺人：唯讀報出 gap 和內容差異；候選在沒有管理員登入的 emulator event handler 收斂 52/52、逐人內容相同、重送 no-op。
- 51/46 內容完全相同時標識 revision-only；51/51 報到錯誤標識 publicConfirmed，不會誤判為健康，候選恢復後 52/52 且內容正確。
- 私有房事件模擬已合法提交 QR／現場新增，無 registration event，修復後保留 QR 稽核、訪客 ID、正備取數。
- 逐次正取→備取→正取→取消，核對身分、版本與兩方 counters。
- 直接執行既有普通 admin check-in 純函式，重現五次 46→51；直接執行舊 trigger overlay 的 Firestore 交易重現 51/46 及其 no-op 不修訂版本。
- 該 Emulator 僅以 demo-v1-roster-p0、127.0.0.1:8098、全拒絕測試 Rules 及 Admin SDK 運作。事件由測試手動交付；非已部署 trigger 或真實 actor/client Rules 驗收。現場新增仍須驗證其原 admission、actor/receipt 及 replay，不因投影恢復即認定提交原子性已修好。

## 5. 剩餘風險/交回 S-Check
- 本地確認版本同步缺陷，未確證事故當晚逐項操作與版本變化的因果。尤其 permission-denied 未歸因。
- 現有候選仍未綁定正式 trigger，既有房間未啟用 gate；部署/新房啟用需獨立授權及 live-source 對照。私有 room event 每次合法變更可能增加 3+N 讀，本次自我事件 no-op 不寫；須壓測事件 fanout，評估優先在原寫入交易修正、觸發器只做事件補償。
- 保留 #937/#938、A/B、V3、S1、抽籤控制器及 S-Check 既有唯讀診斷；既有相關入口未改。正式 CI、合併、部署及實戰驗收仍由黑爸掌握。
- 前端 #943、後端 #496 保持草稿，未變更正式資料或 Rules。
