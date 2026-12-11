# sc-redis 初次設定

三步完成：安裝 redis-cli → 加連線設定 → 設密碼環境變數；最後驗證

最簡單的方式是直接跟 AI 說「幫我新增 redis 連線，<專案> <環境> 的 <用途>，<host:port>」，AI 會只問缺少的部分、預覽後寫入設定檔，並帶你設定密碼與測試連線；下面是自己動手設定的說明

## 1. 安裝 redis-cli

先執行 `redis-cli --version`，有版本號就跳到第 2 步

### Windows

用 [scoop](https://scoop.sh/) 安裝。先執行 `scoop --version` 確認有沒有 scoop；沒有時，在一般權限（不是系統管理員）的 PowerShell 執行這兩行安裝 scoop：

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

```powershell
Invoke-RestMethod -Uri https://get.scoop.sh | Invoke-Expression
```

有 scoop 之後安裝 redis，裡面包含 redis-cli：

```powershell
scoop install redis
```

裝完 scoop 後，已經開著的 AI 工具可能還找不到 `redis-cli`，重新開啟 AI 工具即可

### macOS

```bash
brew install redis
```

### Linux

Debian／Ubuntu：

```bash
sudo apt-get update && sudo apt-get install -y redis-tools
```

Fedora／RHEL：

```bash
sudo dnf install -y redis
```

裝好後重新執行 `redis-cli --version` 確認

## 2. 連線設定

設定檔：`~/.config/sc-redis.json`（Windows 為 `%USERPROFILE%\.config\sc-redis.json`），依「專案／環境／實例」分三層，完整範例見 skill 資料夾的 [environments.example.json](environments.example.json)：

```json
{
  "projects": {
    "starmall": {
      "description": "星光商城電商平台",
      "aliases": ["1234", "星光商城"],
      "repos": ["starmall-server"],
      "environments": {
        "rd": {
          "description": "開發環境，內網，需要連 VPN",
          "aliases": ["dev", "開發"],
          "redis": {
            "cache":   { "host": "10.0.0.10", "description": "商品、排行榜快取", "keys": ["product:*", "rank:*"] },
            "session": { "host": "10.0.0.11", "db": 2, "description": "登入 session", "keys": ["session:*"] }
          }
        },
        "prd": {
          "description": "正式環境",
          "production": true,
          "redis": {
            "cache": { "sentinel": { "hosts": ["10.0.1.11:26379", "10.0.1.12:26379"], "masterName": "cache" } }
          }
        }
      }
    }
  }
}
```

- 專案、環境、實例的名稱自己取，只用英文小寫、數字、`-`、`_`；中文名稱或專案代號放進專案的 `aliases`
- 專案與環境都可以加 `description`（AI 問你要選哪個時會列出來）；環境可以加 `aliases`，例如 `["QA", "測試站"]`，你這樣稱呼時 AI 就知道是哪個環境
- `repos` 填這個專案的 repo 資料夾名稱，在該 repo 裡查詢時，AI 會自動選這個專案
- 單機或主從填 `host`（`port` 預設 6379）；Sentinel 填 `sentinel.hosts` 與 `sentinel.masterName`，不填 `host`
- `db` 預設 0；有 ACL 帳號時填 `username`；不需要密碼時加 `"auth": "none"`
- 要 TLS 時加 `"tls": true`，需要時再加 `"sni"`、`"cacert"`（CA 憑證路徑）
- 同一個環境有多台時，填 `description` 與 `keys`，AI 才能依 key 判斷要查哪一台
- 正式環境加 `"production": true`，AI 只在你明確指名時才查
- **不要把密碼寫進這個檔**

## 3. 設定密碼環境變數

變數名稱：`SC_REDIS_PASSWORD_<專案>_<環境>_<實例>`，全部大寫、`-` 換成 `_`，例如 `starmall / rd / session` → `SC_REDIS_PASSWORD_STARMALL_RD_SESSION`；Sentinel 自己也有密碼時，另外設 `SC_REDIS_SENTINEL_PASSWORD_<專案>_<環境>_<實例>`。`"auth": "none"` 的實例不用設

多台用同一組密碼時，可以在這幾台的設定都加上同一個 `"passwordEnv": "SC_REDIS_PASSWORD_STARMALL_RD"`，只設這一個變數

下面以 `SC_REDIS_PASSWORD_STARMALL_RD_SESSION` 為例，執行後貼上密碼，畫面不會顯示

Windows（PowerShell），設完不用重開：

```powershell
[Environment]::SetEnvironmentVariable("SC_REDIS_PASSWORD_STARMALL_RD_SESSION", [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR((Read-Host "貼上 Redis 密碼" -AsSecureString))), "User")
```

Linux／macOS 的密碼存在獨立的 `~/.config/sc-redis.env`，權限 600 只有自己讀得到，再由 shell 啟動時載入；不直接寫進 `~/.profile`、`~/.zshenv`，這類檔案通常其他人也讀得到，也常被同步到 dotfiles repo

第一次設定時，先加上載入那一行（只要做一次）：

```bash
echo '[ -f ~/.config/sc-redis.env ] && . ~/.config/sc-redis.env' >> ~/.profile
```

macOS（zsh）把 `~/.profile` 換成 `~/.zshenv`

之後每個密碼變數執行一次：

Linux（bash）：

```bash
read -rsp "貼上 Redis 密碼：" k && mkdir -p ~/.config && (umask 077; printf 'export SC_REDIS_PASSWORD_STARMALL_RD_SESSION=%q\n' "$k" >> ~/.config/sc-redis.env) && chmod 600 ~/.config/sc-redis.env && unset k
```

macOS（zsh）：

```bash
read -rs "k?貼上 Redis 密碼：" && mkdir -p ~/.config && (umask 077; printf 'export SC_REDIS_PASSWORD_STARMALL_RD_SESSION=%q\n' "$k" >> ~/.config/sc-redis.env) && chmod 600 ~/.config/sc-redis.env && unset k
```

Linux 設完要登出桌面再登入，macOS 新開終端機即可；之後**從終端機**啟動 AI 工具，從應用程式選單開的通常讀不到這個變數

- 密碼含引號、空白等特殊字元也能照常設定
- 重新設定同一個變數會多一行，以最後一行為準；可以順手刪掉舊的那行
- 以前照舊版說明把 `export SC_REDIS_...` 寫在 `~/.profile` 或 `~/.zshenv` 的，請把那幾行搬到 `~/.config/sc-redis.env`，並從原檔刪除

不再使用某台 Redis 時，移除它的變數：

- Windows（PowerShell）：`[Environment]::SetEnvironmentVariable("SC_REDIS_PASSWORD_STARMALL_RD_SESSION", $null, "User")`
- Linux／macOS：刪掉 `~/.config/sc-redis.env` 裡對應的 `export` 那一行

## 4. 驗證

直接跟 AI 說「測試 starmall rd session 的 redis 連線」，AI 會執行 `PING`、`INFO`、`DBSIZE`，並回報版本、角色與 key 數量
