"use client"

import { useMemo } from "react"
import { AlertTriangle, ShieldCheck, ShieldAlert } from "lucide-react"
import { commandTester, maxRisk, type RiskLevel } from "@/lib/command-tester"
import { useAnalyzer } from "@/lib/shell-parser.client"
import { cn } from "@/lib/utils"

const RISK = {
  low: { label: "Low risk", tone: "text-success", Icon: ShieldCheck },
  medium: { label: "Medium risk", tone: "text-warning", Icon: AlertTriangle },
  high: { label: "High risk", tone: "text-destructive", Icon: ShieldAlert },
  critical: { label: "Critical", tone: "text-destructive", Icon: ShieldAlert },
} as const

/** Compact pill for the terminal title bar: instant local check, upgraded by the AI's verdict once available. */
export function RiskBadge({ command, aiRisk }: { command: string; aiRisk?: RiskLevel }) {
  const analyzer = useAnalyzer()
  const result = useMemo(
    () => (command.trim() ? commandTester.testCommand(command, analyzer?.(command)?.commands) : null),
    [command, analyzer],
  )
  if (!result) return null
  const { label, tone, Icon } = RISK[maxRisk(result.riskLevel, aiRisk)]
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider", tone)}>
      <Icon className="size-3.5" />
      {label}
    </span>
  )
}

interface CommandTesterProps {
  command: string
  aiRisk?: RiskLevel
  aiSafetyNotes?: string
  onUseAlternative?: (command: string) => void
}

export function CommandTester({ command, aiRisk, aiSafetyNotes, onUseAlternative }: CommandTesterProps) {
  const analyzer = useAnalyzer()
  const result = useMemo(
    () => (command.trim() ? commandTester.testCommand(command, analyzer?.(command)?.commands) : null),
    [command, analyzer],
  )
  if (!result) return null
  // show the worse of the local pattern check and the AI's assessment
  const level = maxRisk(result.riskLevel, aiRisk)
  const { label, tone, Icon } = RISK[level]
  const danger = level === "high" || level === "critical"

  return (
    <section
      aria-labelledby="safety-title"
      className={cn(
        "rounded-xl border bg-card p-5 animate-rise",
        danger && "border-destructive/40 bg-[color-mix(in_oklch,var(--destructive)_6%,var(--card))]",
      )}
    >
      <div className="flex items-center justify-between">
        <h2 id="safety-title" className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
          Safety
        </h2>
        <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium", tone)}>
          <Icon className="size-4" />
          {label}
        </span>
      </div>

      {aiSafetyNotes && <p className="mt-4 text-sm leading-relaxed text-foreground/85">{aiSafetyNotes}</p>}

      {result.warnings.length > 0 && (
        <ul className="mt-4 space-y-2">
          {result.warnings.map((w, i) => (
            <li key={i} className="flex gap-2 text-sm text-foreground/85">
              <AlertTriangle className={cn("mt-0.5 size-3.5 shrink-0", tone)} />
              {w}
            </li>
          ))}
        </ul>
      )}

      {!!result.alternatives?.length && (
        <div className="mt-5 border-t pt-4">
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">Safer alternatives</h3>
          <ul className="space-y-1.5">
            {result.alternatives.map((alt, i) => {
              const cmd = alt.split("`")[1]
              return (
                <li key={i} className="text-sm text-foreground/85">
                  {cmd ? (
                    <button
                      onClick={() => onUseAlternative?.(cmd)}
                      className="rounded px-1 text-left font-mono text-accent-ink underline-offset-4 hover:underline"
                    >
                      {cmd}
                    </button>
                  ) : (
                    alt
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {!!result.safeFlags?.length && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {result.safeFlags.map((f) => (
            <code key={f} className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">
              {f}
            </code>
          ))}
        </div>
      )}
    </section>
  )
}
