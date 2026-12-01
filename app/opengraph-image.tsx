import { ImageResponse } from "next/og"

export const alt = "ShellPanel AI — read the command before it reads your disk"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const TOKENS: Array<[string, string]> = [
  ["ps", "#c6f432"], ["aux", "#7cc4f5"], ["|", "#c79cf2"], ["grep", "#c6f432"], ["nginx", "#f3c56b"],
  ["|", "#c79cf2"], ["xargs", "#c6f432"], ["kill", "#f3c56b"],
]

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0e0e11", color: "#ededef" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, fontWeight: 600 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: "#c6f432", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="34" height="34" viewBox="0 0 64 64">
              <path d="M17 21l12 11-12 11" fill="none" stroke="#1a2307" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M34 44h13" stroke="#1a2307" strokeWidth="7" strokeLinecap="round" />
            </svg>
          </div>
          ShellPanel
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 76, fontWeight: 700, letterSpacing: -3, lineHeight: 1.05 }}>
          <span>Read the command</span>
          <span style={{ color: "#8b8b94" }}>before it reads your disk.</span>
        </div>
        <div style={{ display: "flex", gap: 12, fontSize: 30, fontFamily: "monospace" }}>
          {TOKENS.map(([t, c], i) => (
            <div key={i} style={{ display: "flex", padding: "8px 16px", borderRadius: 10, color: c, border: `2px solid ${c}55`, background: `${c}18` }}>
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  )
}
