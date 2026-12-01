/** @type {import('next').NextConfig} */
const nextConfig = {
  // pin the project root; a stray lockfile higher up the tree otherwise confuses file tracing
  outputFileTracingRoot: import.meta.dirname,
}

export default nextConfig
