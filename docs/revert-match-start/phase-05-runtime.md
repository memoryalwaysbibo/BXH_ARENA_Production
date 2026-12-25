# 前端實際入口串接（2026-12-01）

已在既有人員管理對戰表區塊的比賽中 badge 右側接入撤銷開賽元件，沿用原紅框按鈕及 generic modal。原 badge、抽籤、重設、開始與取消賽事入口不變。沒有新增頁籤。

目前入口預設休眠：只有 `cloudSync.revertMatchStartV1` 已提供 capability/submit/read/preview 四個 reviewed authenticated adapter 且 capability 與登入者、房間、賽程、開賽時間完全符合，才顯示操作。沒有以本機比分或職稱推測撤銷資格；沒有新增監聽或輪詢。此分支未提供實際 adapter，未註冊正式 callable。

控制器先確認原有雲端寫入已完成，再提交撤銷。已產生比分時，第一階段只讀 preview；第二次確認才寫入，取消保留原結果。若雲端結果未明，保留同一操作 ID，鎖定相關操作與 listener 對當前管理者的資料覆蓋；使用既有權威 readback 核對結果後才恢復操作。裁判席位與連線機制未修改。實際應用快照仍走原 applyRemoteState，不呼叫 saveState 覆寫雲端。

發布前尚須實作並驗證 server capability、正式 start proof、pending-score proof、獨立 remake grant 與 settlement/result consumer proof，確保 P0 版隔離、所有真正的寫入入口、App Check、Rules、重新登入/跨裝置及異常路徑一致。QR 和 PTN 繼續鎖定，V2 暫緩。此提交不具正式啟用條件。

## 服務接線更新

候選 transport 已將 capability、submit、read、preview 對接單一 callable envelope `{action,payload}`，沿用既有登入與 App Check transport。只有未設定的發布開關 `BXH_REVERT_MATCH_START_RELEASE_V1` 明確啟用後才會建立 adapter。沒有設定旗標或註冊 callable；正常流程零新增讀寫。進入既有對戰表區塊時按房間/賽程只查一次 capability，明確重新進入區塊才允許再查；畫面不輪詢。能力快取綁定 actor/room/draw/start，新資料只可降低既有能力，不能授予新權限。送出後立即失效快取。

跨 repo Emulator 已使用前端實際 transport/controller 和後端實際 service handler，驗證 V1、V3 普通撤銷及重製四種流程。測試直接注入 local handler（非 HTTP Firebase Callable），登入/App Check 封套及 start/pending/remake proof 仍由測試提供，不是正式部署證據。

## 本機待送比分保護

撤銷及重製送出前，額外核對現有雲端寫入佇列、三席裁判送分/派場操作、未確認上傳、離線標記、同步復原及既有 IndexedDB 離線確認佇列。任何同房間保留紀錄（含衝突或失敗）或無法讀取的佇列均阻擋送出。重製第二次確認重新核對，不沿用第一段 preview 的本機確認；讀取期間狀態變更也會再次核對。只在例外撤銷操作中讀本機佇列，不新增監聽/輪詢、不清除佇列或比賽紀錄。

此機制僅能阻擋本裝置的不確定狀態，不能證明其他裁判裝置安全。後端仍須提供完整、獨立的待送比分證據；缺少證據時一律拒絕。未改動裁判送分、離線同步或正式開賽寫入架構。

V1 QR 候選後端沿用既有 QR 修訂保護；前端僅在撤銷回執中的新 QR 版本與公私權威畫面一致時承認成功。此項目前為本機候選，不代表 V3 QR 或正式 QR 已啟用。

### 開賽寫入接點（2026-12-11）
獲授權後新增逐房開關候選 `BXH_REVERT_MATCH_START_START_ROOMS`（預設未設定）。既有開賽按鈕、提前開始確認、名單核對及抽籤控制器不變；只有明確啟用的普通房間，最終開賽寫入才接現有 server receipt controller，呼叫候選後端 start action，沿用相同 operationId、回讀公私房間。既有 V2 抽籤與開賽路由不變。此開關尚未啟用，沒有正式服務註冊。
