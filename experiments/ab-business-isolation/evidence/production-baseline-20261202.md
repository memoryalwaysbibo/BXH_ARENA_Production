# BXH-648T5M 正式環境唯讀觀察基準

來源：管理者於 Cloud Shell 執行 24h Cloud Logging 查詢後提供的文字（僅含時間、method、code、message）；本分支未連線正式環境。以下為 2026-12-02 至 12-03 台灣時間的聚合證據，非原始紀錄或完整操作歷史。

| 代碼 | Commit | Write | 合計 |
|---|---:|---:|---:|
| 7 PERMISSION_DENIED | 55 | 20 | 75 |
| 9 FAILED_PRECONDITION | 2 | 0 | 2 |
| 10 ABORTED | 28 | 0 | 28 |
| 合計 | 85 | 20 | 105 |

28 筆 ABORTED 都明示交易競爭；15 筆 Too much contention，13 筆 cross-transaction contention。24/28 集中 21:00–21:59，其中 21:21–21:22 為 11 筆、21:41–21:42 為 12 筆。兩筆 code 9 均是 stored version 與 required base version 不一致（20:35:15、21:22:42）。75 筆 code 7 均為 Missing or insufficient permissions；23:44–23:49 有約每 15 秒的連續 Commit 拒絕，疑似週期性重試，尚無客戶端操作紀錄佐證。

本資料支持 #939 的交易競爭與過期版本問題觀察，並供 #937 獨立授權診斷使用。不能從房號搜尋結果辨識業務操作、使用者、受競爭文件、是否已重試成功、總請求數、失敗率或正式開賽/完賽狀態；不可認定這些異常有同一根因，也不代表已確認 A/B 共用文件造成跨房問題。待補現場報到、開賽、計分與結束時間，按台灣時間對照，不改正式房間、權限或資料。
