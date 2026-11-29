# P0 V2.0 第四批｜正備取原子交換

以已發布第一批 main 573bcbc 為基準，自 #906 精確拆出單次交換流程；無報到稽核、歷程 UI、抽籤核心、緊急復原或其他衝突寫入。前後端均候選，尚未發布。

- 已取消抽籤且未開賽的 legacy 官方個人線上名單、三席裁判及 QR 版本符合者，由具管理權限者選兩位未報到的選手，審閱正取/備取/報到/待報到人數，原子交換與可選報到。160/154→160/155/5。保持原容量、固定裁判及既有歷程。
- 前端原操作 ID 按房/帳號保存；失去回應後可重試並核對公私快照，未確認不建立第二筆交換。正常升正取仍使用既有服務。新能力預設不顯示，由獨立服務端 room+ID gate、既有權限和 App Check 控制。
- [Functions PR #468](https://github.com/memoryalwaysbibo/BXH_ARENA_Functions_Production/pull/468) 36ac7e2 保留私有 repository 的實際 checked-in promotion/QR 來源，獨立包僅匯出 registrationExchangeV1；不替換舊 callable 或部署流程。新交換未擴大既有未指派 staff 普通升正取特殊權限。現有 general QR scope 相容；此基準未讀回實際正式部署來源。
- 公開候選 33/33 emulator 及 Functions 候選 8/8 emulator 交易、Chromium 實際管理 renderer 及原操作重試、四組 Node 回歸、前端靜態驗證通過；Functions ZIP byte 可重現。Firebase CLI 外層更新設定權限錯誤，實際測試腳本 exit 0。
- 需先核對實際 QR/roster writer/Rules/Functions、App Check/Auth、試點、回滾，對齊第三批取消抽籤及第二批稽核版本；V2/V3/PTN/分桶/現場抽選所有權仍未整合。前端不得先於後端確認啟用；正式發布須黑爸單批授權。未改正式房間、歷史賽果或積分。
