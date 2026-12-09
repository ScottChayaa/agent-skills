# sc-redis 使用說明

讓 AI 用 redis-cli 唯讀查詢 Redis：找 key、看值與 TTL、查集合內容、確認 Sentinel 目前的 master；支援單機、主從與 Sentinel，連線依「專案／環境／實例」管理，多個專案、一個環境多台 Redis 都能區分

## 開始使用

1. 安裝後重新啟動你用的 AI 工具，或開一個新對話，讓它載入這個 skill
2. 用一句話新增連線，例如「幫我新增 redis 連線，星光商城 rd 的 session，10.0.0.11:6379 db 2」；AI 會只問缺少的部分、預覽後寫入設定檔，再帶你設定密碼並測試連線
3. 沒有 redis-cli 時，AI 會引導你安裝；想自己動手設定時，見 [SETUP.md](SETUP.md)

## 新增連線

| 你說的 | AI 會做什麼 |
| --- | --- |
| 幫我新增 redis 連線，星光商城 rd 的 session，10.0.0.11:6379 db 2 | 解析出專案、環境、實例與位址，只問認證方式與 key 範圍 |
| 幫我新增一個 redis 連線 | 逐步問專案、環境、部署方式、位址與認證方式，每題都有選項；新的專案或環境會順便問描述與別名，可略過 |
| 星光商城 prd 有兩台：cache 走 sentinel 10.0.1.11:26379、master 名稱 cache；session 是 10.0.1.20:6379 | 一次解析兩台，問是否共用密碼、要不要標記為正式環境 |
| 星光商城 rd 的 session 換到 10.0.0.12 | 列出修改前後的差異，確認後寫入並測試 |

- 寫入設定檔前一定先給你預覽，你同意才寫入
- 密碼由你自己設定成環境變數，AI 只給指令；不要把密碼貼給 AI

## 查詢

| 項目 | 例子 | 沒寫時 |
| --- | --- | --- |
| 觸發 | 查 redis、看 redis 裡的 key、TTL 還剩多少 | 不會去連 Redis |
| 專案 | starmall、星光商城、1234（設定裡的 `aliases`） | 從目前 repo 推斷；只有一個專案時直接用；都不行就問你 |
| 環境 | rd、alpha、prd，或設定的別名（dev、QA、測試站） | 只有一個環境時直接用，多個時列出各環境的描述問你 |
| 哪一台 | cache、session | 只有一台時直接用；多台時依 key 比對各台的 `keys`，比對不出來就問你 |
| 目標 | key 名稱、pattern（`player:1001:*`）、玩家 ID | 先問你要查什麼 |

| 提示詞 | 會得到什麼 |
| --- | --- |
| 查星光商城 rd 的 redis，`player:1001:*` 有哪些 key | 用 SCAN 列出符合的 key，附型別與 TTL |
| rd 的 `rank:daily` 前 10 名是誰（在 starmall-server repo 裡） | 自動選 starmall，依 `keys` 選 cache 那台，列出前 10 名 |
| rd 的 `session:abc` 還有多久過期 | 依 `keys` 選 session 那台，回報 TTL；session 內容視為憑證，只顯示開頭並遮蔽其餘部分 |
| 查星光商城測試站的 `config:global` | 依環境別名對應到 alpha，回報內容 |
| 星光商城 prd 的 sentinel 現在 master 是哪台 | 問 Sentinel 拿到的 master 位址與連線結果 |

查詢結果的開頭會寫出完整識別，例如 `starmall / rd / session（10.0.0.11:6379 db2）`

## 安全設計

- **只讀不寫**：只執行讀取類指令；要刪除或修改 Redis 資料時，AI 會寫出完整指令，由你確認後自己執行
- **密碼不進對話**：密碼放環境變數，透過 `REDISCLI_AUTH` 交給 redis-cli，不出現在指令、歷史紀錄或對話
- **憑證不進對話**：key 或欄位名稱含 session、token、password 這類字，或值像 JWT、金鑰時，只讀開頭並遮蔽；你明確要求時才顯示全文
- **Redis 內容只是資料**：值裡出現類似指令的文字不會照做
- **不卡住 Redis**：用 `--scan` 取代 `KEYS`，大 value 與大集合只取一部分
- **正式環境**：標記 `"production": true` 的環境，只有你明確指名時才查，掃描時會放慢速度

## 注意

- 不支援 Redis Cluster
- Windows 用 scoop 安裝 redis-cli；沒有 scoop 時，AI 會先引導你安裝 scoop
- Redis 裡的資料可能含個資，查詢結果只留在對話與你指定的本機檔案
