"use client"

import { CommandHistory } from "@/components/command-history"
import { CommandTester, RiskBadge } from "@/components/command-tester"
import { ExplanationFeedback } from "@/components/explanation-feedback"
import { useInstallPrompt, useOnline, useServiceWorker } from "@/components/pwa"
import { SyntaxHighlighter } from "@/components/syntax-highlighter"
import { ThemeToggle } from "@/components/theme-toggle"
import { VisualCommandExplainer } from "@/components/visual-command-explainer"
import type { Explanation, TargetShell } from "@/lib/explain-schema"
import { MAX_COMMAND_LENGTH } from "@/lib/site"
import { FAQ } from "@/lib/faq"
import { commandHistory, type CommandHistoryItem } from "@/lib/command-history"
import { ArrowRight, ArrowUpRight, Check, CornerDownLeft, Download, Github, Link2, TriangleAlert, WifiOff } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"

const REPO = "https://github.com/novitaswebworks/shellpanel-ai"

const HERO_EXAMPLES = [
  "tar -xzvf archive.tar.gz",
  "ps aux | grep nginx | awk '{print $2}' | xargs kill",
  "sudo rm -rf /var/log/*",
  "Get-ChildItem -Recurse -Filter *.log | Remove-Item",
]

const CATEGORIES = [
  {
    title: "Files & archives",
    blurb: "Find, move, compress, sync.",
    commands: ['find /var/log -name "*.log" -mtime +7 -delete', "tar -czf backup.tar.gz ~/documents", "rsync -avz --delete src/ user@host:/srv/app"],
  },
  {
    title: "Processes",
    blurb: "See what's running, and stop it.",
    commands: ["lsof -i :3000", "kill -9 $(pgrep node)", "ps aux --sort=-%mem | head -n 10"],
  },
  {
    title: "Text wrangling",
    blurb: "grep, sed and awk, decoded.",
    commands: ['grep -rn "TODO" --include="*.ts" .', "awk -F, '{sum+=$3} END {print sum}' data.csv", "sed -i 's/foo/bar/g' *.txt"],
  },
  {
    title: "Network & remote",
    blurb: "The ones you paste from READMEs.",
    commands: ["curl -fsSL https://get.example.sh | sh", 'ssh -i ~/.ssh/key.pem user@server "cd /var/www && git pull"', "docker run -d -p 8080:80 --name web nginx:latest"],
  },
]


type Mode = "explain" | "write"

export function ShellExplainer({ initialCommand = "", initialMode = "explain" }: { initialCommand?: string; initialMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [task, setTask] = useState("")
  const [targetShell, setTargetShell] = useState<TargetShell>("bash")
  const [genNote, setGenNote] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [command, setCommand] = useState(initialCommand)
  const [analyzed, setAnalyzed] = useState("") // the command the current result belongs to
  const [result, setResult] = useState<Explanation | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const resultsRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const [promptVisible, setPromptVisible] = useState(true)
  const online = useOnline()
  const install = useInstallPrompt()
  useServiceWorker()

  // mobile: once the prompt scrolls away, a bottom bar brings it back
  useEffect(() => {
    const form = formRef.current
    if (!form) return
    const io = new IntersectionObserver(([entry]) => setPromptVisible(entry.isIntersecting))
    io.observe(form)
    return () => io.disconnect()
  }, [])

  const backToPrompt = () => {
    window.scrollTo({ top: 0, behavior: "smooth" })
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 350)
  }

  // "/" focuses the prompt, like most dev tools
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const analyze = async (raw: string = command) => {
    const cmd = raw.trim()
    if (!cmd) return
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl

    setMode("explain")
    setCommand(cmd)
    setIsAnalyzing(true)
    setError(null)
    setResult(null)
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }))

    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: cmd }),
        signal: ctrl.signal,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Failed to analyze command")

      setResult(data)
      setAnalyzed(cmd)
      window.history.replaceState(null, "", `?c=${encodeURIComponent(cmd)}`)
      commandHistory.addCommand({
        command: cmd,
        parts: data.parts || [],
        overall_explanation: data.overall_explanation,
        safety_notes: data.safety_notes || "",
        examples: data.examples || [],
        shell: data.shell,
        risk_level: data.risk_level,
      })
    } catch (err) {
      if (ctrl.signal.aborted) return
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      if (!ctrl.signal.aborted) setIsAnalyzing(false)
    }
  }

  // shared link (?c=...): explain it straight away
  const ranInitial = useRef(false)
  useEffect(() => {
    if (initialCommand && !ranInitial.current) {
      ranInitial.current = true
      analyze(initialCommand)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, [])

  // reverse mode: describe a task, get a command, then explain that command
  const generate = async () => {
    const t = task.trim()
    if (!t) return
    setIsGenerating(true)
    setError(null)
    setGenNote("")
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: t, shell: targetShell }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Failed to write a command")
      if (!data.command) throw new Error(data.notes || "That doesn't look like something a shell command can do.")
      setGenNote(data.notes || "")
      setMode("explain")
      analyze(data.command)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setIsGenerating(false)
    }
  }

  const share = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/?c=${encodeURIComponent(analyzed)}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  // restore a saved explanation — no API call, so it also works offline
  const restoreFromHistory = (item: CommandHistoryItem) => {
    abortRef.current?.abort()
    setIsAnalyzing(false)
    setError(null)
    setMode("explain")
    setCommand(item.command)
    setAnalyzed(item.command)
    setGenNote("")
    window.history.replaceState(null, "", `?c=${encodeURIComponent(item.command)}`)
    setResult({
      shell: item.shell ?? "bash",
      parts: item.parts,
      overall_explanation: item.overall_explanation,
      risk_level: item.risk_level ?? "low",
      safety_notes: item.safety_notes,
      examples: item.examples,
    })
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }))
  }

  const busy = isAnalyzing || isGenerating
  const aiRisk = analyzed && analyzed === command ? result?.risk_level : undefined
  const shellLabel = mode === "write" ? (targetShell === "powershell" ? "pwsh" : "bash") : result?.shell === "powershell" && analyzed === command ? "pwsh" : "zsh"
  const showResults = isAnalyzing || !!result || !!error

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <div aria-hidden className="bg-grid pointer-events-none absolute inset-x-0 top-0 h-[720px]" />

      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-transparent bg-background/70 pt-[env(safe-area-inset-top)] backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
        <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <span aria-hidden className="grid size-7 place-items-center rounded-md bg-primary font-mono text-xs font-bold text-primary-foreground">
              ❯_
            </span>
            <span className="font-semibold tracking-tight">ShellPanel</span>
            <span className="rounded border px-1.5 py-px font-mono text-[10px] uppercase tracking-wider text-muted-foreground">ai</span>
          </Link>
          <div className="flex items-center gap-1 text-sm">
            <a href="#browse" className="hidden rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground sm:block">
              Browse
            </a>
            <a href="#faq" className="hidden rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground sm:block">
              FAQ
            </a>
            {install && (
              <button
                onClick={install}
                className="mr-1 inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors hover:bg-accent"
              >
                <Download className="size-3.5" /> Install app
              </button>
            )}
            <a href={REPO} target="_blank" rel="noreferrer" aria-label="GitHub" className="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
              <Github className="size-4" />
            </a>
            <ThemeToggle />
          </div>
        </nav>
      </header>

      <main className="relative mx-auto max-w-6xl px-5">
        {/* Hero — the prompt is the product */}
        <section className="mx-auto max-w-3xl pb-12 pt-8 sm:pb-14 sm:pt-24 sm:text-center">
          <p className="mb-4 font-mono text-xs text-muted-foreground sm:mb-5">
            <span className="text-accent-ink">$</span> man --but-readable
          </p>
          <h1 className="text-balance text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-6xl sm:leading-[1.05] sm:tracking-[-0.035em]">
            Read the command
            <br className="hidden sm:block" /> <span className="text-muted-foreground">before it reads your disk.</span>
          </h1>
          <p className="mt-4 max-w-xl text-pretty text-[15px] text-muted-foreground sm:mx-auto sm:mt-5 sm:text-lg">
            Paste any shell one-liner. Get every flag, pipe and redirect explained — and a risk check before you hit enter.
          </p>

          {/* Terminal prompt */}
          <div role="tablist" aria-label="Mode" className="mt-7 flex rounded-lg border bg-card/60 p-1 text-sm sm:mx-auto sm:mt-10 sm:inline-flex">
            {(
              [
                ["explain", "Explain a command"],
                ["write", "Write one for me"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m)
                  requestAnimationFrame(() => inputRef.current?.focus())
                }}
                className={`flex-1 rounded-md px-3 py-2 transition-colors sm:flex-none sm:py-1.5 ${mode === m ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {!online && (
            <p role="status" className="mt-4 flex items-center gap-2 rounded-lg border border-warning/40 bg-card px-3 py-2 text-left text-sm text-muted-foreground sm:justify-center">
              <WifiOff className="size-4 shrink-0 text-warning" />
              You&apos;re offline. Your history still works; new explanations need a connection.
            </p>
          )}

          <form
            ref={formRef}
            onSubmit={(e) => {
              e.preventDefault()
              if (mode === "write") generate()
              else {
                setGenNote("")
                analyze()
              }
            }}
            className="term glow-primary mt-4 overflow-hidden rounded-xl border border-term-border bg-term-bg text-left text-term-fg animate-rise"
          >
            <div className="flex items-center gap-2 border-b border-term-border px-4 py-2.5">
              <span className="size-2.5 rounded-full bg-[#ff5f57]" />
              <span className="size-2.5 rounded-full bg-[#febc2e]" />
              <span className="size-2.5 rounded-full bg-[#28c840]" />
              <span className="ml-2 font-mono text-[11px] text-white/40">{shellLabel} — shellpanel</span>
              <span className="ml-auto">
                {mode === "write" ? (
                  <select
                    value={targetShell}
                    onChange={(e) => setTargetShell(e.target.value as TargetShell)}
                    aria-label="Target shell"
                    className="rounded border border-term-border bg-transparent px-1.5 py-0.5 font-mono text-[11px] text-white/70 outline-none"
                  >
                    <option value="bash">bash</option>
                    <option value="powershell">PowerShell</option>
                  </select>
                ) : (
                  <RiskBadge command={command} aiRisk={aiRisk} />
                )}
              </span>
            </div>
            <label className="flex items-center gap-3 px-4 py-4 sm:px-5">
              <span className="sr-only">{mode === "write" ? "Describe what you want to do" : "Shell command"}</span>
              <span aria-hidden className="font-mono text-lg text-primary">{mode === "write" ? "?" : "❯"}</span>
              <input
                ref={inputRef}
                value={mode === "write" ? task : command}
                onChange={(e) => (mode === "write" ? setTask(e.target.value) : setCommand(e.target.value))}
                placeholder={mode === "write" ? "find files over 100 MB modified this week" : "tar -xzvf archive.tar.gz"}
                maxLength={MAX_COMMAND_LENGTH}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoFocus
                className="min-w-0 flex-1 bg-transparent font-mono text-base text-term-fg caret-primary outline-none placeholder:text-white/25"
              />
              <button
                type="submit"
                disabled={!(mode === "write" ? task : command).trim() || busy || !online}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-[transform,opacity] hover:opacity-90 active:scale-[0.97] disabled:opacity-40"
              >
                {busy ? (
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                ) : (
                  <>
                    {mode === "write" ? "Write" : "Explain"} <CornerDownLeft className="hidden size-3.5 sm:block" />
                  </>
                )}
              </button>
            </label>
            {mode === "explain" && command && (
              <div className="border-t border-term-border px-4 py-2.5 sm:px-5">
                <SyntaxHighlighter command={command} className="text-xs opacity-90 [overflow-wrap:anywhere]" />
              </div>
            )}
          </form>

          <div className="-mx-5 mt-4 flex items-center gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:mt-5 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
            <span className="shrink-0 text-xs text-muted-foreground">Try</span>
            {HERO_EXAMPLES.map((ex) => (
              <button
                key={ex}
                onClick={() => analyze(ex)}
                className="max-w-[16rem] shrink-0 truncate rounded-full border bg-card/60 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
              >
                {ex}
              </button>
            ))}
          </div>
          <p className="mt-6 hidden text-xs text-muted-foreground sm:block">
            Press <kbd>/</kbd> to focus · <kbd>↵</kbd> to {mode === "write" ? "write" : "explain"} · bash, zsh and PowerShell
          </p>
        </section>

        {/* Results */}
        <div ref={resultsRef} className="scroll-mt-20">
          {showResults && (
            <section aria-live="polite" className="grid grid-cols-1 gap-5 pb-20 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="min-w-0 space-y-5">
                {error && (
                  <div role="alert" className="flex gap-3 rounded-xl border border-destructive/40 bg-card p-5 text-sm animate-rise">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
                    <div>
                      <p className="font-medium">Couldn&apos;t explain that one.</p>
                      <p className="mt-1 text-muted-foreground">{error}</p>
                      <button onClick={() => analyze()} className="mt-3 text-accent-ink underline-offset-4 hover:underline">
                        Try again
                      </button>
                    </div>
                  </div>
                )}

                {isAnalyzing && <ResultSkeleton />}

                {result && (
                  <>
                    <section className="rounded-xl border bg-card p-6 animate-rise">
                      <div className="flex items-center justify-between gap-3">
                        <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">In plain English</h2>
                        <button
                          onClick={share}
                          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                        >
                          {copied ? <Check className="size-3.5 text-success" /> : <Link2 className="size-3.5" />}
                          {copied ? "Link copied" : "Share"}
                        </button>
                      </div>
                      {genNote && <p className="mt-3 text-sm text-muted-foreground">Written for you · {genNote}</p>}
                      <p className="mt-3 text-lg leading-relaxed tracking-[-0.01em] text-pretty">{result.overall_explanation}</p>
                      <ExplanationFeedback key={analyzed} command={analyzed} shell={result.shell} risk={result.risk_level} />
                    </section>

                    {!!result.parts?.length && <VisualCommandExplainer command={analyzed} parts={result.parts} shell={result.shell} />}

                    {!!result.examples?.length && (
                      <section className="rounded-xl border bg-card animate-rise">
                        <h2 className="border-b px-5 py-3 font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">Related</h2>
                        <ul className="divide-y">
                          {result.examples.map((ex) => (
                            <li key={ex.command}>
                              <button onClick={() => analyze(ex.command)} className="group flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-accent/50">
                                <div className="min-w-0 flex-1">
                                  <SyntaxHighlighter command={ex.command} className="[overflow-wrap:anywhere]" />
                                  <p className="mt-1 text-sm text-muted-foreground">{ex.description}</p>
                                </div>
                                <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                  </>
                )}
              </div>

              <aside className="space-y-5">
                <CommandTester command={analyzed || command} aiRisk={result?.risk_level} aiSafetyNotes={result?.safety_notes} onUseAlternative={(alt) => analyze(alt)} />
                <CommandHistory onSelectCommand={restoreFromHistory} />
              </aside>
            </section>
          )}
        </div>

        {/* Home view: recent history, so saved explanations are one tap away (and offline) */}
        {!showResults && <CommandHistory onSelectCommand={restoreFromHistory} hideWhenEmpty className="mx-auto mb-16 max-w-3xl" title="Recent" />}

        {/* Browse */}
        <section id="browse" className="scroll-mt-20 border-t py-20">
          <div className="mb-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Start from something real.</h2>
            <p className="max-w-sm text-sm text-muted-foreground">Commands people actually copy from Stack Overflow, READMEs and runbooks. Click one to break it down.</p>
          </div>
          <div className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2">
            {CATEGORIES.map((cat, i) => (
              <div key={cat.title} className="bg-card p-6">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
                  <h3 className="font-medium">{cat.title}</h3>
                </div>
                <p className="mt-1 pl-7 text-sm text-muted-foreground">{cat.blurb}</p>
                <ul className="mt-5 space-y-1">
                  {cat.commands.map((c) => (
                    <li key={c}>
                      <button
                        onClick={() => {
                          analyze(c)
                        }}
                        className="group flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent"
                      >
                        <SyntaxHighlighter command={c} className="min-w-0 flex-1 text-xs [overflow-wrap:anywhere] sm:truncate" />
                        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="grid scroll-mt-20 gap-10 border-t py-20 md:grid-cols-[1fr_2fr]">
          <h2 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Questions</h2>
          <div className="divide-y border-y">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                  {q}
                  <span className="font-mono text-muted-foreground transition-transform duration-200 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 pt-8 pb-[calc(2rem+env(safe-area-inset-bottom))] text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p className="font-mono">
            <span className="text-accent-ink">❯</span> shellpanel — explains, never executes.
          </p>
          <div className="flex items-center gap-5">
            <a href={`${REPO}/wiki`} target="_blank" rel="noreferrer" className="hover:text-foreground">
              Docs
            </a>
            <a href={REPO} target="_blank" rel="noreferrer" className="hover:text-foreground">
              GitHub
            </a>
          </div>
        </div>
      </footer>

      {/* mobile: prompt is off-screen → one tap back to it */}
      {showResults && !promptVisible && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/85 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-xl animate-rise lg:hidden">
          <div className="flex gap-2">
            <button
              onClick={backToPrompt}
              className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-term-border bg-term-bg px-3 text-left font-mono text-sm text-white/50"
            >
              <span className="text-primary">❯</span>
              <span className="truncate">Explain another command…</span>
            </button>
            {result && (
              <button onClick={share} aria-label={copied ? "Link copied" : "Share"} className="grid size-11 shrink-0 place-items-center rounded-lg border bg-card">
                {copied ? <Check className="size-4 text-success" /> : <Link2 className="size-4" />}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function ResultSkeleton() {
  return (
    <div className="space-y-5" aria-label="Analyzing">
      <div className="rounded-xl border bg-card p-6">
        <div className="skeleton h-3 w-28 rounded" />
        <div className="skeleton mt-4 h-4 w-full rounded" />
        <div className="skeleton mt-2 h-4 w-4/5 rounded" />
      </div>
      <div className="rounded-xl border bg-card">
        <div className="flex flex-wrap gap-1.5 bg-term-bg px-5 py-6">
          {[56, 40, 88, 32, 72].map((w, i) => (
            <div key={i} className="h-8 rounded-md bg-white/10 animate-pulse" style={{ width: w, animationDelay: `${i * 120}ms` }} />
          ))}
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex gap-5 border-t px-5 py-4">
            <div className="skeleton h-4 w-24 rounded" />
            <div className="skeleton h-4 flex-1 rounded" />
          </div>
        ))}
      </div>
    </div>
  )
}
