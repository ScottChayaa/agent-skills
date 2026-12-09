# agent-skills

個人維護的 AI agent skills，Claude Code、Codex、Gemini CLI 等工具共用，用 [skills CLI](https://github.com/vercel-labs/skills) 從這個 repo 安裝

## Skill 清單

| Skill | 用途 | 文件 | 備註 |
| --- | --- | --- | --- |
| sc-git-commit | 分析目前的 git 變更，產生繁體中文、符合規範的 commit message | [使用說明](skills/sc-git-commit/README.md) | 可用 `/sc-git-commit` 呼叫；要求提交時 AI 也會自動套用 |
| sc-obsidian-read | 從 Obsidian vault 找出與目前任務相關的筆記，整理成參考摘要再做事 | [使用說明](skills/sc-obsidian-read/README.md) | 第一次使用時引導設定 vault 路徑 |
| sc-obsidian-record | 把對話整理成 Obsidian 筆記或工作日誌，確認大綱後寫入並 commit | [使用說明](skills/sc-obsidian-record/README.md) | 要和 sc-obsidian-read、sc-git-commit 一起安裝 |
| sc-go-zero | go-zero 開發規範：契約先行、用 goctl 產生骨架、業務邏輯只寫在 logic | [使用說明](skills/sc-go-zero/README.md) | 需要 goctl；有 Context7 MCP 時會用它查最新文件 |
| sc-redis | 用 redis-cli 唯讀查詢 Redis（單機、主從、Sentinel）：找 key、看值與 TTL；連線依專案／環境／實例管理，一句話就能新增 | [使用說明](skills/sc-redis/README.md) | 需要 redis-cli，沒裝時會引導安裝；密碼放環境變數，見 [SETUP](skills/sc-redis/SETUP.md) |

## 安裝

### 準備環境

- Node.js 20 以上（用來執行 `npx`）

### 安裝 skill

```bash
npx skills add ScottChayaa/agent-skills
```

依畫面選擇要裝的 skill 與 AI 工具，安裝範圍（Installation scope）選 **Global**，所有專案都能用

不想逐項選擇時，一次裝好全部 5 個：

```bash
npx skills add ScottChayaa/agent-skills -g -s sc-git-commit -s sc-obsidian-read -s sc-obsidian-record -s sc-go-zero -s sc-redis -y
```

- 安裝後重新啟動 AI 工具，或開一個新對話，新的 skill 才會載入
- sc-obsidian-record 會讀 sc-obsidian-read 與 sc-git-commit 的檔案，三個要裝在同一個範圍

## 更新

```bash
npx skills update --global <skill-name>
```

## 移除

```bash
npx skills remove --global <skill-name>
```

`<skill-name>` 換成「Skill 清單」裡的名稱，例如 `sc-git-commit`；多個用空白隔開

## 維護

- skill 名稱一律加 `sc-` 前綴，跟官方或其他人的 skill 區分，也避免安裝時撞名
- 每個 skill 放在 `skills/<名稱>/`，有 `SKILL.md`（給 AI 讀）與 `README.md`（給人讀的使用說明）；需要事先設定的，另外寫 `SETUP.md`
- skill 之間引用檔案時用相對路徑，例如 `../sc-git-commit/SKILL.md`，不寫死安裝位置
- 新增 skill 後，更新上面的「Skill 清單」
- 這是公開 repo，不放任何機密；vault 路徑、API Key 這類資料一律存在各自電腦的設定檔或環境變數

## 安全稽核

skills.sh 會對每個 skill 做安全稽核（Gen Agent Trust Hub、Socket、Snyk 等），結果顯示在 `https://skills.sh/ScottChayaa/agent-skills/<skill 名稱>`

- 稽核在 skill 第一次被安裝後幾分鐘內產生；之後修改內容，不會馬上重新稽核，網站上會先顯示舊版的結果
- `.github/workflows/skill-audits.yml` 每天台灣時間 09:00 檢查一次，有需要修正的 skill 時開一個 `skill-audit` 標籤的 issue 並通知你；全部恢復正常後自動關閉；也可以在 GitHub 的 Actions 頁面手動執行
- 在本機檢查：`node scripts/check-skill-audits.mjs`
- 判斷方式：

  | 狀況 | 分類 |
  | --- | --- |
  | fail 或 HIGH、CRITICAL，且稽核晚於該 skill 最後一次修改 | 需要修正，會開 issue |
  | 同上，但修改晚於稽核 | 等待重新稽核，不通知；超過 14 天仍未重新稽核時改列為需要修正 |
  | warn 或 MEDIUM | 列在報告中參考，不通知 |
