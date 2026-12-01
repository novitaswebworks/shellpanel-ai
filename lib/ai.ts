import "server-only"
import { createHash } from "node:crypto"
import { groq } from "@ai-sdk/groq"
import { getCache, metric } from "@vercel/functions"
import { generateText, Output } from "ai"
import type { z } from "zod"

// gpt-oss-120b: Groq production model with strict (constrained-decoding) JSON schema support.
export const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b"
// bump when a prompt or schema changes so old cached answers are not served
const PROMPT_VERSION = "3"
const TTL_SECONDS = 60 * 60 * 24 * 7

const cache = getCache({ namespace: "shellpanel" })

interface Job<S extends z.ZodTypeAny> {
  kind: "explain" | "generate"
  /** normalised input; identical inputs share one cached answer */
  key: string
  schema: S
  system: string
  prompt: string
  signal?: AbortSignal
}

export async function cachedObject<S extends z.ZodTypeAny>(job: Job<S>): Promise<{ output: z.infer<S>; cached: boolean }> {
  const id = createHash("sha256").update(`${job.kind}|${PROMPT_VERSION}|${MODEL}|${job.key}`).digest("hex")
  const started = Date.now()

  const hit = await cache.get(id).catch(() => null)
  const parsed = hit ? job.schema.safeParse(hit) : null
  if (parsed?.success) {
    metric("ai.request", 1, { kind: job.kind, outcome: "cache_hit" })
    return { output: parsed.data, cached: true }
  }

  try {
    const { output } = await generateText({
      model: groq(MODEL),
      system: job.system,
      prompt: job.prompt,
      output: Output.object({ schema: job.schema }),
      providerOptions: { groq: { reasoningEffort: "low" } },
      maxOutputTokens: 4000,
      timeout: 25_000, // fail fast on a stalled upstream instead of hitting the function limit
      abortSignal: job.signal,
    })
    metric("ai.request", 1, { kind: job.kind, outcome: "ok" })
    metric("ai.latency_ms", Date.now() - started, { kind: job.kind })
    await cache.set(id, output, { ttl: TTL_SECONDS, tags: [`ai-${job.kind}`] }).catch(() => {})
    return { output, cached: false }
  } catch (error) {
    metric("ai.request", 1, { kind: job.kind, outcome: "error" })
    throw error
  }
}

/** Collapse whitespace so trivially different spellings hit the same cache entry. */
export const normalize = (s: string) => s.trim().replace(/\s+/g, " ")
