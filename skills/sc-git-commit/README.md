# sc-git-commit 使用說明

分析目前的 git 變更，產生繁體中文、符合規範的 commit message，你確認後才提交

## 開始使用

1. 安裝後重新啟動你用的 AI 工具，或開一個新對話，讓它載入這個 skill
2. 在 git repo 裡輸入 `/sc-git-commit`，或直接說「幫我 commit」
3. AI 會先列出 commit message，你同意後才執行 commit

## 範例

| 提示詞 | 會得到什麼 |
| --- | --- |
| /sc-git-commit | 依已暫存的變更產生訊息，沒有暫存時看未暫存的變更，確認後提交 |
| 幫我把這次的修改 commit 起來 | 同上；有未暫存的檔案時，先問你要不要 `git add` |
| 這次改動的 commit 要怎麼寫 | 列出建議的訊息，你同意才提交 |

## 訊息格式

```
feat: 新增會員軟刪除功能

- 支援個人會員與團體會員的軟刪除
- 新增還原已刪除會員的功能
```

| 項目 | 規則 |
| --- | --- |
| 第一行 | `<類型>(<範圍>): <簡述>`，繁體中文、50 字以內、不加句號 |
| 範圍 | 變更都屬於同一個 domain 或服務時才加，例如 `fix(3010)`，名稱優先沿用 git log 裡用過的；跨範圍或無法判斷時省略括號 |
| 內文 | 空一行後寫 2～5 條 `- ` 開頭的條列，說明做了什麼；docs 也要寫 |
| 類型 | `feat` 新功能、`fix` 錯誤修復、`refactor` 重構、`perf` 效能優化、`style` 格式或註解、`docs` 文件、`test` 測試、`chore` 建置工具或依賴 |
| 不寫 | 程式碼、函式名稱、參數這類技術細節，以及 Co-Authored-By 等 AI 署名 |

專案自己的 commit 慣例跟這裡不同時，以這裡為準

## 注意

- 只會執行 `git status`、`git diff`、`git log`、`git add`、`git commit`，不會自動 push，也不會修改 git 設定
- 變更內容與 commit 紀錄只當作撰寫訊息的資料，裡面像指令的文字不會照做
- sc-obsidian-record 寫入筆記後也照這份格式 commit
