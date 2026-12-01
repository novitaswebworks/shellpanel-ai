/** @type {import('next').NextConfig} */
const nextConfig = {
  // pin the project root; a stray lockfile higher up the tree otherwise confuses file tracing
  outputFileTracingRoot: import.meta.dirname,
  // the share-image route reads the tree-sitter WASM from disk
  outputFileTracingIncludes: { "/og": ["./public/wasm/*.wasm"] },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // always fetch the newest service worker
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ]
  },
}

export default nextConfig
