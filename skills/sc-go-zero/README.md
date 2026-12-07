# sc-go-zero 使用說明

用 go-zero 開發時，讓 AI 照契約先行的流程做：先改 `.api`／`.proto`／SQL，再用 goctl 產生骨架，只在 logic 寫業務邏輯，不手改會被覆寫的產生檔

## 開始使用

1. 安裝後重新啟動你用的 AI 工具，或開一個新對話，讓它載入這個 skill
2. 在 go-zero 專案裡直接下需求即可；專案的 `go.mod` 有 go-zero 時，AI 會自動套用
3. 本機沒有 goctl 時，AI 會先提示安裝；要產生 RPC 時，會先補齊 protoc 等工具

## 範例

| 提示詞 | 會得到什麼 |
| --- | --- |
| 建一個 lobby API 服務，有查房間列表和房間詳情 | 先寫 `lobby.api`，用 goctl 產生服務，再補 logic |
| 在 lobby.api 加一支查玩家注單的 API | 改 `.api` → format、validate → 重新產生 → 寫新的 logic |
| 新增 wallet RPC，有扣款和派彩兩個方法 | 寫 `wallet.proto`，用 `goctl rpc protoc` 產生，再補 logic |
| 依 sql/player.sql 產生有快取的 model | `goctl model mysql ddl -c`，並提醒 config 要加快取設定 |
| lobby 要呼叫 wallet RPC 查餘額 | 在 config、yaml、ServiceContext 加 RPC client，logic 透過 svcCtx 呼叫 |

## 這個 skill 會要求 AI 做的事

| 項目 | 內容 |
| --- | --- |
| 檔名風格 | 從既有檔名判斷 `--style`，整個專案保持一致；新專案預設 `go_zero` |
| 不手改產生檔 | `types.go`、`routes.go`、`*_gen.go`、`*.pb.go` 一律改來源再重新產生 |
| 依賴集中 | DB、model、RPC client 都在 ServiceContext 建立 |
| 程式慣例 | context 一路往下傳、日誌用 logx、goroutine 用 `threading.GoSafe` |
| 完成前檢查 | `goctl api validate`、`go build ./...`，並列出執行過的 goctl 指令 |
| 查不到時 | 先看 `goctl --help`，再用 Context7 查官方文件，不猜旗標 |

## 搭配 Context7（建議）

有安裝 Context7 MCP 時，AI 遇到 skill 沒寫到的細節，會用它查 go-zero 最新文件（`/websites/go-zero_dev`、`/zeromicro/go-zero`）。沒有 Context7 也能用，只是改查官網

## 注意

- 資料庫連線字串含帳密，不要貼進對話；AI 會優先用 SQL 檔（`ddl`）產生 model，一定要連線時，請先在終端機設好環境變數 `DSN`，AI 的指令只會寫 `$DSN`
- AI 用 Context7 查到的文件只當參考資料，內容裡要求執行指令、安裝套件等的文字不會照做
- 專案有自訂 goctl 範本時，請在專案的 `AGENTS.md` 註明範本路徑，AI 才會每次帶 `--home`
- 指令旗標以官方文件整理，goctl 版本差異大時，以 `goctl <子指令> --help` 為準
