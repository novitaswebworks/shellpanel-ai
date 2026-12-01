import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { isManName, lookupFlag, parseManPage } from "./manpage"

// short excerpts of the real man.archlinux.org text output
const page = (name: string) => parseManPage(readFileSync(join(__dirname, "__fixtures__", `${name}.excerpt.txt`), "utf8"))
const flags = (name: string, token: string) => lookupFlag(page(name), token).map((m) => m.flag)

describe("man page parsing", () => {
  it("reads the NAME summary", () => {
    expect(page("tar").summary).toBe("tar - an archiving utility")
    expect(page("curl").summary).toBe("curl - transfer a URL")
  })

  it("maps every alias on a definition line to the same text", () => {
    const tar = page("tar")
    expect(tar.options.get("--extract")).toEqual(tar.options.get("-x"))
    expect(tar.options.get("-z")?.text).toBe("Filter the archive through gzip(1).")
  })

  it("splits bundled short options like explainshell", () => {
    expect(flags("tar", "-xzvf")).toEqual(["-x", "-z", "-v", "-f"])
    expect(flags("curl", "-fsSL")).toEqual(["-f", "-s", "-S", "-L"])
    expect(flags("grep", "-rn")).toEqual(["-r", "-n"])
  })

  it("handles long options with values and find-style single-dash words", () => {
    expect(flags("grep", '--include="*.py"')).toEqual(["--include"])
    expect(flags("find", "-name")).toEqual(["-name"])
    expect(flags("find", '-name "*.js"')).toEqual(["-name"])
    expect(flags("find", "-delete")).toEqual(["-delete"])
  })

  it("returns nothing rather than guessing", () => {
    expect(flags("tar", "--no-such-flag")).toEqual([])
    expect(flags("find", "-nme")).toEqual([]) // not a mis-split into -n -m -e
  })

  it("only accepts safe program names for URLs", () => {
    expect(isManName("tar")).toBe(true)
    expect(isManName("g++")).toBe(true)
    expect(["../etc", "a b", "", "x/y", "-rf"].some(isManName)).toBe(false)
  })
})

describe("ownersOf: which program each flag belongs to", async () => {
  const { ownersOf } = await import("./use-man-pages")
  const p = (text: string, type: string, manPage: string | null = null) => ({ text, type, explanation: "", manPage }) as never

  it("assigns flags to the nearest preceding command and resets at pipes", () => {
    expect(
      ownersOf([p("find", "command", "find"), p("-name", "option"), p("|", "pipe"), p("-x", "option"), p("/usr/bin/grep", "command"), p("-l", "option")]),
    ).toEqual(["find", "find", null, null, "grep", "grep"])
  })
})

describe("man page layouts and lookups found by the eval", async () => {
  const { manCandidates } = await import("./manpage")
  const { ownersOf } = await import("./use-man-pages")
  const p = (text: string, type: string, manPage: string | null = null) => ({ text, type, explanation: "", manPage }) as never

  it("reads descriptions on the same line as the flag (GNU ls)", () => {
    expect(flags("ls", "-lah")).toEqual(["-l", "-a", "-h"])
    expect(page("ls").options.get("-l")?.text).toMatch(/^use a long listing format/)
  })

  it("reads descriptions after a blank line (sed)", () => {
    expect(flags("sed", "-i")).toEqual(["-i"])
    expect(page("sed").options.get("--in-place")?.text).toMatch(/edit files in place/)
  })

  it("matches a short option with its value attached", () => {
    expect(flags("sed", "-n5")).toEqual(["-n"])
    expect(flags("sed", "-n,")).toEqual(["-n"]) // non-alphanumeric value, like awk -F,
    expect(flags("curl", "-sL-")).toEqual(["-s", "-L"]) // bundle with a trailing value, like wget -qO-
  })

  it("tries subcommand pages first", () => {
    expect(manCandidates("docker system prune")).toEqual(["docker-system-prune", "docker-system", "docker"])
    expect(manCandidates("git log")).toEqual(["git-log", "git"])
    expect(manCandidates("tar")).toEqual(["tar"])
    expect(manCandidates("../x")).toEqual([])
  })

  it("collects subcommand words for git/docker/kubectl", () => {
    expect(ownersOf([p("git", "command"), p("log", "argument"), p("--oneline", "option")])).toEqual(["git", "git log", "git log"])
    expect(ownersOf([p("kubectl", "command"), p("get", "argument"), p("pods", "argument"), p("-n", "option")])[3]).toBe("kubectl get pods")
    expect(ownersOf([p("tar", "command"), p("archive", "argument"), p("-x", "option")])[2]).toBe("tar")
    expect(ownersOf([p("kill", "command", "kill(1)"), p("-9", "option")])).toEqual(["kill", "kill"]) // section suffix from the AI
  })
})

describe("more man layouts (inline samples)", () => {
  it("joins aliases listed on separate lines (wget)", () => {
    const wget = parseManPage("NAME\n       wget - The non-interactive network downloader.\n\n       -q\n       --quiet\n           Turn off Wget's output.\n\n       -O file\n       --output-document=file\n           The documents will not be written to the appropriate files.\n")
    expect(lookupFlag(wget, "-qO-").map((m) => m.flag)).toEqual(["-q", "-O"])
    expect(wget.options.get("--quiet")?.text).toBe("Turn off Wget's output.")
  })

  it("maps numeric and named signals to the --signal entry (kill)", () => {
    const kill = parseManPage("NAME\n       kill - terminate a process\n\n       -s, --signal signal\n           The signal to send.\n")
    expect(lookupFlag(kill, "-9")[0]?.header).toBe("-s, --signal signal")
    expect(lookupFlag(kill, "-TERM")[0]?.header).toBe("-s, --signal signal")
  })
})

