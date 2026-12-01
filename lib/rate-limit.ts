import { NextResponse, type NextRequest } from "next/server"

// shortcut: per-instance in-memory limiter, a second line of defence behind the
// Vercel Firewall rate-limit rule on /api/*. Instances are reused but not shared.
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 10
const hits = new Map<string, number[]>()

/** Returns a 429 response when the caller is over the limit, otherwise null. */
export function rateLimit(request: NextRequest): NextResponse | null {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "anon"
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear() // bound memory
  if (recent.length <= MAX_PER_WINDOW) return null
  return NextResponse.json(
    { error: "Too many requests — try again in a minute." },
    { status: 429, headers: { "Retry-After": "60" } },
  )
}
