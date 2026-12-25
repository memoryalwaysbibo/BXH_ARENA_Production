# 撤銷開賽 V1.0 — 第一階段盤查

盤查時間：2026-12-01 04:06 台灣時間。獨立分支 feature/revert-match-start-v1。

## 版本證據

- 前端 main ec350dda4cea28583ce40293275c9b6e2eafdefb（#932）。
- 後端 main 012ffc6d7c4a652cca89554ad68bc228daac1e39（#482）。
- 正式公開首頁 HTML 與前端 main index.html SHA-256 完全相同：90122c95a4ed68ecc25b2fac4214445801d6522a508800cf83ddb44e01f80a31。這不等同所有 Functions、Rules 皆已部署相同版本。
- #933 draft 299a907c308c402b5319445bb132b2cead5c3d2b；27 個可見 PR workflows，26 成功、Three-seat referee candidate 失敗。操作設置 eventCancelled，並非退回可重新抽籤狀態。不調整、不合併、不 cherry-pick。
- #911 draft 539d0ef10c046fb375f69b8201d21b542e78980c；28 個可見 PR workflows 成功。其 cancelSnapshot 僅限未開賽，拒絕 startedAt 與實際派場／操作證據；V2 callable 取消候選預設拒絕。不是已發布的撤銷開賽能力。
- #931 merged baf86ccd87f5e5fa607a80c304bfa407d97933c2：沿用明確雲端確認與草稿保留思想。
- #909 merged aa1929cce567c911ad4f722e1732180a9e102c76：不得擴大診斷／授權修復範圍。
- #914 merged cf377ec0eb224b1deb6d0ece08c7bbef6ac7acc8：保留固定房間資料。
- GitHub commit workflow 查詢僅列 PR 觸發；上述兩個 main 無返回 PR runs，不能宣稱 main CI 已證實通過。

## 架構差異與整合決策

| 路徑 | 目前觀察 | 撤銷開賽設計要求 |
|---|---|---|
| core.js 人員管理／對戰表 | 原按鈕與比賽中 badge 已有，bracketDrawButtonHtml 在 startedAt 禁用 | 新按鈕位於 badge 後；不能改取消賽事 |
| start-tournament | 設 startedAt、rosterLocked、registrationStatus、可能設定 checkinClosedEarly/At；另有 server lifecycle 分支 | 必須區分本次開賽生成的鎖定與獨立提前關閉，不能盲目重開報名/報到 |
| resetBracketBeforeStart | startedAt 存在時拒絕，清除對戰資料並解除 rosterLocked | 不直接呼叫作為正式撤銷 |
| bracket-commit.js assertWrite | startedAt -> 未開賽明確拒絕 | 不放寬普通整房儲存；需要獨立權威操作 |
| #911 | baseDrawId、courtForecastSignature、取消標記、版本化場次 | 必須先與最新合併基準整合驗證；保持其原有角色和操作範圍，不把未開始取消抽籤當撤銷 |
| referee-seats scoring-service | 私房、公房、user、release、receipt 同交易；寫入場次、audit、receipt | 已確認分數依權威資料；撤銷與首次送分須共同保證一致性，歷史 audit/receipt 不刪 |
| S2 / PTN / V3 | 各自有獨立資料來源／release packages | 不修改原架構；沒有完整權威證據則不開放 |

## 第二階段契約

新增獨立 lifecycle 操作；交易從權威資料核對合法房間操作資格、房間身分、當前開賽版本、所有適用比分來源及待處理狀態。僅處理當前賽程及其開賽鎖，固定房間資料和座位絕不由 client payload 重寫。保留歷史及操作 receipt，舊版本指令必須被 score writer 拒絕。若舊的離線指令無法辨識或驗證，該房型不可啟用。BYE 的系統自動勝負不計實際比賽；仍需檢查任何非自動結果證據。

前端保留原畫面與鎖，直到權威成功讀回公私房相同的撤銷 operation ID、失效賽程版本及未開賽狀態；未知結果不等於失敗。核對失敗時保持待確認，不重複提交，不提前開放名單。不得增加正常流程 listener/polling、整房讀寫或碰觸房券。新增功能預設不可用，在逐房型驗收後才啟用。

## 待驗證與發布門檻

- #911 實際合併後的版本、正式 Functions 與 Rules 的已發布來源及其現行適用矩陣。
- BXH-UWERVN 四張參考圖未附於本次對話。先依現有 HTML/CSS 及文字規格，不視為最終圖片驗收。
- 最高管理員、管理員、staff 房主、實驗人員、PTN 主辦及代理、玩家房主；官方/PTN/玩家、V1/V2/V3、個人/團體/分組/獨立比分：皆未完成新功能驗收，不提前開放。
- 從抽籤至再開賽送分的完整流程、BYE、雙裁判、離線、結果不明、重放、交易併發、權限及回歸測試。
- 讀寫量：只下載公開靜態 HTML 及 GitHub 資料，沒有操作正式 Firestore 或房券；後續需隔離環境測量正常與撤銷操作。
- 目前不具備發布條件。先完成隔離功能測試，再整合權威交易與既有畫面。
