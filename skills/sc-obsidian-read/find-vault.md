# 找到 vault

本機設定檔 `~/.config/obsidian-vault.json`（Windows 為 `%USERPROFILE%\.config\obsidian-vault.json`）不存在、讀不到或路徑已失效時，照這份引導使用者選定 vault；sc-obsidian-read 與 sc-obsidian-record 共用

設定檔只有一個欄位，各 AI 工具共用，不放進 skill 的 repo：

```json
{ "vault": "/home/you/obsidian-notes" }
```

1. 讀 Obsidian 官方的 vault 清單 `obsidian.json`，取出 `vaults` 裡每個項目的 `path`，只留資料夾還存在的
   - Linux：`~/.config/obsidian/`；Flatpak 版：`~/.var/app/md.obsidian.Obsidian/config/obsidian/`
   - macOS：`~/Library/Application Support/obsidian/`
   - Windows：`%APPDATA%\obsidian\`
2. 依找到的數量處理：
   - **多個**：列出讓使用者選
     - `open: true`（目前在 Obsidian 開著）的排第一並標為建議，其餘依 `ts`（最近開啟時間）由新到舊
     - 根目錄有 `_vault規約.md` 的，註明「有 vault 規約」
     - 工具有選項式提問（例如 Claude Code 的 AskUserQuestion）就用它，沒有就列出編號請使用者回覆；也接受使用者自己輸入路徑
   - **只有一個**：直接使用，並用一句話告知是哪個
   - **沒有**（找不到 `obsidian.json`，或清單裡的資料夾都不存在）：請使用者提供路徑
3. 若選定的 vault 根目錄沒有 `_vault規約.md` 時，則提醒一句：sc-obsidian-record 依這份規約決定寫入位置與格式，沒有它時無法寫入筆記
4. 選定 vault 後，另外詢問使用者是否要把路徑存進設定檔，並列出設定檔的完整路徑與要寫入的內容；只有一個 vault 時也要問
   - **同意**：才寫入設定檔，只寫 `vault` 這一個欄位，路徑用這台電腦的原生格式，不動同資料夾的其他檔案；寫完用一句話告知寫到哪裡
   - **不同意**：只在這次對話使用這個路徑，不寫任何檔案；下次使用時會再引導一次
