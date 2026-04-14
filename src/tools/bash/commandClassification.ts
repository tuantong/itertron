const SEARCH_COMMANDS = new Set([
  "find", "grep", "rg", "ag", "ack", "locate", "which", "whereis",
])

const READ_COMMANDS = new Set([
  "cat", "head", "tail", "less", "more", "wc", "stat", "file",
  "strings", "jq", "yq", "awk", "cut", "sort", "uniq", "tr",
  "diff", "comm", "paste", "nl", "od", "xxd", "hexdump",
])

const LIST_COMMANDS = new Set(["ls", "tree", "du", "df"])

const SILENT_COMMANDS = new Set([
  "mv", "cp", "rm", "mkdir", "rmdir", "chmod", "chown", "chgrp",
  "touch", "ln", "cd", "export", "unset", "wait",
])

const DESTRUCTIVE_PATTERNS = [
  /\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|(-[a-zA-Z]*f[a-zA-Z]*r))\b/,
  /\brm\s+-[a-zA-Z]*f\b/,
  /\bgit\s+push\s+.*--force\b/,
  /\bgit\s+reset\s+--hard\b/,
  /\bgit\s+clean\s+-[a-zA-Z]*f\b/,
  /\bgit\s+branch\s+-D\b/,
  /\bDROP\s+(TABLE|DATABASE|SCHEMA)\b/i,
  /\bTRUNCATE\s+TABLE\b/i,
  /\bDELETE\s+FROM\b/i,
  /\b>\s*\/dev\/sd[a-z]/,
  /\bdd\s+.*of=\/dev\//,
  /\bmkfs\b/,
]

export function getBaseCommand(command: string): string {
  const trimmed = command.trim()
  const parts = trimmed.split(/\s+/)
  let i = 0
  while (i < parts.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(parts[i])) {
    i++
  }
  return parts[i] ?? ""
}

export function splitCommandParts(command: string): string[] {
  return command
    .split(/\s*(?:&&|\|\||[;|])\s*/)
    .map((p) => p.trim())
    .filter(Boolean)
}

export function isSearchCommand(command: string): boolean {
  const base = getBaseCommand(command)
  return SEARCH_COMMANDS.has(base)
}

export function isReadCommand(command: string): boolean {
  const base = getBaseCommand(command)
  if (!READ_COMMANDS.has(base)) return false
  if (base === "sed" && /\s-i\b/.test(command)) return false
  if (base === "awk" && /\s-i\b/.test(command)) return false
  return true
}

export function isListCommand(command: string): boolean {
  const base = getBaseCommand(command)
  return LIST_COMMANDS.has(base)
}

export function isSilentCommand(command: string): boolean {
  const base = getBaseCommand(command)
  return SILENT_COMMANDS.has(base)
}

export function isDestructiveCommand(command: string): boolean {
  return DESTRUCTIVE_PATTERNS.some((pattern) => pattern.test(command))
}

export function isReadOnlyCommand(command: string): boolean {
  const parts = splitCommandParts(command)
  if (parts.length === 0) return true
  return parts.every((part) => {
    const base = getBaseCommand(part)
    return (
      SEARCH_COMMANDS.has(base) ||
      READ_COMMANDS.has(base) ||
      LIST_COMMANDS.has(base) ||
      base === "echo" ||
      base === "printf" ||
      base === "true" ||
      base === "false" ||
      base === "test" ||
      base === "[" ||
      (base === "git" && isReadOnlyGitCommand(part))
    )
  })
}

function isReadOnlyGitCommand(command: string): boolean {
  const readOnlyGitSubcommands = new Set([
    "status", "log", "diff", "show", "branch", "tag", "remote",
    "describe", "rev-parse", "ls-files", "ls-tree", "blame",
    "shortlog", "reflog", "config",
  ])
  const parts = command.trim().split(/\s+/)
  const gitIdx = parts.indexOf("git")
  if (gitIdx === -1) return false
  const subcommand = parts[gitIdx + 1]
  return subcommand ? readOnlyGitSubcommands.has(subcommand) : false
}

export function detectBlockedSleep(command: string): string | null {
  const match = /^sleep\s+(\d+)\s*$/.exec(command.trim())
  if (!match) return null
  const secs = parseInt(match[1], 10)
  if (secs < 2) return null
  return `Blocked: sleep ${secs}s. Use run_in_background instead of sleeping.`
}
