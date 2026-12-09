#!/usr/bin/env node
// 查詢 skills.sh 上每個 skill 的安全稽核結果，列出需要處理的項目
//
// 用法：node scripts/check-skill-audits.mjs [--report <檔案>]
//   --report  另外把 Markdown 報告寫到檔案（GitHub Actions 用來開 issue）
//
// 結束代碼：0 沒有異常、1 有異常、2 腳本本身執行失敗
// 在 GitHub Actions 裡執行時，會把異常數寫進 GITHUB_OUTPUT 的 anomalies
//
// 只用 Node.js 20 以上的內建模組
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SKILLS_DIR = path.join(REPO_ROOT, 'skills')
const API = 'https://skills.sh/api/v1/skills/audit'
const BAD_RISK = new Set(['HIGH', 'CRITICAL'])
// 修改後超過這個天數還沒有重新稽核，就當成異常，避免問題被一次無關的修改蓋過
const PENDING_DAYS = 14

function git(...args) {
  return execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8' }).trim()
}

// 依序從 GITHUB_REPOSITORY、origin 的網址取得 owner/repo
function repoSource() {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY
  const url = git('remote', 'get-url', 'origin')
  const m = url.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/)
  if (!m) throw new Error(`無法從 origin 網址判斷 GitHub repo：${url}`)
  return m[1]
}

function listSkills() {
  return fs.readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(SKILLS_DIR, d.name, 'SKILL.md')))
    .map((d) => d.name)
    .sort()
}

// 該 skill 資料夾最後一次 commit 的時間；GitHub Actions 要用 fetch-depth: 0 才拿得到完整歷史
function lastChanged(skill) {
  const iso = git('log', '-1', '--format=%cI', '--', `skills/${skill}`)
  return iso ? new Date(iso) : null
}

async function fetchAudit(source, skill) {
  const url = `${API}/${source}/${skill}`
  for (let attempt = 1; ; attempt++) {
    let res
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { accept: 'application/json' } })
    } catch (e) {
      if (attempt >= 3) throw new Error(`${skill}：無法連線 skills.sh（${e.message}）`)
      await new Promise((r) => setTimeout(r, attempt * 3000))
      continue
    }
    if (res.status === 404) return null
    if (res.ok) return res.json()
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      const wait = Number(res.headers.get('retry-after')) || attempt * 3
      await new Promise((r) => setTimeout(r, wait * 1000))
      continue
    }
    throw new Error(`${skill}：skills.sh 回應 HTTP ${res.status}`)
  }
}

const isBad = (a) => a.status === 'fail' || BAD_RISK.has(a.riskLevel)
const fmtTime = (d) => d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC'

async function main() {
  const { values } = parseArgs({ options: { report: { type: 'string' } } })
  const source = repoSource()
  const skills = listSkills()

  const anomalies = [] // 稽核晚於最後修改，結果仍是 fail 或 HIGH 以上
  const pending = [] // 有問題，但稽核早於最後修改，等重新稽核
  const unaudited = [] // skills.sh 還沒有稽核
  const notes = [] // warn 或 MEDIUM，只列出供參考

  for (const skill of skills) {
    const changed = lastChanged(skill)
    const data = await fetchAudit(source, skill)
    if (!data || !data.audits?.length) { unaudited.push(skill); continue }
    for (const a of data.audits) {
      const audited = new Date(a.auditedAt)
      const row = {
        skill, provider: a.provider, status: a.status, risk: a.riskLevel || '-',
        summary: a.summary, audited, changed,
        link: `https://skills.sh/${source}/${skill}/security/${a.slug}`,
      }
      if (isBad(a)) {
        const waitingDays = changed && audited < changed ? (Date.now() - changed) / 86400000 : null
        if (waitingDays === null) anomalies.push(row)
        else if (waitingDays > PENDING_DAYS) anomalies.push({ ...row, stale: true })
        else pending.push(row)
      } else if (a.status === 'warn' || a.riskLevel === 'MEDIUM') {
        notes.push(row)
      }
    }
  }

  const lines = [`# skills.sh 稽核結果：${source}`, '', `檢查時間：${fmtTime(new Date())}，共 ${skills.length} 個 skill`, '']
  const table = (rows, withChanged) => {
    lines.push(withChanged
      ? '| skill | 稽核 | 結果 | 風險 | 稽核時間 | 最後修改 | 報告 |\n| --- | --- | --- | --- | --- | --- | --- |'
      : '| skill | 稽核 | 結果 | 風險 | 稽核時間 | 報告 |\n| --- | --- | --- | --- | --- | --- |')
    for (const r of rows) {
      const cells = [r.stale ? `⏳ ${r.skill}` : r.skill, r.provider, r.status, r.risk, fmtTime(r.audited)]
      if (withChanged) cells.push(r.changed ? fmtTime(r.changed) : '-')
      cells.push(`[查看](${r.link})`)
      lines.push(`| ${cells.join(' | ')} |`)
    }
    lines.push('')
  }

  if (anomalies.length) {
    lines.push('## 需要修正', '', '稽核時間晚於最後一次修改，代表目前的內容仍被判定有風險；標記 ⏳ 的是修改後超過 ' + PENDING_DAYS + ' 天仍未重新稽核，請確認問題是否已經處理：', '')
    table(anomalies, true)
  }
  if (pending.length) {
    lines.push('## 已修改，等待重新稽核', '', `最後一次修改晚於稽核時間，結果反映的是舊版內容；修改後超過 ${PENDING_DAYS} 天仍未重新稽核時，會改列為需要修正：`, '')
    table(pending, true)
  }
  if (notes.length) {
    lines.push('## 參考（warn 或 MEDIUM）', '')
    table(notes, false)
  }
  if (unaudited.length) {
    lines.push('## 尚未稽核', '', `${unaudited.join('、')}：第一次有人安裝後才會產生稽核`, '')
  }
  if (!anomalies.length && !pending.length && !notes.length && !unaudited.length) {
    lines.push('所有 skill 的稽核都正常')
  }

  const report = lines.join('\n')
  process.stdout.write(report + '\n')
  if (values.report) fs.writeFileSync(values.report, report + '\n')
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `anomalies=${anomalies.length}\n`)
  process.exitCode = anomalies.length ? 1 : 0
}

main().catch((e) => {
  process.stderr.write(`執行失敗：${e.message}\n`)
  process.exitCode = 2
})
