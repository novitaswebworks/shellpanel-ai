import { ImageResponse } from "next/og"
import { BrandIcon } from "@/lib/brand-icon"

// PNG app icons for the web manifest; prerendered at build time.
const ICONS = {
  "192.png": { size: 192, glyph: 0.66 },
  "512.png": { size: 512, glyph: 0.66 },
  // maskable: launchers crop to a circle/squircle, so keep the glyph inside the 80% safe zone
  "maskable-512.png": { size: 512, glyph: 0.46 },
} as const

export const dynamicParams = false
export const generateStaticParams = () => Object.keys(ICONS).map((name) => ({ name }))

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const icon = ICONS[(await params).name as keyof typeof ICONS]
  return new ImageResponse(<BrandIcon size={icon.size} glyph={icon.glyph} />, { width: icon.size, height: icon.size })
}
