# .api 語法參考

依官方 API DSL 文件整理（https://go-zero.dev/zh-cn/reference/api-dsl/ ）；遇到這裡沒寫的語法時，查官方文件或 Context7，不要猜

## 檔案結構

```go-zero
syntax = "v1"

info (
    title:   "lobby api"
    version: "1.0"
)

import "common.api"

type (
    GetRoomReq {
        RoomId string `path:"roomId"`
    }
    ListRoomsReq {
        GameId string `form:"gameId"`
        Page   int    `form:"page,default=1"`
        Size   int    `form:"size,default=20"`
        Status string `form:"status,optional"`
    }
    RoomInfo {
        RoomId  string `json:"roomId"`
        Players int    `json:"players"`
    }
    ListRoomsResp {
        Total int64      `json:"total"`
        List  []RoomInfo `json:"list"`
    }
)

@server (
    prefix:     /v1
    group:      room
    jwt:        Auth
    middleware: AccessLog
    timeout:    3s
)
service lobby-api {
    @handler GetRoom
    get /rooms/:roomId (GetRoomReq) returns (RoomInfo)

    @handler ListRooms
    get /rooms (ListRoomsReq) returns (ListRoomsResp)
}
```

- `syntax = "v1"` 必填；`info` 可省略
- `import` 可把共用型別拆到其他 `.api` 檔
- 同一個服務可以有多個 `service <name> { }` 區塊，各自搭配不同的 `@server` 設定；服務名稱要一致

## 型別與 tag

| tag | 參數來源 | 例子 |
| --- | --- | --- |
| `json` | 請求 body（POST、PUT 等） | `json:"username"` |
| `path` | URL 路徑參數，路由寫 `:name` | `path:"roomId"` |
| `form` | query string（GET）或 form 表單 | `form:"keyword"` |
| `header` | 請求標頭 | `header:"Authorization"` |

tag 選項加在名稱後，用逗號分隔：

- `optional`：可不傳，例如 `form:"status,optional"`
- `default=值`：沒傳時的預設值，例如 `form:"size,default=20"`
- `options=[a,b,c]`：限定可選值
- `range=[1:100]`：數值範圍，`[` `]` 含端點、`(` `)` 不含，例如 `range=[0:1000)`

這些選項也能用在 config 結構的 `json` tag（例如 `json:",default=3s"`、`json:",env=SERVICE_NAME"`）

支援基本型別、slice、map、指標與內嵌結構（`*Base`）；回應型別也可以是 slice，例如 `returns ([]RoomInfo)`

## 路由

```go-zero
@handler CreateBet
post /bets (CreateBetReq) returns (CreateBetResp)

@handler Health
get /health
```

- 方法：`get`、`post`、`put`、`patch`、`delete`、`head`
- 沒有請求或回應時，省略對應的括號
- `@handler` 名稱決定產生的 handler 與 logic 檔名；改名等於新增一支，舊檔不會自動刪除，要手動清掉

## @server 常用設定

| 鍵 | 作用 |
| --- | --- |
| `prefix` | 路由前綴，例如 `/v1` |
| `group` | handler、logic 放進對應的子目錄 |
| `jwt` | 啟用 JWT 驗證，值是 config 裡 JWT 設定的欄位名，例如 `Auth` 對應 `Auth struct { AccessSecret string; AccessExpire int64 }` |
| `middleware` | 套用中介層，多個用逗號分隔；產生空殼在 `internal/middleware/`，要在 svc 裡實例化 |
| `timeout` | 這組路由的逾時，例如 `3s` |
