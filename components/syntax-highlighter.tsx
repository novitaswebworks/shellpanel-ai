import { useMemo } from "react"
import { tokenize } from "@/lib/tokenize"

interface SyntaxHighlighterProps {
  command: string
  className?: string
}

export function SyntaxHighlighter({ command, className }: SyntaxHighlighterProps) {
  const parts = useMemo(() => tokenize(command), [command])

  return (
    <div className={`font-mono text-sm ${className ?? ""}`}>
      {parts.map((part, index) => (
        <span
          key={index}
          style={part.type === "text" ? undefined : { color: `var(--tok-${part.type})` }}
          className={part.type === "command" || part.type === "pipe" ? "font-semibold" : undefined}
        >
          {part.text}
        </span>
      ))}
    </div>
  )
}
