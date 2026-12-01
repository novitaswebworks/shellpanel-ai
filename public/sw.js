// ShellPanel service worker: lets the installed app open offline.
// Pages: network-first, falling back to the cached app shell.
// Build assets (/_next/static, icons): cache-first — their URLs are content-hashed.
// API calls are never cached here (the server has its own cache).
// bump when /wasm files change (their names are not content-hashed)
const VERSION = "v2"
const SHELL = `shell-${VERSION}`
const STATIC = `static-${VERSION}`
const MAX_STATIC_ENTRIES = 150

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL)
      const res = await fetch("/", { cache: "no-store" })
      if (!res.ok) return
      await cache.put("/", res.clone())
      // precache the scripts/styles the shell needs, so the first offline open works
      const html = await res.text()
      const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)]+/g) || [])]
      const statics = await caches.open(STATIC)
      await Promise.all(assets.map((url) => statics.add(url).catch(() => {})))
    })(),
  )
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== SHELL && k !== STATIC).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

const isStatic = (url) =>
  url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/wasm/") || url.pathname === "/icon.svg"

async function trim(cache) {
  const keys = await cache.keys()
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_STATIC_ENTRIES))) await cache.delete(key)
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(request)
          if (res.ok && url.pathname === "/") (await caches.open(SHELL)).put("/", res.clone())
          return res
        } catch {
          return (await caches.match("/")) || Response.error()
        }
      })(),
    )
    return
  }

  if (isStatic(url)) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request)
        if (cached) return cached
        const res = await fetch(request)
        if (res.ok) {
          const cache = await caches.open(STATIC)
          await cache.put(request, res.clone())
          trim(cache)
        }
        return res
      })(),
    )
  }
})
