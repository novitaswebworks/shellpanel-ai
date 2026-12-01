import { getCache } from "@vercel/functions"
import { type NextRequest, NextResponse } from "next/server"
import { lookupFlag, manCandidates, parseManPage, type ManMatch } from "@/lib/manpage"
import { createRateLimiter } from "@/lib/rate-limit"
import { SITE_URL } from "@/lib/site"

// GET /api/man?name=tar&flags=-xzvf,-C → real man page text for each flag (no AI involved).
// Pages come from man.archlinux.org and are cached for 30 days, so Arch sees ~1 request per program per month.

const limit = createRateLimiter(60)
const cache = getCache({ namespace: "manpages" })
const TTL_SECONDS = 60 * 60 * 24 * 30
const MAX_FLAGS = 24

async function fetchPage(name: string): Promise<{ text: string; url: string } | null> {
  const key = `v1:${name}`
  const hit = (await cache.get(key).catch(() => null)) as { text: string; url: string } | { missing: true } | null
  if (hit) return "missing" in hit ? null : hit

  const res = await fetch(`https://man.archlinux.org/man/${encodeURIComponent(name)}.txt`, {
    headers: { "User-Agent": `ShellPanel (+${SITE_URL})` },
    redirect: "follow",
    signal: AbortSignal.timeout(8000),
  })
  if (res.status === 404) {
    await cache.set(key, { missing: true }, { ttl: 60 * 60 * 24 }).catch(() => {}) // don't re-ask for a day
    return null
  }
  if (!res.ok) throw new Error(`man.archlinux.org ${res.status}`)
  const page = { text: await res.text(), url: res.url.replace(/\.txt$/, "") }
  await cache.set(key, page, { ttl: TTL_SECONDS, tags: ["manpages"] }).catch(() => {})
  return page
}

export async function GET(request: NextRequest) {
  const limited = limit(request)
  if (limited) return limited

  const params = request.nextUrl.searchParams
  const name = (params.get("name") ?? "").split("/").pop() ?? ""
  const sub = (params.get("sub") ?? "").split(",").filter(Boolean)
  const candidates = manCandidates([name, ...sub].join(" "))
  if (!candidates.length) return NextResponse.json({ error: "Invalid program name" }, { status: 400 })
  const tokens = (params.get("flags") ?? "").split(",").map((f) => f.trim()).filter((f) => f.startsWith("-") && f.length <= 60).slice(0, MAX_FLAGS)

  try {
    let page = null
    let used = ""
    for (const candidate of candidates) {
      page = await fetchPage(candidate) // git-log, then git
      used = candidate
      if (page) break
    }
    if (!page) return NextResponse.json({ found: false }, { headers: { "Cache-Control": "public, s-maxage=86400" } })
    const parsed = parseManPage(page.text)
    const flags: Record<string, ManMatch[]> = {}
    for (const t of tokens) flags[t] = lookupFlag(parsed, t)
    return NextResponse.json(
      { found: true, page: used, url: page.url, summary: parsed.summary, flags },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
    )
  } catch (error) {
    console.error("man lookup failed:", error)
    return NextResponse.json({ error: "Man page lookup failed" }, { status: 502 })
  }
}
