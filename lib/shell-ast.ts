import type { Node, Parser, Tree } from "web-tree-sitter"
import type { Token, TokenType } from "./tokenize"

/** A command found anywhere in the input: pipelines, lists, $(…), `…`, sh -c "…", find -exec, sudo/xargs targets. */
export interface ShellCommand {
  name: string
  args: string[]
}

export interface ShellAnalysis {
  tokens: Token[]
  commands: ShellCommand[]
}

/** Parses a string with the loaded grammar; used to look inside `sh -c "…"` and `eval`. */
export type Reparse = (source: string) => Tree | null

// Nodes shown as one coloured token, never split further.
const ATOMIC = new Set([
  "word", "number", "string", "raw_string", "ansi_c_string", "translated_string",
  "concatenation", "simple_expansion", "expansion", "variable_name", "heredoc_body",
  "heredoc_start", "heredoc_end", "file_descriptor", "regex", "special_variable_name",
])
// Commands whose arguments include another command to run.
const WRAPPERS = new Set(["sudo", "doas", "xargs", "env", "nice", "nohup", "time", "exec", "watch", "timeout", "command", "builtin", "strace", "chroot", "stdbuf", "ionice", "caffeinate"])
const SHELLS = new Set(["sh", "bash", "zsh", "dash", "ksh", "fish", "su"])
const MAX_DEPTH = 3

const unquote = (s: string) => s.replace(/^\$?(["'])([\s\S]*)\1$/, "$2")

function classify(node: Node): TokenType {
  const parent = node.parent
  if (!node.isNamed) {
    if (node.type === "|" || node.type === "|&") return parent?.type === "pipeline" ? "pipe" : "operator"
    if (parent && (parent.type === "file_redirect" || parent.type === "heredoc_redirect" || parent.type === "herestring_redirect")) return "redirect"
    return "operator"
  }
  if (node.type === "file_descriptor" || node.type === "heredoc_start" || node.type === "heredoc_end") return "redirect"
  if (parent?.type === "command_name") return "command"
  if (node.type === "comment") return "text"
  return node.text.startsWith("-") && node.text.length > 1 ? "option" : "argument"
}

/** Display tokens covering the whole input exactly (gaps become "text"). */
function tokensOf(root: Node, source: string): Token[] {
  const out: Token[] = []
  let pos = 0
  const emit = (node: Node) => {
    if (node.endIndex <= pos) return
    if (node.childCount === 0 || ATOMIC.has(node.type)) {
      if (node.startIndex > pos) out.push({ text: source.slice(pos, node.startIndex), type: "text" })
      const text = source.slice(Math.max(pos, node.startIndex), node.endIndex)
      if (text) out.push({ text, type: classify(node) })
      pos = node.endIndex
      return
    }
    for (const child of node.children) if (child) emit(child)
  }
  emit(root)
  if (pos < source.length) out.push({ text: source.slice(pos), type: "text" })
  return out
}

function commandsOf(root: Node, reparse: Reparse | undefined, depth: number): ShellCommand[] {
  const found: ShellCommand[] = []
  const add = (name: string, args: string[]) => {
    if (!name) return
    found.push({ name: unquote(name), args })
    if (depth >= MAX_DEPTH) return
    const base = unquote(name).split("/").pop() ?? ""
    // sudo/xargs/env…: every non-option word may be the real command, so check them all
    if (WRAPPERS.has(base)) args.filter((a) => !a.startsWith("-") && !a.includes("=")).forEach((a) => found.push({ name: a, args: [] }))
    // sh -c "…" and eval: parse the string as its own command line
    const script = SHELLS.has(base) ? args[args.indexOf("-c") + 1] : base === "eval" ? args.join(" ") : undefined
    if (script && (base === "eval" || args.includes("-c"))) {
      const tree = reparse?.(script)
      if (tree) {
        found.push(...commandsOf(tree.rootNode, reparse, depth + 1))
        tree.delete() // trees live in WASM memory
      }
    }
    // find -exec CMD … ; / -execdir / -ok
    args.forEach((a, i) => {
      if (/^-(exec|execdir|ok|okdir)$/.test(a) && args[i + 1]) {
        const end = args.findIndex((x, j) => j > i && (x === ";" || x === "\\;" || x === "+"))
        add(args[i + 1], args.slice(i + 2, end === -1 ? undefined : end))
      }
    })
  }

  const visit = (node: Node) => {
    if (node.type === "command") {
      const nameNode = node.childForFieldName("name")
      const args = node.namedChildren
        .filter((c): c is Node => !!c && c.id !== nameNode?.id && c.type !== "variable_assignment" && !c.type.endsWith("redirect"))
        .map((c) => unquote(c.text))
      add(nameNode?.text ?? "", args)
    }
    for (const child of node.namedChildren) if (child) visit(child) // reaches $(…) and `…` inside arguments too
  }
  visit(root)
  return found
}

export function analyzeTree(tree: Tree, source: string, reparse?: Reparse): ShellAnalysis {
  return { tokens: tokensOf(tree.rootNode, source), commands: commandsOf(tree.rootNode, reparse, 0) }
}

/** Wraps a ready parser (bash grammar set) into a source → analysis function. */
export function makeAnalyzer(parser: Parser) {
  const reparse: Reparse = (src) => parser.parse(src)
  return (source: string): ShellAnalysis | null => {
    const tree = parser.parse(source)
    if (!tree) return null
    try {
      return analyzeTree(tree, source, reparse)
    } finally {
      tree.delete()
    }
  }
}

export type Analyzer = ReturnType<typeof makeAnalyzer>
