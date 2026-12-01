import { ImageResponse } from "next/og"
import { commandTester } from "@/lib/command-tester"
import { serverAnalyzer } from "@/lib/shell-parser.server"
import { tokenize, type TokenType } from "@/lib/tokenize"

// Preview card for shared links: the command, colour-coded, plus the local risk level.
const COLORS: Record<TokenType, string> = {
  command: "#c6f432",
  option: "#7cc4f5",
  argument: "#f3c56b",
  pipe: "#c79cf2",
  redirect: "#f58a8a",
  operator: "#7fd8cf",
  text: "#ededef",
}
const RISK_COLOR = { low: "#6ee7a0", medium: "#f3c56b", high: "#f58a8a", critical: "#ff5c5c" } as const

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("c")?.trim() ?? ""
  const command = raw.length > 140 ? `${raw.slice(0, 137)}…` : raw
  const analyze = await serverAnalyzer().catch(() => null) // fall back to regex tokens if WASM fails
  const risk = commandTester.testCommand(raw, analyze?.(raw)?.commands).riskLevel
  const tokens = (analyze?.(command)?.tokens ?? tokenize(command)).filter((t) => t.type !== "text" && t.text.trim())

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0e0e11", color: "#ededef" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, fontWeight: 600 }}>
            <div style={{ width: 48, height: 48, borderRadius: 12, background: "#c6f432", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="32" height="32" viewBox="0 0 64 64">
                <path d="M17 21l12 11-12 11" fill="none" stroke="#1a2307" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M34 44h13" stroke="#1a2307" strokeWidth="7" strokeLinecap="round" />
              </svg>
            </div>
            ShellPanel
          </div>
          <div style={{ display: "flex", fontSize: 26, color: RISK_COLOR[risk], border: `2px solid ${RISK_COLOR[risk]}66`, borderRadius: 999, padding: "6px 20px", textTransform: "uppercase", letterSpacing: 2 }}>
            {risk} risk
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ fontSize: 40, color: "#8b8b94" }}>What does this command do?</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 36, fontFamily: "monospace" }}>
            {tokens.map((t, i) => (
              <div key={i} style={{ display: "flex", padding: "6px 14px", borderRadius: 10, color: COLORS[t.type], border: `2px solid ${COLORS[t.type]}55`, background: `${COLORS[t.type]}18` }}>
                {t.text}
              </div>
            ))}
          </div>
        </div>
        <div style={{ fontSize: 26, color: "#8b8b94" }}>Every flag, pipe and redirect explained · shellpanel</div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=86400, immutable" },
    },
  )
}
