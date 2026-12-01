/** The ❯_ mark for ImageResponse renders (icons, apple icon). */
export function BrandIcon({ size, glyph = 0.66, radius = 0 }: { size: number; glyph?: number; radius?: number }) {
  const g = Math.round(size * glyph)
  return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", background: "#c6f432", borderRadius: radius }}>
      <svg width={g} height={g} viewBox="0 0 64 64">
        <path d="M17 21l12 11-12 11" fill="none" stroke="#1a2307" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M34 44h13" stroke="#1a2307" strokeWidth="6" strokeLinecap="round" />
      </svg>
    </div>
  )
}
