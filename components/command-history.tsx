"use client"

import { useMemo, useState, useSyncExternalStore } from "react"
import { formatDistanceToNow } from "date-fns"
import { Search, Star, Trash2 } from "lucide-react"
import { commandHistory, historySnapshot, subscribeHistory, type CommandHistoryItem } from "@/lib/command-history"
import { cn } from "@/lib/utils"

interface CommandHistoryProps {
  onSelectCommand?: (item: CommandHistoryItem) => void
  className?: string
  title?: string
  /** render nothing until there is at least one saved command */
  hideWhenEmpty?: boolean
}

export function CommandHistory({ onSelectCommand, className, title = "History", hideWhenEmpty = false }: CommandHistoryProps) {
  // re-renders whenever history changes, in this tab or another one
  const raw = useSyncExternalStore(subscribeHistory, historySnapshot, () => null)
  const history = useMemo(() => (raw ? commandHistory.getHistory() : []), [raw])
  const [query, setQuery] = useState("")
  const [favoritesOnly, setFavoritesOnly] = useState(false)


  if (hideWhenEmpty && history.length === 0) return null

  const q = query.toLowerCase()
  const items = history.filter(
    (h) =>
      (!favoritesOnly || h.isFavorite) &&
      (!q || h.command.toLowerCase().includes(q) || h.overall_explanation.toLowerCase().includes(q)),
  )

  return (
    <section aria-labelledby="history-title" className={cn("flex flex-col rounded-xl border bg-card", className)}>
      <header className="flex items-center justify-between gap-2 border-b px-5 py-3">
        <h2 id="history-title" className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
          {title} {history.length > 0 && <span className="text-foreground/60">· {history.length}</span>}
        </h2>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setFavoritesOnly(!favoritesOnly)}
            aria-pressed={favoritesOnly}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors hover:bg-accent",
              favoritesOnly ? "text-warning" : "text-muted-foreground",
            )}
          >
            <Star className={cn("size-3.5", favoritesOnly && "fill-current")} /> Starred
          </button>
          {history.length > 0 && (
            <button
              onClick={() => {
                if (confirm("Clear all history?")) {
                  commandHistory.clearHistory()
                }
              }}
              aria-label="Clear history"
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
      </header>

      {history.length > 0 && (
        <label className="relative block border-b">
          <span className="sr-only">Search history</span>
          <Search className="absolute left-5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search history…"
            className="w-full bg-transparent py-2.5 pl-11 pr-5 text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
      )}

      {items.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">
          {history.length === 0 ? "Commands you explain will show up here." : "Nothing matches."}
        </p>
      ) : (
        <ul className="max-h-[420px] divide-y overflow-y-auto">
          {items.map((item) => (
            <li key={item.id} className="group flex items-start gap-2 px-5 py-3 transition-colors hover:bg-accent/50">
              <button onClick={() => onSelectCommand?.(item)} className="min-w-0 flex-1 text-left">
                <code className="block truncate font-mono text-sm">{item.command}</code>
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(item.timestamp, { addSuffix: true })}
                </span>
              </button>
              <button
                onClick={() => {
                  commandHistory.toggleFavorite(item.id)
                }}
                aria-label={item.isFavorite ? "Unstar" : "Star"}
                aria-pressed={item.isFavorite}
                className={cn(
                  "rounded-md p-1.5 transition-opacity hover:bg-accent",
                  item.isFavorite ? "text-warning" : "text-muted-foreground [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus:opacity-100",
                )}
              >
                <Star className={cn("size-3.5", item.isFavorite && "fill-current")} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
