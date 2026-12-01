import { NextResponse, type NextRequest } from "next/server"

// shortcut: per-instance in-memory limiter, a second line of defence behind the
// Vercel Firewall rate-limit rule on /api/*. Instances are reused but not shared.
const WINDOW_MS = 60_000

/** Returns a limiter: call it with the request → a 429 response when over the limit, otherwise null. */
export function createRateLimiter(maxPerMinute: number) {
  const hits = new Map<string, number[]>()
  return (request: NextRequest): NextResponse | null => {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "anon"
    const now = Date.now()
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
    recent.push(now)
    hits.set(ip, recent)
    if (hits.size > 5000) hits.clear() // bound memory
    if (recent.length <= maxPerMinute) return null
    return NextResponse.json(
      { error: "Too many requests — try again in a minute." },
      { status: 429, headers: { "Retry-After": "60" } },
    )
  }
}

/** AI endpoints (explain + generate share one budget). */
export const rateLimit = createRateLimiter(10)
