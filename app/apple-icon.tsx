import { ImageResponse } from "next/og"

export const size = { width: 180, height: 180 }
export const contentType = "image/png"

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#c6f432" }}>
        <svg width="120" height="120" viewBox="0 0 64 64">
          <path d="M17 21l12 11-12 11" fill="none" stroke="#1a2307" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M34 44h13" stroke="#1a2307" strokeWidth="6" strokeLinecap="round" />
        </svg>
      </div>
    ),
    size,
  )
}
