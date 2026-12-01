# 前端實際入口串接（2026-12-01）

已在既有人員管理對戰表區塊的比賽中 badge 右側接入撤銷開賽元件，沿用原紅框按鈕及 generic modal。原 badge、抽籤、重設、開始與取消賽事入口不變。沒有新增頁籤。

目前入口預設休眠：只有 `cloudSync.revertMatchStartV1` 已提供 capability/submit/read/preview 四個 reviewed authenticated adapter 且 capability 與登入者、房間、賽程、開賽時間完全符合，才顯示操作。沒有以本機比分或職稱推測撤銷資格；沒有新增監聽或輪詢。此分支未提供實際 adapter，未註冊正式 callable。

控制器先確認原有雲端寫入已完成，再提交撤銷。已產生比分時，第一階段只讀 preview；第二次確認才寫入，取消保留原結果。若雲端結果未明，保留同一操作 ID，鎖定相關操作與 listener 對當前管理者的資料覆蓋；使用既有權威 readback 核對結果後才恢復操作。裁判席位與連線機制未修改。實際應用快照仍走原 applyRemoteState，不呼叫 saveState 覆寫雲端。

發布前尚須實作並驗證 server capability、正式 start proof、pending-score proof、獨立 remake grant 與 settlement/result consumer proof，確保 P0 版隔離、所有真正的寫入入口、App Check、Rules、重新登入/跨裝置及異常路徑一致。QR 和 PTN 繼續鎖定，V2 暫緩。此提交不具正式啟用條件。

## 服務接線更新

候選 transport 已將 capability、submit、read、preview 對接單一 callable envelope `{action,payload}`，沿用既有登入與 App Check transport。只有未設定的發布開關 `BXH_REVERT_MATCH_START_RELEASE_V1` 明確啟用後才會建立 adapter。沒有設定旗標或註冊 callable；正常流程零新增讀寫。進入既有對戰表區塊時按房間/賽程只查一次 capability，明確重新進入區塊才允許再查；畫面不輪詢。能力快取綁定 actor/room/draw/start，新資料只可降低既有能力，不能授予新權限。送出後立即失效快取。

跨 repo Emulator 已使用前端實際 transport/controller 和後端實際 service handler，驗證 V1、V3 普通撤銷及重製四種流程。測試直接注入 local handler（非 HTTP Firebase Callable），登入/App Check 封套及 start/pending/remake proof 仍由測試提供，不是正式部署證據。
