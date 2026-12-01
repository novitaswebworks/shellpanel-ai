import { describe, expect, it } from "vitest"
import { tokenize } from "./tokenize"

const types = (cmd: string) => tokenize(cmd).filter((t) => t.type !== "text").map((t) => [t.text, t.type])

describe("tokenize", () => {
  it.each([
    "tar -xzvf archive.tar.gz",
    `ssh -i ~/.ssh/key.pem user@server "cd /var/www && git pull"`,
    `find . -name "*.log" -exec rm {} \\;`,
    "echo 'unterminated quote here",
    "  leading   and trailing  ",
  ])("round-trips the input exactly: %s", (cmd) => {
    expect(tokenize(cmd).map((t) => t.text).join("")).toBe(cmd)
  })

  it("marks the first word of every pipeline segment as a command", () => {
    expect(types("ps aux | grep nginx && echo done")).toEqual([
      ["ps", "command"], ["aux", "argument"], ["|", "pipe"], ["grep", "command"],
      ["nginx", "argument"], ["&&", "operator"], ["echo", "command"], ["done", "argument"],
    ])
  })

  it("treats the word after sudo as a command too", () => {
    expect(types("sudo rm -rf /tmp/x")).toEqual([
      ["sudo", "command"], ["rm", "command"], ["-rf", "option"], ["/tmp/x", "argument"],
    ])
  })

  it("keeps quoted strings whole, including spaces", () => {
    expect(types(`grep "hello world" file.txt`)).toEqual([
      ["grep", "command"], [`"hello world"`, "argument"], ["file.txt", "argument"],
    ])
  })

  it("recognises redirects", () => {
    expect(types("cmd > out.log 2> err.log >> all.log")).toEqual([
      ["cmd", "command"], [">", "redirect"], ["out.log", "argument"], ["2>", "redirect"],
      ["err.log", "argument"], [">>", "redirect"], ["all.log", "argument"],
    ])
  })

  it("returns nothing for empty input", () => {
    expect(tokenize("")).toEqual([])
  })
})
