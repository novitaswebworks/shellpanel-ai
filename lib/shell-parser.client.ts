"use client"

import { useEffect, useState } from "react"
import { makeAnalyzer, type Analyzer } from "./shell-ast"

let loading: Promise<Analyzer> | null = null

/** Loads tree-sitter + the bash grammar once (≈260 KB gzipped, from /wasm). */
export function loadAnalyzer(): Promise<Analyzer> {
  loading ??= (async () => {
    const { Parser, Language } = await import("web-tree-sitter")
    await Parser.init({ locateFile: () => "/wasm/web-tree-sitter.wasm" })
    const parser = new Parser()
    parser.setLanguage(await Language.load("/wasm/tree-sitter-bash.wasm"))
    return makeAnalyzer(parser)
  })()
  loading.catch(() => (loading = null)) // allow a retry after a failed load
  return loading
}

/** The analyzer once loaded, else null (callers fall back to the regex tokenizer meanwhile). */
export function useAnalyzer(enabled = true): Analyzer | null {
  const [analyzer, setAnalyzer] = useState<Analyzer | null>(null)
  useEffect(() => {
    if (!enabled) return
    let live = true
    const start = () => loadAnalyzer().then((a) => live && setAnalyzer(() => a), () => {})
    // wait for an idle moment so the WASM download never competes with first paint (Safari lacks requestIdleCallback)
    const idle = typeof requestIdleCallback === "function"
    const id = idle ? requestIdleCallback(start, { timeout: 2000 }) : setTimeout(start, 300)
    return () => {
      live = false
      if (idle) cancelIdleCallback(id as number)
      else clearTimeout(id)
    }
  }, [enabled])
  return analyzer
}
