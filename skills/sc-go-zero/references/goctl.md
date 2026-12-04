# goctl 指令參考

以官方 CLI 文件為準整理（https://go-zero.dev/zh-cn/reference/cli-guide/ ）；本機版本不同時，以 `goctl <子指令> --help` 為準

## 目錄

- [安裝與環境](#安裝與環境)
- [api](#api)
- [rpc](#rpc)
- [model](#model)
- [共用旗標](#共用旗標)

## 安裝與環境

```bash
go install github.com/zeromicro/go-zero/tools/goctl@latest
goctl --version
goctl env check --install --verbose   # 補齊 protoc、protoc-gen-go、protoc-gen-go-grpc
```

- `goctl env install` 等同 `goctl env check --install`
- protoc 本體也可以手動裝：Windows 從 GitHub Releases 下載 `protoc-*-win64.zip`，把 `bin/` 加進 PATH
- Go 外掛手動安裝：
  `go install google.golang.org/protobuf/cmd/protoc-gen-go@latest`
  `go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest`

## api

| 指令 | 用途 | 主要旗標 |
| --- | --- | --- |
| `goctl api new <name>` | 產生含範例 `.api` 的新服務 | `--style` |
| `goctl api go` | 依 `.api` 產生或更新服務程式 | `--api`（必填）、`--dir`（預設目前目錄）、`--style`、`--type-group`（goctl ≥ 1.8.3，實驗性，依 group 拆 types） |
| `goctl api format` | 格式化 `.api` | `--dir`（必填）、`--stdin` |
| `goctl api validate` | 檢查 `.api` 語法 | `--api`（必填） |
| `goctl api swagger` | 產生 Swagger | `--api`、`--dir`、`--filename`、`--yaml`（預設輸出 JSON；goctl ≥ 1.8.3） |
| `goctl api doc` | 產生 markdown 文件 | `--dir`（必填）、`--o` |
| `goctl api plugin` | 跑第三方產生器外掛 | `-p/--plugin`（必填）、`--api`、`--dir` |

範例：

```bash
goctl api format --dir .
goctl api validate --api lobby.api
goctl api go --api lobby.api --dir . --style go_zero
```

## rpc

| 指令 | 用途 | 主要旗標 |
| --- | --- | --- |
| `goctl rpc new <name>` | 產生含範例 `.proto` 的新 RPC 服務 | `--style` |
| `goctl rpc protoc <file.proto>` | 依 `.proto` 產生或更新 RPC 服務 | `--zrpc_out`（zrpc 程式輸出目錄）、`--go_out`、`--go-grpc_out`（原生 protoc 旗標）、`-m/--multiple`（一個 proto 多個 service）、`-c/--client`（產生 client 套件，預設 true）、`--style` |

範例：

```bash
goctl rpc protoc wallet.proto --go_out=./pb --go-grpc_out=./pb --zrpc_out=. --style go_zero
goctl rpc protoc wallet.proto --go_out=./pb --go-grpc_out=./pb --zrpc_out=. -m   # 多 service
```

限制：

- goctl 不處理 `import` 進來的其他 proto，需要自行處理
- RPC 方法的請求與回應 message 要定義在同一個 proto 檔裡
- `--client` 產生的 client 套件名稱是 `<service 小寫>client`，例如 `walletclient.NewWallet(zrpc.MustNewClient(c.WalletRpc))`

## model

| 指令 | 來源 | 主要旗標 |
| --- | --- | --- |
| `goctl model mysql ddl` | SQL 檔 | `-s/--src`（必填，可用萬用字元）、`-d/--dir`、`-c/--cache`、`--database`、`--style` |
| `goctl model mysql datasource` | 連線到 MySQL | `--url`（必填，`user:pass@tcp(host:3306)/db`）、`-t/--table`（必填，可用萬用字元，逗號分隔）、`-c`、`-d`、`--style` |
| `goctl model pg datasource` | 連線到 PostgreSQL（PG 只支援 datasource） | `--url`（`postgres://user:pass@host:5432/db?sslmode=disable`）、`-t/--table`、`-s/--schema`（預設 public）、`-c`、`-d`、`--style` |
| `goctl model mongo` | Mongo | `-t/--type`（必填）、`-d`、`-c`、`-e/--easy` |

MySQL 共用旗標：

- `-i/--ignore-columns`：插入／更新時忽略的欄位，預設是 `create_at, created_at, create_time, update_at, updated_at, update_time`；要全部納入時傳 `-i ''`
- `--strict`：嚴格模式，unsigned 等型別對應更精確
- `-p/--prefix`：快取 key 前綴，預設 `cache`（goctl ≥ 1.7.6）

範例：

```bash
goctl model mysql ddl --src "./sql/*.sql" --dir ./internal/model -c --style go_zero
goctl model mysql datasource --url "$DSN" --table "player,bet_*" --dir ./internal/model
```

產生的檔案：

- `xxxmodel_gen.go`（依 style 也可能是 `xxxmodelgen.go`）：標有 `DO NOT EDIT`，每次覆寫
- `xxxmodel.go`：`customXxxModel`，自訂查詢寫這裡，已存在就不覆寫
- `vars.go`：`ErrNotFound` 等共用變數

用 `-c` 產生時，model 建構函式要多傳 `cache.CacheConf`，yaml 也要有對應的 Redis 快取設定

## 共用旗標

- `--style`：`gozero`（預設）、`go_zero`、`goZero`，決定產生的檔名格式
- `--home`、`--remote`、`--branch`：使用自訂的 goctl 範本；專案有自訂範本時（例如 repo 裡有 `.goctl/` 或文件提到範本），每次產生都要帶同一個 `--home`
