import { z } from "zod"

// Groq strict mode: every field required, so "optional" values are nullable instead.
export const explanationSchema = z.object({
  shell: z.enum(["bash", "zsh", "sh", "powershell", "other"]).describe("The shell this command is written for"),
  parts: z.array(
    z.object({
      text: z.string().describe("The exact token or token group as it appears in the command"),
      type: z.enum(["command", "option", "argument", "pipe", "redirect", "operator"]),
      explanation: z.string().describe("What this part does, in one or two sentences"),
      manPage: z.string().nullable().describe("Man page (or PowerShell cmdlet) name for commands, otherwise null"),
    }),
  ),
  overall_explanation: z.string().describe("What the whole command does, in plain English"),
  risk_level: z
    .enum(["low", "medium", "high", "critical"])
    .describe("low: read-only. medium: changes files the user named. high: deletes/overwrites, kills processes, needs root. critical: irreversible data loss or runs untrusted code"),
  safety_notes: z.string().describe("Concrete risks and safer alternatives; empty string if harmless"),
  examples: z
    .array(z.object({ command: z.string(), description: z.string() }))
    .describe("2-3 related commands"),
})

export type Explanation = z.infer<typeof explanationSchema>
export type CommandPart = Explanation["parts"][number]

export const generationSchema = z.object({
  command: z.string().describe("A single command line that does what was asked; empty string if the request is not a shell task"),
  notes: z.string().describe("One sentence on assumptions made, or empty string"),
})

export type Generation = z.infer<typeof generationSchema>

export const SHELLS = ["bash", "powershell"] as const
export type TargetShell = (typeof SHELLS)[number]
