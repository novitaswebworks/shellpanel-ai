"use client"

import { useEffect, useMemo, useState } from "react"
import type { CommandPart } from "./explain-schema"
import { manCandidates, SUBCOMMAND_TOOLS, type ManMatch } from "./manpage"

interface ManResponse {
  found: boolean
  /** page actually used, e.g. "git-log" */
  page?: string
  url?: string
  summary?: string
  flags?: Record<string, ManMatch[]>
}

export interface Grounding {
  program: string
  url?: string
  /** NAME line, for command parts */
  summary?: string
  /** man entries for option parts */
  matches?: ManMatch[]
}

const baseFlag = (text: string) => text.trim().split(/[=\s]/)[0]

/**
 * Which program each part belongs to: options belong to the nearest command before them.
 * For git/docker/kubectl… the subcommand words are included ("git log", "docker system prune").
 */
export function ownersOf(parts: CommandPart[]): (string | null)[] {
  let owner: string | null = null
  let collecting = false // still reading subcommand words right after the command
  return parts.map((p) => {
    if (p.type === "command") {
      // "kill(1)" → "kill", "/usr/bin/grep" → "grep"
      owner = (p.manPage || p.text).trim().replace(/\(\w+\)$/, "").split("/").pop() || null
      collecting = !!owner && SUBCOMMAND_TOOLS.has(owner)
    } else if (p.type === "pipe" || p.type === "operator") {
      owner = null
    } else if (collecting && owner && p.type === "argument" && /^[a-z][a-z0-9-]*$/.test(p.text.trim()) && owner.split(" ").length < 3) {
      owner = `${owner} ${p.text.trim()}`
      return owner
    } else {
      collecting = false
    }
    return p.type === "command" || p.type === "option" ? owner : null
  })
}

/** Fetches real man page text for each command and flag in an explanation (bash only, no AI). */
export function useManPages(parts: CommandPart[], shell?: string): (Grounding | null)[] {
  const owners = useMemo(() => ownersOf(parts), [parts])
  // program → flags typed for it
  const wanted = useMemo(() => {
    const map = new Map<string, Set<string>>()
    if (shell === "powershell") return map
    parts.forEach((p, i) => {
      const prog = owners[i]
      if (!prog || !manCandidates(prog).length) return
      if (!map.has(prog)) map.set(prog, new Set())
      if (p.type === "option" && p.text.trim().startsWith("-")) map.get(prog)!.add(baseFlag(p.text))
    })
    return map
  }, [parts, owners, shell])

  const [pages, setPages] = useState<Record<string, ManResponse>>({})
  useEffect(() => {
    let live = true
    for (const [prog, flags] of wanted) {
      const [name, ...sub] = prog.split(" ")
      const qs = new URLSearchParams({ name, sub: sub.join(","), flags: [...flags].join(",") })
      fetch(`/api/man?${qs}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: ManResponse | null) => live && data && setPages((prev) => ({ ...prev, [prog]: data })))
        .catch(() => {})
    }
    return () => {
      live = false
    }
  }, [wanted])

  return parts.map((p, i) => {
    const prog = owners[i]
    const page = prog ? pages[prog] : undefined
    if (!prog || !page?.found) return null
    const program = page.page ?? prog
    if (p.type === "command") return { program, url: page.url, summary: page.summary }
    const matches = page.flags?.[baseFlag(p.text)]
    return matches?.length ? { program, url: page.url, matches } : null
  })
}
