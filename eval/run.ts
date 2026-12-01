/**
 * ShellPanel accuracy eval — deterministic, no AI judge.
 *
 *   pnpm eval            score the committed snapshot (0 AI calls, 0 network for cached items)
 *   pnpm eval --refresh  re-ask the AI for every command (32 calls, throttled) and re-fetch explainshell
 *
 * Inputs: eval/commands.json (command + hand-labelled expected risk).
 * Snapshot: eval/snapshot.json (AI answers + explainshell counts) — committed so numbers are reproducible.
 * Man pages: fetched once per program from man.archlinux.org into eval/.cache (gitignored).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { commandTester, maxRisk, type RiskLevel } from "../lib/command-tester"
import type { Explanation } from "../lib/explain-schema"
import { lookupFlag, manCandidates, parseManPage, type ParsedManPage } from "../lib/manpage"
import { makeAnalyzer } from "../lib/shell-ast"
import { loadAnalyzerFrom } from "../lib/shell-parser.node"
import { ownersOf } from "../lib/use-man-pages"

const ROOT = join(import.meta.dirname, "..")
const BASE = process.env.EVAL_BASE ?? "https://shellpanel.novitasweb.works"
const REFRESH = process.argv.includes("--refresh")
const UA = "ShellPanel-eval (+https://github.com/novitaswebworks/shellpanel-ai)"
const LEVELS: RiskLevel[] = ["low", "medium", "high", "critical"]

interface Row { cmd: string; risk: RiskLevel }
interface Result extends Row {
  ai: RiskLevel; local: RiskLevel; shown: RiskLevel
  tokens: number; covered: number
  es: { explained: number; unknown: number }
  verified: number; notInMan: number; noPage: number; missing: string[]
}
interface Snapshot { ai: Record<string, Explanation>; explainshell: Record<string, { explained: number; unknown: number }> }

const rows: Row[] = JSON.parse(readFileSync(join(ROOT, "eval/commands.json"), "utf8"))
const snapPath = join(ROOT, "eval/snapshot.json")
const snap: Snapshot = existsSync(snapPath) ? JSON.parse(readFileSync(snapPath, "utf8")) : { ai: {}, explainshell: {} }
const cacheDir = join(ROOT, "eval/.cache")
mkdirSync(cacheDir, { recursive: true })

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
let lastAi = 0
async function explain(cmd: string): Promise<Explanation> {
  if (!REFRESH && snap.ai[cmd]) return snap.ai[cmd]
  await sleep(Math.max(0, lastAi + 7000 - Date.now())) // stay under the API's 10/min limit
  lastAi = Date.now()
  const res = await fetch(`${BASE}/api/explain`, { method: "POST", headers: { "content-type": "application/json", "user-agent": UA }, body: JSON.stringify({ command: cmd }) })
  if (!res.ok) throw new Error(`explain ${res.status} for ${cmd}`)
  return (snap.ai[cmd] = await res.json())
}

async function explainshell(cmd: string) {
  if (!REFRESH && snap.explainshell[cmd]) return snap.explainshell[cmd]
  await sleep(1500) // be polite to a volunteer-run site
  const html = await (await fetch(`https://explainshell.com/explain?cmd=${encodeURIComponent(cmd)}`, { headers: { "user-agent": UA } })).text()
  const command = html.slice(html.indexOf('id="command"'), html.indexOf('id="help"') > 0 ? html.indexOf('id="help"') : undefined)
  return (snap.explainshell[cmd] = {
    explained: (command.match(/<span class="[^"]*" helpref=/g) ?? []).length,
    unknown: (command.match(/<span class="[^"]*\bunknown\b[^"]*"/g) ?? []).length,
  })
}

const manPages = new Map<string, ParsedManPage | null>()
async function manPage(prog: string): Promise<ParsedManPage | null> {
  if (manPages.has(prog)) return manPages.get(prog)!
  const file = join(cacheDir, `${prog}.txt`)
  let text: string | null = existsSync(file) ? readFileSync(file, "utf8") : null
  if (text === null) {
    await sleep(500)
    const res = await fetch(`https://man.archlinux.org/man/${encodeURIComponent(prog)}.txt`, { headers: { "user-agent": UA } })
    text = res.ok ? await res.text() : ""
    writeFileSync(file, text)
  }
  const page = text ? parseManPage(text) : null
  manPages.set(prog, page)
  return page
}

async function main() {
  const analyze = makeAnalyzer(await loadAnalyzerFrom(join(ROOT, "public/wasm"), readFile))
  const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "–")

  const results: Result[] = []
  for (const row of rows) {
    const ai = await explain(row.cmd)
    const es = await explainshell(row.cmd)
    const parsed = analyze(row.cmd)
    const tokens = (parsed?.tokens ?? []).filter((t) => t.type !== "text" && t.text.trim())

    // coverage: is every token of the command explained by some part?
    const covered = tokens.filter((t) => ai.parts.some((p) => p.text.includes(t.text.trim()))).length

    // flags: does each flag the AI explained exist in the real man page?
    const owners = ownersOf(ai.parts)
    let verified = 0, notInMan = 0, noPage = 0
    const missing: string[] = []
    for (const [i, part] of ai.parts.entries()) {
      if (part.type !== "option" || !part.text.trim().startsWith("-")) continue
      const prog = owners[i]
      let page: ParsedManPage | null = null
      for (const candidate of prog ? manCandidates(prog) : []) if ((page = await manPage(candidate))) break // git-log, then git
      if (!page) { noPage++; continue }
      if (lookupFlag(page, part.text).length) verified++
      else { notInMan++; missing.push(`${prog} ${part.text}`) }
    }

    const local = commandTester.testCommand(row.cmd, parsed?.commands).riskLevel
    const shown = maxRisk(local, ai.risk_level)
    results.push({ ...row, ai: ai.risk_level, local, shown, tokens: tokens.length, covered, es, verified, notInMan, noPage, missing })
  }
  writeFileSync(snapPath, JSON.stringify(snap, null, 2) + "\n")

  // ---- report
  const sum = (f: (r: Result) => number) => results.reduce((a, r) => a + f(r), 0)
  const rank = (l: RiskLevel) => LEVELS.indexOf(l)
  const exact = (k: "ai" | "local" | "shown") => results.filter((r) => r[k] === r.risk).length
  const under = results.filter((r) => rank(r.shown) < rank(r.risk))
  const totalTokens = sum((r) => r.tokens)
  const esTotal = sum((r) => r.es.explained + r.es.unknown)

  const report = `# ShellPanel accuracy eval

${results.length} hand-labelled commands · model answers from \`${BASE}\` (snapshot in \`eval/snapshot.json\`) · no AI judge.
Regenerate with \`pnpm eval\` (0 AI calls) or \`pnpm eval --refresh\` (${results.length} AI calls).

## Summary

| Metric | ShellPanel | explainshell |
|---|---|---|
| Tokens explained | **${pct(sum((r) => r.covered), totalTokens)}** (${sum((r) => r.covered)}/${totalTokens}) | **${pct(sum((r) => r.es.explained), esTotal)}** (${sum((r) => r.es.explained)}/${esTotal}) |
| Flags explained by the AI that exist in the real man page | **${pct(sum((r) => r.verified), sum((r) => r.verified + r.notInMan))}** (${sum((r) => r.verified)}/${sum((r) => r.verified + r.notInMan)}; ${sum((r) => r.noPage)} with no Arch man page) | n/a (quotes man pages) |
| Risk level shown = label | **${pct(exact("shown"), results.length)}** (${exact("shown")}/${results.length}) | n/a (no risk rating) |
| …AI alone / local checker alone | ${pct(exact("ai"), results.length)} / ${pct(exact("local"), results.length)} | |
| **Under-rated** (shown lower than label — the dangerous mistake) | **${under.length}** | |

A flag found in the man page shows the AI did not invent it; it does not prove the wording is right — which is why the app shows the man text beside each explanation.
Token counts use each tool's own tokenisation (ShellPanel: tree-sitter-bash; explainshell: its explained vs \`unknown\` spans), so treat the coverage comparison as indicative.

## Per command

| Command | Label | Shown (AI / local) | Tokens | explainshell | Flags not in man |
|---|---|---|---|---|---|
${results
  .map((r) => `| \`${r.cmd.replace(/\|/g, "\\|")}\` | ${r.risk} | ${r.shown === r.risk ? "" : rank(r.shown) < rank(r.risk) ? "⚠️ " : "↑ "}${r.shown} (${r.ai} / ${r.local}) | ${r.covered}/${r.tokens} | ${r.es.explained}/${r.es.explained + r.es.unknown} | ${r.missing.map((m) => `\`${m.replace(/\|/g, "\\|")}\``).join(", ")} |`)
  .join("\n")}
`
  writeFileSync(join(ROOT, "eval/REPORT.md"), report)
  console.log(report.split("## Per command")[0])
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
