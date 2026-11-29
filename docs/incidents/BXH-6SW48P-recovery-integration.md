# 最高管理員緊急復原｜介面及獨立後端接線

此為 #906 的獨立 release candidate，未部署、未啟用任何正式房間，未修改正式資料、歷史賽果或積分。範圍限未開賽的官方個人單淘汰、已核對公私報到及 canonical 正取名單；不接受外部任意整房寫入。房型、實戰、比分、鎖定、退場及版本保護仍有效。

## 已接線

- 人員管理 → 賽事編排 → 最高管理員｜緊急復原工具：預覽公私快照逐筆差異、有效人數、場次、名單/報到版本；確認理由後才提交。未確認請求保留原操作 ID，原操作讀回確認前禁止發起抽籤；已在進行的既有抽籤提交須先完成核對，避免兩筆交易同時進行。
- `registrationPrestartRecoveryV1`：獨立 HTTPS Callable（asia-east1，App Check、伺服器讀取目前登入帳號及角色、同一交易讀取房間白名單）。僅能 preview / cancelUnusedDraw / verify，不能傳入任意狀態覆蓋。無需修改、重部署報名/計分既有函式。
- 保留兩份原始快照於既有私有 operationLog 子集合，交易寫入雙快照與操作回執、原因及經手人。讀回 verify 核對兩份最新快照雜湊，之後管理端才採用確認資料。
- 前端候選房號由 `BXH_PRESTART_RECOVERY_ROOMS` 顯示能力；此清單不是授權依據。服務端獨立配置 `systemSettings/prestartRecoveryV1` 必須明確 verified/enabled 並綁定房號與房間 ID；缺少配置一律拒絕。沒有新增任何正式配置。

## 封裝及驗證

`python3 -B registration-flow-v2/tools/assemble-recovery.py <新的輸出目錄>` 僅讀取工作樹、建立單一獨立函式來源 zip 和檔案 SHA-256 manifest，不連線或部署。連續兩次本機封裝 bytes 相同，SHA-256 `8ea5b84b6f7013926b5b619928103d34cdf7380dc2c997311650282592ea41b8`。解壓並用隔離 demo project 載入 index.cjs，只匯出預期的獨立 callable。

正式發布前須以實際正式 Rules 核對 systemSettings 配置及 operationLog/privateBackups 不可由客戶端寫入／讀取，核對正式寫者防護及版本契約、備份保留策略、已登入真實 Auth/App Check 與房型白名單；建立獨立試點和回滾證據。尚未獲發布授權，不提供正式啟用操作。原始 Challonge 賽果、非報到欄位差異、跨房型復原不在此有限交易範圍。

## 測試

- Firebase Functions Callable wrapper + Firestore demo：未啟用、錯誤房間綁定、非最高管理員、stale token、已有比分、原子私有備份/清除、重送及讀回成功；本機 Firebase CLI 更新設定權限造成外層非零，實際子腳本 exit 0。
- Node 客戶端單元測試：無寫入預覽、理由、拒絕錯誤房間、失去回應後保留原 ID、讀回失敗不套用、恢復重送確認。
- Chromium 真管理介面片段（合成服務）：最高管理員可見、預覽、原因、失去回應及重新載入原操作、同 ID 重試、驗證後才套用。非實際正式 callable/Auth/App Check 聯合驗收。

## 第五批獨立發布候選（2026-11-30）

以第三批 #911 `d4a1697` 為基底，僅增加行政復原介面、獨立 callable、封裝、測試及 CI。依賴第三批的取消抽籤及差異判定；不得單獨向 main 合併此堆疊 PR。第三批完成獨立發布後再重新核對基底。第二／第四批不包含於此差異。

本地重新驗證：Node 兩組回歸、Chromium 合成服務管理介面、Firestore demo 復原（script exit 0）、封裝載入全數通過。此次封裝 SHA-256 `2daa9c4f858af8c6542485c60c652a38bab91094513c0e157a712e982ff02fe9`，與原總專案封裝不同是因為使用第三批獨立基底的 bracket-commit 模組。正式後端來源、權限及真實登入驗收尚未完成，未部署。
