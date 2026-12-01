import "server-only"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { makeAnalyzer, type Analyzer } from "./shell-ast"
import { loadAnalyzerFrom } from "./shell-parser.node"

let loading: Promise<Analyzer> | null = null

/** Server-side analyzer; reads the WASM files that scripts/copy-wasm.mjs put in public/wasm. */
export function serverAnalyzer(): Promise<Analyzer> {
  loading ??= loadAnalyzerFrom(join(process.cwd(), "public", "wasm"), readFile).then(makeAnalyzer)
  loading.catch(() => (loading = null))
  return loading
}
