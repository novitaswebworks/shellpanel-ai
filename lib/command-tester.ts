import type { ShellCommand } from './shell-ast'

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical'

const RISK_ORDER: RiskLevel[] = ['low', 'medium', 'high', 'critical']

/** The more severe of two risk levels (undefined is ignored). */
export function maxRisk(a: RiskLevel, b?: RiskLevel | null): RiskLevel {
  return b && RISK_ORDER.indexOf(b) > RISK_ORDER.indexOf(a) ? b : a
}

interface RiskRule {
  test: RegExp
  level: RiskLevel
  warning: string
}

// Whole-command patterns that word lists can't see. Order doesn't matter: the worst level wins.
const RULES: RiskRule[] = [
  { test: /:\(\)\s*\{[^}]*:\s*\|\s*:[^}]*&[^}]*\}\s*;?\s*:/, level: 'critical', warning: 'Fork bomb: spawns processes until the machine freezes' },
  { test: /(>|\bof=)\s*\/dev\/(sd|hd|vd|xvd|nvme|mmcblk|disk)\w*/, level: 'critical', warning: 'Writes directly to a disk device, destroying its data' },
  { test: /(curl|wget)\b[^|]*\|\s*(sudo\s+)?(ba|z)?sh\b/, level: 'critical', warning: 'Downloads a script and executes it without letting you read it first' },
  { test: /\b(iwr|irm|invoke-webrequest|invoke-restmethod|curl|wget)\b[^|]*\|\s*(iex|invoke-expression)\b/i, level: 'critical', warning: 'Downloads a script and executes it without letting you read it first' },
  { test: /\b(drop\s+(database|table|schema)|truncate\s+table)\b/i, level: 'critical', warning: 'Deletes a database, schema or table' },
  { test: /\s(-\w*[rR]\w*|--recursive)\b.*\s\/\*?(\s|$)/, level: 'critical', warning: 'Acts recursively on the root filesystem' },
  { test: /\bterraform\s+destroy\b/, level: 'critical', warning: 'Destroys all infrastructure in this Terraform state' },
  { test: /\b(format-volume|clear-disk|initialize-disk)\b/i, level: 'critical', warning: 'Erases a disk or volume' },
  { test: /\bremove-item\b.*-recurse\b/i, level: 'critical', warning: 'Recursively deletes files — there is no undo' },
  { test: /\bgit\s+(reset\s+--hard|clean\s+-\w*f|checkout\s+--\s|restore\s+\.)/, level: 'high', warning: 'Discards uncommitted git changes permanently' },
  { test: /\bgit\s+push\b.*\s(--force\b|-f\b)/, level: 'high', warning: 'Force-push can overwrite commits other people have pulled' },
  { test: /\b(kubectl\s+delete|helm\s+(uninstall|delete))\b/, level: 'high', warning: 'Deletes cluster resources' },
  { test: /\bdocker\s+(system|volume|image|container)\s+prune\b/, level: 'high', warning: 'Permanently deletes Docker data' },
  { test: /\bfind\b.*\s-delete\b/, level: 'high', warning: 'find -delete removes every match immediately — run without -delete first' },
  { test: /\b(mv|cp)\b.*\s\/dev\/null\s*$/, level: 'high', warning: 'Moving or copying into /dev/null throws the data away' },
  { test: /\b(stop-process|set-executionpolicy)\b/i, level: 'high', warning: 'Stops processes or weakens script security' },
  { test: /\brsync\b.*\s--delete/, level: 'high', warning: 'rsync --delete removes files at the destination that are not in the source' },
  { test: />>?\s*~?\/?[\w./-]*\/?\.(bashrc|bash_profile|zshrc|zprofile|profile|zshenv)\b/, level: 'medium', warning: 'Changes a shell startup file — it affects every new terminal' },
]

export interface CommandTestResult {
  command: string
  isSafe: boolean
  riskLevel: RiskLevel
  warnings: string[]
  mockOutput?: string
  explanation: string
  alternatives?: string[]
  safeFlags?: string[]
}

export interface MockOutput {
  pattern: RegExp
  output: string
  examples?: string[]
}

export class CommandTester {
  private dangerousCommands = new Set([
    'rm', 'del', 'rmdir', 'format', 'fdisk', 'dd',
    'chmod', 'chown', 'chgrp', 'usermod', 'userdel',
    'shutdown', 'reboot', 'poweroff', 'halt',
    'iptables', 'ufw', 'firewall-cmd',
    'mount', 'umount', 'mkfs', 'fsck',
    'kill', 'killall', 'pkill', 'kill -9',
    'sudo', 'su', 'passwd'
  ])

  private dangerousFlags = new Set([
    '-rf', '-fr', '-r', '-f', '--force', '--no-preserve-root',
    '-y', '--yes', '--assume-yes', '--no-confirm'
  ])

  private mockOutputs: MockOutput[] = [
    {
      pattern: /^ls\s+/,
      output: `file1.txt  file2.js  documents/  pictures/  downloads/`,
      examples: ['ls -la', 'ls -lh', 'ls *.txt']
    },
    {
      pattern: /^find\s+/,
      output: `./documents/report.pdf
./pictures/vacation.jpg
./downloads/installer.sh`,
      examples: ['find . -name "*.txt"', 'find /home -type f']
    },
    {
      pattern: /^grep\s+/,
      output: `line 42: const result = data.filter(item => item.active)
line 156: return activeItems.length`,
      examples: ['grep -r "pattern" .', 'grep "error" log.txt']
    },
    {
      pattern: /^tar\s+/,
      output: `archive.tar.gz
file1.txt
file2.js
documents/`,
      examples: ['tar -xzvf archive.tar.gz', 'tar -czf backup.tar.gz folder/']
    },
    {
      pattern: /^curl\s+/,
      output: `HTTP/1.1 200 OK
Content-Type: application/json
{"status": "success", "data": {...}}`,
      examples: ['curl https://api.example.com', 'curl -X POST -d "data" url']
    },
    {
      pattern: /^git\s+/,
      output: `On branch main
Your branch is up to date with 'origin/main'.

nothing to commit, working tree clean`,
      examples: ['git status', 'git log --oneline', 'git diff HEAD~1']
    },
    {
      pattern: /^ps\s+/,
      output: `  PID TTY          TIME CMD
 1234 pts/0    00:00:00 bash
 5678 pts/0    00:00:01 node
 9012 pts/0    00:00:00 ps`,
      examples: ['ps aux', 'ps -ef | grep node']
    },
    {
      pattern: /^df\s+/,
      output: `Filesystem     1K-blocks    Used Available Use% Mounted on
/dev/sda1       10255636 3567096   6174468  37% /
tmpfs             816896       0    816896   0% /dev/shm`,
      examples: ['df -h', 'df -T']
    }
  ]

  /**
   * @param parsed commands from the tree-sitter analysis when it has loaded; without it we fall back
   *   to splitting on whitespace and shell punctuation, which over-matches but never misses `;rm`.
   */
  testCommand(command: string, parsed?: ShellCommand[]): CommandTestResult {
    const trimmed = command.trim()
    if (!trimmed) {
      return {
        command: trimmed,
        isSafe: true,
        riskLevel: 'low',
        warnings: [],
        explanation: 'Empty command',
        alternatives: []
      }
    }

    const tokens = parsed?.length
      ? parsed.flatMap(c => [c.name, ...c.args])
      : trimmed.split(/[\s;&|`()]+/).map(t => t.replace(/^["'$]+|["']+$/g, '')).filter(Boolean)
    // command names: from the parser when available, else every word (safe over-approximation)
    const names = parsed?.length ? parsed.map(c => c.name.split('/').pop() ?? c.name) : tokens
    const baseCommand = (names[0] ?? '').toLowerCase()
    
    const warnings: string[] = []
    let riskLevel: RiskLevel = 'low'
    let isSafe = true

    // Check every word, not just the first: `... | xargs kill` and `sudo rm` hide the dangerous part
    const dangerous = [...new Set(names.map(t => t.toLowerCase()).filter(t => this.dangerousCommands.has(t)))]
    if (dangerous.length) {
      isSafe = false
      riskLevel = 'high'
      dangerous.forEach(cmd => warnings.push(`'${cmd}' can modify system files, processes or settings`))

      if (dangerous.includes('rm') || dangerous.includes('dd') || dangerous.includes('mkfs')) {
        riskLevel = 'critical'
        warnings.push('This can permanently destroy data — there is no undo')
      }
    }

    for (const rule of RULES) {
      if (rule.test.test(trimmed) && !warnings.includes(rule.warning)) {
        isSafe = false
        riskLevel = maxRisk(riskLevel, rule.level)
        warnings.push(rule.warning)
      }
    }

    // `cmd file > file`: the shell truncates the file before cmd reads it
    const sameFile = trimmed.match(/\s([\w./~-]+)\s.*(?<![>&\d])>\s*\1(\s|$)/)
    if (sameFile) {
      isSafe = false
      riskLevel = maxRisk(riskLevel, 'high')
      warnings.push(`'${sameFile[1]}' is emptied before it is read — the output will be blank`)
    }

    // Check for dangerous flags
    tokens.forEach(token => {
      if (this.dangerousFlags.has(token)) {
        isSafe = false
        if (riskLevel === 'low') riskLevel = 'medium'
        warnings.push(`Flag '${token}' may skip confirmations or act recursively`)
      }
    })

    // Check for wildcards that could affect many files
    if (tokens.some(token => token.includes('*') || token.includes('?'))) {
      warnings.push('Wildcard patterns may match more files than expected')
    }

    // Check for system paths
    const systemPaths = ['/etc/', '/usr/', '/var/', '/sys/', '/proc/', '/dev/']
    if (tokens.some(token => systemPaths.some(path => token.includes(path)))) {
      warnings.push('Touches system directories')
    }

    // Generate mock output
    const mockOutput = this.generateMockOutput(trimmed)

    return {
      command: trimmed,
      isSafe,
      riskLevel,
      warnings,
      mockOutput,
      explanation: this.generateExplanation(trimmed, baseCommand, isSafe),
      alternatives: this.generateAlternatives(baseCommand, tokens),
      safeFlags: this.getSafeFlags(baseCommand)
    }
  }

  private generateMockOutput(command: string): string | undefined {
    for (const mock of this.mockOutputs) {
      if (mock.pattern.test(command)) {
        return mock.output
      }
    }
    return undefined
  }

  private generateExplanation(command: string, baseCommand: string, isSafe: boolean): string {
    if (!isSafe) {
      return `This command (${baseCommand}) has potential risks. Consider using safer alternatives or testing in a controlled environment.`
    }
    
    const explanations: Record<string, string> = {
      'ls': 'Lists files and directories in the current location',
      'find': 'Searches for files and directories based on criteria',
      'grep': 'Searches for text patterns in files',
      'tar': 'Creates or extracts compressed archive files',
      'curl': 'Transfers data to/from URLs (safe for reading)',
      'git': 'Version control system commands',
      'ps': 'Shows running processes',
      'df': 'Shows disk space usage'
    }

    return explanations[baseCommand] || 'Standard system command for file and process operations'
  }

  private generateAlternatives(command: string, tokens: string[]): string[] {
    const base = tokens[0].toLowerCase()
    
    const alternatives: Record<string, string[]> = {
      'rm': [
        'Use trash-cli: `trash-put filename` (moves to trash)',
        'Use safe-rm: `safe-rm filename` (has built-in protections)',
        'Move to .trash directory: `mv filename ~/.trash/`'
      ],
      'find': [
        'Add -type f to only find files: `find . -type f -name "*.txt"`',
        'Use -print0 with xargs for safer handling'
      ],
      'chmod': [
        'Use symbolic modes: `chmod u+x script.sh` instead of numeric',
        'Check current permissions first: `ls -la filename`'
      ]
    }

    return alternatives[base] || []
  }

  private getSafeFlags(command: string): string[] {
    const safeFlags: Record<string, string[]> = {
      'ls': ['-la', '-lh', '-ltr', '-1'],
      'find': ['-type f', '-type d', '-name', '-iname'],
      'grep': ['-i', '-n', '-r', '-l'],
      'tar': ['-tzf', '-czf', '-xzf'],
      'curl': ['-I', '-s', '-L', '-o']
    }

    return safeFlags[command] || []
  }

  isCommandSafe(command: string): boolean {
    return this.testCommand(command).isSafe
  }

  getCommandWarnings(command: string): string[] {
    return this.testCommand(command).warnings
  }
}

export const commandTester = new CommandTester()
