import { z } from "zod"

// Groq strict mode: every field required, so "optional" values are nullable instead.
export const explanationSchema = z.object({
  parts: z.array(
    z.object({
      text: z.string().describe("The exact token or token group as it appears in the command"),
      type: z.enum(["command", "option", "argument", "pipe", "redirect", "operator"]),
      explanation: z.string().describe("What this part does, in one or two sentences"),
      manPage: z.string().nullable().describe("Man page name for commands, otherwise null"),
    }),
  ),
  overall_explanation: z.string().describe("What the whole command does, in plain English"),
  safety_notes: z.string().describe("Concrete risks and safer alternatives; empty string if harmless"),
  examples: z
    .array(z.object({ command: z.string(), description: z.string() }))
    .describe("2-3 related commands"),
})

export type Explanation = z.infer<typeof explanationSchema>
export type CommandPart = Explanation["parts"][number]
