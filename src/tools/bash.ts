import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"
import {
  isReadOnlyCommand,
  isSearchCommand,
  isReadCommand,
  isListCommand,
  isDestructiveCommand,
  detectBlockedSleep,
} from "./bash/commandClassification.js"
import { resolveShell } from "./shellUtil.js"

const MAX_TIMEOUT_MS = 600_000

// Common Unix command translations for Windows PowerShell
const WINDOWS_COMMAND_SUGGESTIONS: Record<string, string> = {
  'ls': 'Get-ChildItem (or dir)',
  'ls -la': 'Get-ChildItem -Force',
  'ls -l': 'Get-ChildItem | Format-List',
  'pwd': 'Get-Location (or pwd)',
  'cat': 'Get-Content (or type)',
  'grep': 'Select-String',
  'find': 'Get-ChildItem -Recurse',
  'ps': 'Get-Process',
  'kill': 'Stop-Process',
  'cp': 'Copy-Item',
  'mv': 'Move-Item',
  'rm': 'Remove-Item',
  'mkdir': 'New-Item -ItemType Directory',
  'touch': 'New-Item -ItemType File',
  'which': 'Get-Command',
  'env': 'Get-ChildItem Env:',
}

function suggestWindowsEquivalent(command: string): string | undefined {
  if (process.platform !== 'win32') return undefined

  const trimmed = command.trim()
  const suggestion = WINDOWS_COMMAND_SUGGESTIONS[trimmed]

  if (suggestion) {
    return `Command '${trimmed}' not found. Try: ${suggestion}`
  }

  // Check for partial matches
  const firstWord = trimmed.split(' ')[0]
  const partialSuggestion = WINDOWS_COMMAND_SUGGESTIONS[firstWord]
  if (partialSuggestion) {
    return `Command '${firstWord}' not found. Try: ${partialSuggestion}`
  }

  return undefined
}

const DEFAULT_TIMEOUT_MS = 120_000
const MAX_BUFFER = 10 * 1024 * 1024 // 10 MB

const inputSchema = z.object({
  command: z.string().describe("The command to execute"),
  timeout: z.number().optional().describe("Optional timeout in milliseconds (max 600000)"),
  description: z.string().optional().describe("Description of what the command does"),
  run_in_background: z
    .boolean()
    .optional()
    .describe("Set to true to run the command in the background"),
})

type Input = z.infer<typeof inputSchema>

interface BashOutput {
  stdout: string
  stderr: string
  interrupted: boolean
  exitCode?: number
  backgroundTaskId?: string
}

export const BashTool: Tool<Input, BashOutput> = {
  name: "Bash",
  description:
    "Executes a shell command and returns its output. " +
    "Uses bash on Linux/macOS, PowerShell on Windows. " +
    "The working directory persists between commands.",
  inputSchema,
  maxResultSizeChars: 500_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult<BashOutput>> {
    const { command, timeout } = args
    const timeoutMs = Math.min(timeout ?? DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS)

    // Block long sleep commands
    const sleepBlock = detectBlockedSleep(command)
    if (sleepBlock) {
      return {
        data: {
          stdout: "",
          stderr: sleepBlock,
          interrupted: false,
          exitCode: 1,
        },
      }
    }

    // ── Local execution ────────────────────────
    const { execSync, exec } = await import("child_process")

    if (args.run_in_background) {
      const shell = resolveShell()
      const child = exec(command, {
        cwd: ctx.directory,
        maxBuffer: MAX_BUFFER,
        timeout: timeoutMs,
        ...(shell ? { shell } : {}),
      })
      child.unref()
      return {
        data: {
          stdout: `Command started in background (pid: ${child.pid})`,
          stderr: "",
          interrupted: false,
          backgroundTaskId: String(child.pid),
        },
      }
    }

    try {
      const shell = resolveShell()
      const stdout = execSync(command, {
        cwd: ctx.directory,
        timeout: timeoutMs,
        maxBuffer: MAX_BUFFER,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
        ...(shell ? { shell } : {}),
      })
      return {
        data: { stdout: stdout ?? "", stderr: "", interrupted: false, exitCode: 0 },
      }
    } catch (err: any) {
      const interrupted = err.killed === true || err.signal === "SIGTERM"
      let stderr = err.stderr ?? err.message ?? ""

      // On Windows, provide helpful suggestions for common Unix commands
      if (process.platform === 'win32' && err.status !== 0) {
        const suggestion = suggestWindowsEquivalent(command)
        if (suggestion) {
          stderr = stderr ? `${stderr}\n\n💡 ${suggestion}` : suggestion
        }
      }

      return {
        data: {
          stdout: err.stdout ?? "",
          stderr,
          interrupted,
          exitCode: err.status ?? 1,
        },
      }
    }
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    // Destructive commands always require confirmation
    if (isDestructiveCommand(args.command)) {
      return {
        behavior: "ask",
        message: `Destructive command detected: "${args.command}". Approve?`,
      }
    }
    return checkPermission("Bash", args.command, ctx)
  },

  isConcurrencySafe(args: Input): boolean {
    return isReadOnlyCommand(args?.command ?? "")
  },

  isReadOnly(args: Input): boolean {
    return isReadOnlyCommand(args?.command ?? "")
  },

  isDestructive(args: Input): boolean {
    return isDestructiveCommand(args?.command ?? "")
  },

  isSearchOrReadCommand(args: Input): { isSearch: boolean; isRead: boolean; isList: boolean } {
    const cmd = args?.command ?? ""
    return {
      isSearch: isSearchCommand(cmd),
      isRead: isReadCommand(cmd),
      isList: isListCommand(cmd),
    }
  },

  executionTarget(): "inline" {
    return "inline"
  },
}
