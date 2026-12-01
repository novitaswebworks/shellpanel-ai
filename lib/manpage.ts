/** Parsing of plain-text man pages (as served by man.archlinux.org/man/<name>.txt). No network here. */

export interface ManOption {
  /** the definition line, e.g. "-x, --extract, --get" */
  header: string
  /** first paragraph of the description, whitespace-collapsed */
  text: string
}

export interface ManMatch extends ManOption {
  /** which spelling matched, e.g. "-x" for the bundled token "-xzvf" */
  flag: string
}

export interface ParsedManPage {
  /** NAME section, e.g. "curl - transfer a URL" */
  summary: string
  options: Map<string, ManOption>
}

const MAX_TEXT = 420
const indentOf = (line: string) => line.length - line.trimStart().length

export function parseManPage(page: string): ParsedManPage {
  const lines = page.split("\n")
  const nameAt = lines.findIndex((l) => l.trim() === "NAME")
  const summary = nameAt >= 0 ? (lines.slice(nameAt + 1).find((l) => l.trim()) ?? "").trim() : ""

  const options = new Map<string, ManOption>()
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const indent = indentOf(line)
    if (!line.trimStart().startsWith("-") || indent === 0) continue

    // "-l     use a long listing format": description starts on the definition line itself
    const inline = line.trim().match(/^(-\S.*?)\s{2,}(\S.*)$/)
    let head = inline ? inline[1] : line.trim()
    const body: string[] = inline ? [inline[2]] : []

    // aliases on their own lines at the same indent (wget: "-q" then "--quiet")
    let j = i + 1
    while (!inline && lines[j]?.trim().startsWith("-") && indentOf(lines[j]) === indent) head += `, ${lines[j++].trim()}`

    // otherwise it follows on deeper-indented lines, sometimes after one blank line (sed)
    if (!inline && !lines[j]?.trim() && lines[j + 1]?.trim() && indentOf(lines[j + 1]) > indent) j++
    for (; j < lines.length && lines[j].trim() && indentOf(lines[j]) > indent; j++) body.push(lines[j].trim())
    if (!body.length) continue

    let text = body.join(" ").replace(/\s+/g, " ")
    if (text.length > MAX_TEXT) text = `${text.slice(0, text.lastIndexOf(" ", MAX_TEXT))}…`

    // "-x, --extract, --get" → -x, --extract, --get ; "-name pattern" → -name ; "-i[SUFFIX]" → -i
    for (const alias of head.split(/,\s+/)) {
      const key = alias.match(/^--?[\w?#@][\w-]*/)?.[0]
      if (key && !options.has(key)) options.set(key, { header: head, text })
    }
  }
  return { summary, options }
}

/**
 * Finds the man entries for a flag as typed on a command line.
 * "--include=*.py" → --include · "-xzvf" → -x -z -v -f (bundled short options) · "-name" → -name (find style).
 */
export function lookupFlag(page: ParsedManPage, token: string): ManMatch[] {
  const flag = token.split(/[=\s]/)[0]
  const exact = page.options.get(flag)
  if (exact) return [{ flag, ...exact }]
  // bundled short options, ignoring a trailing value: "-xzvf", "-qO-" (O's value is "-")
  const bundle = flag.match(/^-([A-Za-z0-9]{2,})/)?.[1]
  if (bundle) {
    const each = [...bundle].map((ch) => `-${ch}`)
    const found = each.map((f) => ({ f, o: page.options.get(f) })).filter((x) => x.o)
    // only trust the split if most letters are real options (avoids mis-splitting find's -name)
    if (found.length >= Math.ceil(each.length * 0.75)) return found.map(({ f, o }) => ({ flag: f, ...o! }))
  }
  // kill -9 / pkill -TERM: signals are documented once under -s/--signal, not one entry per number
  if (/^-(\d+|[A-Z]{3,}\d*)$/.test(flag)) {
    const sig = page.options.get("--signal") ?? page.options.get("-s")
    if (sig) return [{ flag, ...sig }]
  }
  // "-F," / "-n20": a short option with its value attached
  if (/^-[^-]./.test(flag)) {
    const head = page.options.get(flag.slice(0, 2))
    if (head) return [{ flag: flag.slice(0, 2), ...head }]
  }
  return []
}

// Tools whose subcommands have their own man pages (git-log, docker-system-prune, kubectl-get…).
export const SUBCOMMAND_TOOLS = new Set(["git", "docker", "podman", "kubectl", "gh", "cargo", "ip", "systemd-analyze", "nmcli", "pacman"])

/**
 * Man pages to try for an owner like "docker system prune", most specific first:
 * docker-system-prune → docker-system → docker.
 */
export function manCandidates(owner: string): string[] {
  const [prog, ...subs] = owner.split(" ")
  if (!isManName(prog)) return []
  const valid = subs.filter((w) => /^[a-z][a-z0-9-]{0,30}$/.test(w)).slice(0, 2)
  return valid.map((_, n) => [prog, ...valid.slice(0, valid.length - n)].join("-")).concat(prog)
}

/** Program name we can safely put in a man.archlinux.org URL. */
export const isManName = (name: string) => /^[A-Za-z0-9][\w.+-]{0,63}$/.test(name)
