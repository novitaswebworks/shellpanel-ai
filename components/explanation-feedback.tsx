"use client"

import { useState } from "react"
import { track } from "@vercel/analytics"
import { ThumbsDown, ThumbsUp } from "lucide-react"
import { cn } from "@/lib/utils"

interface Props {
  command: string
  shell: string
  risk: string
}

/** Thumbs up/down on an explanation, sent as a Vercel Analytics custom event. */
export function ExplanationFeedback({ command, shell, risk }: Props) {
  const [vote, setVote] = useState<"up" | "down" | null>(null)

  const send = (v: "up" | "down") => {
    if (vote) return
    setVote(v)
    // only the program name, not the full command: keeps events low-cardinality and private
    const program = command.trim().split(/\s+/)[0]?.slice(0, 40) ?? ""
    track("explanation_feedback", { vote: v, program, shell, risk })
  }

  return (
    <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
      {vote ? (
        <span role="status">Thanks — that helps us find what the AI gets wrong.</span>
      ) : (
        <>
          <span>Was this accurate?</span>
          {(["up", "down"] as const).map((v) => {
            const Icon = v === "up" ? ThumbsUp : ThumbsDown
            return (
              <button
                key={v}
                onClick={() => send(v)}
                aria-label={v === "up" ? "Yes, accurate" : "No, something is wrong"}
                className={cn("rounded-md p-1.5 transition-colors hover:bg-accent hover:text-foreground")}
              >
                <Icon className="size-3.5" />
              </button>
            )
          })}
        </>
      )}
    </div>
  )
}
