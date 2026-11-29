# P0 V2.0 第二批｜報到稽核及經手人

以第一批已發布 main 573bcbc 為基準，獨立拆出 #906 的 P1-04/P1-05/P1-06。保留 #907 QR 放大及 #908 已報到窗口。未帶入 resolveAttendance、抽籤、行政復原、原子交換或計分。正式尚未發布。

## 前後端配套

- 原正常人工/QR transaction 復用既有帳號讀取，在原 receipt/audit 寫入中保存操作者及狀態/時間/版本/操作 ID；不新增集合、交易、API 或 listener，不回填歷史缺失值。
- 確認/待報到/已報到窗口預設收合，點擊才查選手歷程，25 筆分頁及同身分/房間/報到版本快取；不預讀全員。歷程僅既有管理員授權讀取，既有 QR 及家庭流程保留。
- Functions 私有儲存庫存在公開候選未涵蓋的 general scope、staff 狹義人工操作權限。沒有直接覆蓋正式源；在 [Functions PR #467](https://github.com/memoryalwaysbibo/BXH_ARENA_Functions_Production/pull/467) 保留現有 repository 基準並只修改兩個檔案的獨立候選（386b075）。現行部署世代尚未讀回確認，尤其分桶計分防護需與 S2 對齊；不允許直接使用公開來源或候選目錄覆蓋。
- 候選 playerId/at 索引須與實際正式索引清單合併、等待 ready，再經授權部署已核對的原 tournamentCheckin 來源和配置；後端/索引驗證完成後才發布前端。兩個草稿都尚未部署。

## 本機驗收

前端 QR 14 個 Chromium 案例、按需歷程單元測試、公共候選 Firestore 48/48、Functions 基準候選 Firestore 46/46 通過。Firebase CLI 更新設定權限使外層非零，實際腳本 exit 0。
以 Functions 候選前後同一 Firestore demo 交錯量測，各模式各版本80次、10次暖機：人工7讀5寫不變，平均11.40→12.22ms，P95 16.30→22.30ms；QR6讀4寫不變，平均11.26→11.19ms，P95 15.19→16.18ms，0重試／失敗。未宣稱無延遲增加；真機多人、正式 Firebase 計費、Rules/Auth/App Check、SYSTEM 路徑、保留策略及回滾仍待驗收。正式發佈須黑爸單批授權。
