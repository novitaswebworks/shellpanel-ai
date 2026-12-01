"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import type { CommandPart } from "@/lib/explain-schema"
import { useManPages } from "@/lib/use-man-pages"
import { cn } from "@/lib/utils"

export type { CommandPart }

const TYPES = new Set(["command", "option", "argument", "pipe", "redirect", "operator"])
const tokVar = (type: string) => `var(--tok-${TYPES.has(type) ? type : "argument"})`

const manUrl = (raw: string, shell?: string, name = raw.replace(/\(\w+\)$/, "")) =>
  shell === "powershell" || /^[A-Z][a-z]+-[A-Z]/.test(name)
    ? `https://learn.microsoft.com/en-us/search/?terms=${encodeURIComponent(name)}`
    : `https://man.archlinux.org/search?q=${encodeURIComponent(name)}&go=Go`

interface VisualCommandExplainerProps {
  command: string
  parts: CommandPart[]
  shell?: string
}

export function VisualCommandExplainer({ command, parts, shell }: VisualCommandExplainerProps) {
  const [active, setActive] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const grounding = useManPages(parts, shell)

  const copy = async () => {
    await navigator.clipboard.writeText(command)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <section aria-labelledby="breakdown-title" className="overflow-hidden rounded-xl border bg-card animate-rise">
      <header className="flex items-center justify-between gap-3 border-b px-5 py-3">
        <h2 id="breakdown-title" className="whitespace-nowrap font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
          Breakdown · {parts.length} tokens
        </h2>
        <button
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          {copied ? "Copied" : <>Copy<span className="hidden sm:inline"> command</span></>}
        </button>
      </header>

      {/* token strip — hover/focus a token to spotlight its explanation */}
      <div className="term flex flex-wrap gap-1.5 bg-term-bg px-5 py-6 font-mono text-sm" onMouseLeave={() => setActive(null)}>
        {parts.map((part, i) => (
          <button
            key={i}
            type="button"
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            aria-describedby={`part-${i}`}
            style={{ "--tok": tokVar(part.type), animationDelay: `${i * 40}ms` } as React.CSSProperties}
            className={cn(
              "animate-rise rounded-md border px-2.5 py-1.5 text-(--tok) transition-all duration-200",
              "border-[color-mix(in_oklch,var(--tok)_30%,transparent)] bg-[color-mix(in_oklch,var(--tok)_10%,transparent)]",
              active !== null && active !== i && "opacity-35",
              active === i && "-translate-y-0.5 bg-[color-mix(in_oklch,var(--tok)_22%,transparent)]",
            )}
          >
            {part.text}
          </button>
        ))}
      </div>

      <ol className="divide-y">
        {parts.map((part, i) => (
          <li
            key={i}
            id={`part-${i}`}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            style={{ "--tok": tokVar(part.type) } as React.CSSProperties}
            className={cn(
              "grid gap-x-5 gap-y-1 px-4 py-3 transition-colors sm:gap-y-1.5 sm:px-5 sm:py-4 sm:grid-cols-[minmax(0,12rem)_1fr]",
              active === i && "bg-accent/60",
              active !== null && active !== i && "opacity-60",
            )}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-(--tok)" />
              {/* phones: token and type on one line; wider screens: stacked in the left column */}
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 sm:block">
                <code className="font-mono text-sm font-medium text-(--tok) [overflow-wrap:anywhere] sm:block">{part.text}</code>
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{part.type}</span>
              </div>
            </div>
            <div className="min-w-0 text-sm leading-relaxed text-foreground/85">
              {part.explanation}
              {/* the real man page text, so the AI's claim can be checked against the source */}
              {grounding[i]?.summary && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  <span className="font-mono text-foreground/60">NAME</span> {grounding[i]!.summary}
                </p>
              )}
              {grounding[i]?.matches && (
                <figure className="mt-2.5 rounded-md border-l-2 border-[color-mix(in_oklch,var(--tok)_55%,transparent)] bg-muted/50 px-3 py-2 text-xs leading-relaxed">
                  {grounding[i]!.matches!.map((m) => (
                    <p key={m.flag} className="[&+p]:mt-1.5">
                      <code className="font-mono text-foreground/80">{m.header}</code>
                      <span className="text-muted-foreground"> — {m.text}</span>
                    </p>
                  ))}
                  <figcaption className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    from man {grounding[i]!.program}
                  </figcaption>
                </figure>
              )}
              {part.manPage && (
                <a
                  href={grounding[i]?.url ?? manUrl(part.manPage, shell)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block w-fit font-mono text-xs text-muted-foreground underline-offset-4 hover:text-accent-ink hover:underline"
                >
                  {shell === "powershell" ? "docs" : "man"} {part.manPage} ↗
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
