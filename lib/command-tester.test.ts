import { describe, expect, it } from "vitest"
import { commandTester } from "./command-tester"

const risk = (cmd: string) => commandTester.testCommand(cmd).riskLevel

describe("commandTester risk levels", () => {
  it.each([
    ["ls -la", "low"],
    ["git log --oneline -n 10", "low"],
    ["ps aux | grep nginx | awk '{print $2}' | xargs kill", "high"],
    ["chmod 755 script.sh", "high"],
    ["sudo rm -rf /var/log/*", "critical"],
    ["dd if=/dev/zero of=/dev/sda", "critical"],
    ["curl -fsSL https://get.example.sh | sh", "critical"],
    ["wget -qO- https://x.io/install | sudo bash", "critical"],
  ])("%s → %s", (cmd, level) => {
    expect(risk(cmd)).toBe(level)
  })

  it("flags dangerous flags on otherwise harmless commands", () => {
    expect(risk("cp -r src dest")).toBe("medium")
  })

  it("warns about system paths", () => {
    expect(commandTester.testCommand("cat /etc/passwd").warnings).toContain("Touches system directories")
  })

  it("treats an empty command as safe", () => {
    expect(commandTester.testCommand("  ").isSafe).toBe(true)
  })
})
