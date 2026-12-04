# 快取、Redis、鎖與限流

go-zero 內建一整套快取與 Redis 元件，已處理快取穿透、擊穿、併發載入與指標統計。照這份挑選元件，不要另外引入 `github.com/redis/go-redis` 或自己包快取層，否則會失去這些保護，寫法也會和專案其他地方不一致

動手前先用 Context7 查對應元件的最新用法（見 SKILL.md 第 5 節），這份檔案只負責「選哪個元件、注意什麼」

## 目錄

- [先判斷要用哪個元件](#先判斷要用哪個元件)
- [設定與 ServiceContext](#設定與-servicecontext)
- [各元件用法](#各元件用法)
- [金額與狀態類資料](#金額與狀態類資料)
- [快取 key 與失效](#快取-key-與失效)

## 先判斷要用哪個元件

| 需求 | 元件 | 套件 |
| --- | --- | --- |
| 資料表依主鍵或唯一索引查詢，想加快取 | 用 `goctl model ... -c` 產生的快取 model（內含 `sqlc.CachedConn`） | `core/stores/sqlc`、`core/stores/cache` |
| 快取 model 上的自訂查詢也要快取 | 在 `customXxxModel` 用 `m.QueryRowCtx(ctx, &v, key, func(ctx, conn, v) error {...})` | `core/stores/sqlc` |
| 不是單筆資料表查詢的結果（列表、統計、組合資料）要放 Redis | `cache.New(...)` 的 `TakeCtx` 讀穿快取 | `core/stores/cache` |
| 讀多寫少、可接受幾秒延遲、每個實例各自保存 | 本地快取 `collection.NewCache` 的 `Take` | `core/collection` |
| 直接操作 Redis（計數、排行榜、集合、自訂結構） | `redis.MustNewRedis` 的 `*Ctx` 方法 | `core/stores/redis` |
| 同一時間大量請求查同一筆，要合併成一次 | `syncx.NewSingleFlight().Do(key, fn)`；`collection.Cache.Take` 與 `cache.TakeCtx` 已內建，不必再包 | `core/syncx` |
| 同一資源不能同時被兩個請求處理（例如同玩家重複下注） | 分散式鎖 `redis.NewRedisLock`，或用 `SetnxExCtx` 做冪等鍵 | `core/stores/redis` |
| 限制呼叫頻率 | 固定時段 `limit.NewPeriodLimit`；平滑限流 `limit.NewTokenLimiter` | `core/limit` |

## 設定與 ServiceContext

設定結構與 yaml 要同步加；Redis client、快取、鎖要用的 store 都在 `NewServiceContext` 建立一次，logic 透過 `l.svcCtx` 取用

```go
type Config struct {
    rest.RestConf
    Redis redis.RedisConf   // 直接操作 Redis、鎖、限流用
    Cache cache.CacheConf   // 快取 model、cache.New 用
}
```

```yaml
Redis:
  Host: 127.0.0.1:6379
  Type: node        # 叢集用 cluster
  Pass: ""
Cache:
  - Host: 127.0.0.1:6379
    Type: node
    Pass: ""
```

```go
func NewServiceContext(c config.Config) *ServiceContext {
    conn := sqlx.NewMysql(c.DB.DataSource)
    roomCache, err := collection.NewCache(30*time.Second, collection.WithLimit(1000))
    logx.Must(err)
    return &ServiceContext{
        Config:      c,
        Redis:       redis.MustNewRedis(c.Redis),
        PlayerModel: model.NewPlayerModel(conn, c.Cache),
        RoomCache:   roomCache,
        RoomListCache: cache.New(c.Cache, syncx.NewSingleFlight(), cache.NewStat("room-list"),
            model.ErrNotFound, cache.WithExpiry(30*time.Second)),
    }
}
```

專案已有 Redis 或快取設定時，沿用既有的欄位，不要再加一組

## 各元件用法

### 快取 model

- 新表：`goctl model mysql ddl --src "./sql/player.sql" --dir ./internal/model -c --style <style>`
- 既有沒快取的 model 要改成有快取：用 `-c` 重新產生，`xxxmodel_gen.go` 會改成內嵌 `sqlc.CachedConn`；`NewXxxModel` 會多一個 `cache.CacheConf` 參數，記得改 svc 的呼叫處
- `FindOne`、`FindOneByXxx`（唯一索引）自動走快取；`Update`、`Delete` 會自動刪對應的快取 key
- 自訂的寫入（例如批次更新）要自己刪快取：`m.ExecCtx(ctx, func(...) {...}, key1, key2)` 帶上受影響的 key，或呼叫 `m.DelCacheCtx`
- 不需要快取的自訂查詢用 `m.QueryRowNoCacheCtx`、`m.QueryRowsNoCacheCtx`

### 非資料表的 Redis 讀穿快取

`cache.New` 在 svc 建立一次（見上面的 `RoomListCache`），logic 裡用 `TakeCtx`：

```go
var list []types.RoomInfo
err := l.svcCtx.RoomListCache.TakeCtx(l.ctx, &list, "lobby:rooms:"+gameId, func(v any) error {
    rooms, err := l.svcCtx.RoomModel.FindByGame(l.ctx, gameId)
    if err != nil {
        return err
    }
    *v.(*[]types.RoomInfo) = toRoomInfos(rooms)
    return nil
})
```

### 本地快取

```go
// svc 裡建立的 RoomCache
val, err := l.svcCtx.RoomCache.Take(key, func() (any, error) { return loadFromDB(l.ctx) })
```

- 每個服務實例各有一份，實例之間不同步；適合設定、賠付表、房間列表這類可以晚幾秒更新的資料
- 資料改了必須立刻生效時，不要只用本地快取

### 分散式鎖

```go
lock := redis.NewRedisLock(l.svcCtx.Redis, "lock:bet:"+playerId)
lock.SetExpire(5) // 秒，要大於處理時間
ok, err := lock.AcquireCtx(l.ctx)
if err != nil { return nil, err }
if !ok { return nil, errorx.ErrBetInProgress } // 照專案的錯誤碼寫法
defer lock.ReleaseCtx(l.ctx)
```

- 鎖的粒度用最小單位（例如單一玩家），不要鎖整個遊戲
- 鎖只防併發，不防重送；客戶端重試同一筆請求時，用請求帶的唯一 ID 做冪等鍵（`SetnxExCtx`）

### 限流

```go
limiter := limit.NewPeriodLimit(60, 10, svcCtx.Redis, "limit:bet")   // 每 60 秒 10 次
code, err := limiter.TakeCtx(ctx, playerId)
// code: limit.Allowed、limit.HitQuota、limit.OverQuota
```

服務整體的保護（熔斷、自適應降載）框架已內建，限流只用在「每個玩家、每個 IP」這類業務規則

## 金額與狀態類資料

玩家餘額、注單狀態、派彩紀錄這類和錢有關的資料：

- **DB 是唯一正確來源**，扣款與派彩一律在 DB 交易內完成（`TransactCtx`），不要只改 Redis 再非同步寫回
- 讀取可以加快取，但寫入後要刪快取，下一次重新從 DB 載入；扣款前的餘額檢查要讀 DB（或用條件更新，例如 `UPDATE ... SET balance = balance - ? WHERE id = ? AND balance >= ?`），不能相信快取裡的餘額
- 同一玩家的併發請求用分散式鎖或條件更新防重複扣款
- 需求要求把餘額放在 Redis 為主時，先跟使用者確認對帳與故障回復的設計，不要自行決定

## 快取 key 與失效

- key 加服務前綴與用途，例如 `lobby:rooms:{gameId}`、`lock:bet:{playerId}`，避免和其他服務撞名
- 一定要設過期時間；快取 model 與 `cache.New` 的過期時間有內建隨機浮動，避免同時大量失效
- 更新資料時用「先寫 DB、再刪快取」，不要「更新快取」
- 列表類快取的資料一改就要失效時，在寫入的 logic 裡明確刪除對應 key，並在回報中說明哪些地方會觸發失效
