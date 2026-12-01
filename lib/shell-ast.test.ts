import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { beforeAll, describe, expect, it } from "vitest"
import { makeAnalyzer, type Analyzer } from "./shell-ast"
import { loadAnalyzerFrom } from "./shell-parser.node"

let analyze: Analyzer
beforeAll(async () => {
  analyze = makeAnalyzer(await loadAnalyzerFrom(join(process.cwd(), "public", "wasm"), readFile))
})

const names = (cmd: string) => analyze(cmd)!.commands.map((c) => c.name)
const typed = (cmd: string) => analyze(cmd)!.tokens.filter((t) => t.type !== "text").map((t) => [t.text, t.type])

describe("shell AST analysis (tree-sitter-bash)", () => {
  it.each([
    "tar -xzvf archive.tar.gz",
    'ssh -i ~/.ssh/key.pem user@server "cd /var/www && git pull"',
    "cat <<EOF\nhello\nEOF",
    "echo $(date) `whoami` 2>&1 >> out.log",
    'echo "héllo wörld 🚀" | wc -c',
    "for f in *.log; do gzip \"$f\"; done",
    "tar -xzvf a.tar.gz &&", // incomplete input while typing
  ])("tokens round-trip the input exactly: %s", (cmd) => {
    expect(analyze(cmd)!.tokens.map((t) => t.text).join("")).toBe(cmd)
  })

  it("finds commands hidden behind ; && $( ) and backticks", () => {
    expect(names("cd /tmp;rm -rf /home/me")).toEqual(["cd", "rm"])
    expect(names("ls&&rm -rf ~/docs")).toEqual(["ls", "rm"])
    expect(names("echo $(rm -rf ~) `shutdown now`")).toEqual(["echo", "rm", "shutdown"])
  })

  it("looks inside sh -c / bash -c / eval strings", () => {
    expect(names('bash -c "rm -rf ~/docs"')).toContain("rm")
    expect(names("eval 'reboot'")).toContain("reboot")
  })

  it("sees the real command behind sudo, xargs and find -exec", () => {
    expect(names("sudo -u root kill -9 1234")).toContain("kill")
    expect(names("ps aux | awk '{print $2}' | xargs kill")).toContain("kill")
    expect(names('find . -name "*.tmp" -exec rm {} \\;')).toContain("rm")
  })

  it("does not treat words inside an echo string as commands", () => {
    expect(names('echo "never rm -rf anything"')).toEqual(["echo"])
  })

  it("colours redirects, pipes, options and quoted args", () => {
    expect(typed('grep -rn "TODO" . 2>/dev/null | head')).toEqual([
      ["grep", "command"], ["-rn", "option"], ['"TODO"', "argument"], [".", "argument"],
      ["2", "redirect"], [">", "redirect"], ["/dev/null", "argument"], ["|", "pipe"], ["head", "command"],
    ])
  })

  it("keeps heredoc bodies and $(…) intact", () => {
    const t = typed("cat <<EOF\nhi\nEOF")
    expect(t[0]).toEqual(["cat", "command"])
    expect(t.map(([, type]) => type)).toContain("redirect")
    expect(typed("echo $(date)")).toEqual([["echo", "command"], ["$(", "operator"], ["date", "command"], [")", "operator"]])
  })
})

describe("risk checker with parsed commands", async () => {
  const { commandTester } = await import("./command-tester")
  const risk = (cmd: string, useParser: boolean) => commandTester.testCommand(cmd, useParser ? analyze(cmd)!.commands : undefined).riskLevel

  it.each([
    ["cd /tmp;rm -rf /home/me", "critical"],
    ["ls&&rm -rf ~/docs", "critical"],
    ["echo $(rm -rf ~/docs)", "critical"],
    ['bash -c "rm -rf ~/docs"', "critical"],
    ["echo `shutdown now`", "high"],
  ])("catches hidden commands with and without the parser: %s → %s", (cmd, level) => {
    expect(risk(cmd, true)).toBe(level)
    expect(risk(cmd, false)).toBe(level) // fallback before the WASM loads
  })

  it("the parser avoids false alarms that the fallback raises", () => {
    expect(risk('echo "never rm anything"', false)).toBe("critical") // over-cautious fallback
    expect(risk('echo "never rm anything"', true)).toBe("low")
  })
})
