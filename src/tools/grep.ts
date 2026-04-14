import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"
import { resolveShell } from "./shellUtil.js"

const inputSchema = z.object({
  pattern: z.string().describe("The regular expression pattern to search for"),
  path: z.string().optional().describe("File or directory to search in"),
  glob: z.string().optional().describe("Glob pattern to filter files"),
  output_mode: z.enum(["content", "files_with_matches", "count"]).optional()
    .describe("Output mode: content, files_with_matches, or count"),
  "-B": z.number().optional().describe("Number of lines to show before each match"),
  "-A": z.number().optional().describe("Number of lines to show after each match"),
  "-C": z.number().optional().describe("Alias for context"),
  context: z.number().optional().describe("Number of lines to show before and after each match"),
  "-n": z.boolean().optional().describe("Show line numbers in output"),
  "-i": z.boolean().optional().describe("Case insensitive search"),
  type: z.string().optional().describe("File type to search (e.g., js, py, rust)"),
  head_limit: z.number().optional().describe("Limit output to first N lines/entries"),
  offset: z.number().optional().describe("Skip first N lines/entries"),
  multiline: z.boolean().optional().describe("Enable multiline mode"),
})

type Input = z.infer<typeof inputSchema>

type OutputMode = "content" | "files_with_matches" | "count"

interface GrepOutput {
  mode: OutputMode
  content?: string
  filenames?: string[]
  numFiles?: number
  appliedLimit?: number
}

const DEFAULT_HEAD_LIMIT = 250

export const GrepTool: Tool<Input, GrepOutput> = {
  name: "Grep",
  description: "A powerful search tool built on ripgrep. Supports full regex syntax.",
  inputSchema,
  maxResultSizeChars: 200_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult<GrepOutput>> {
    // ── Local execution ────────────────────────
    const { execSync } = await import("child_process")
    const { resolve } = await import("path")

    const {
      pattern,
      path: searchPath,
      glob: globPattern,
      output_mode,
      "-B": before,
      "-A": after,
      "-C": contextAlias,
      context: contextLines,
      "-n": lineNumbers,
      "-i": caseInsensitive,
      type: fileType,
      head_limit,
      offset,
      multiline,
    } = args

    const mode: OutputMode = output_mode ?? "content"

    // Resolve search path
    const searchTarget = searchPath
      ? searchPath.startsWith("/")
        ? searchPath
        : resolve(ctx.directory, searchPath)
      : ctx.directory

    // Build rg command parts
    const rgArgs: string[] = [
      "--hidden",
      "--max-columns=500",
      "--glob=!.git",
      "--glob=!.svn",
      "--glob=!.hg",
      "--glob=!.bzr",
    ]

    // Output mode flags
    if (mode === "files_with_matches") {
      rgArgs.push("-l")
    } else if (mode === "count") {
      rgArgs.push("-c")
    }

    // Context flags
    const ctx_lines = contextAlias ?? contextLines
    if (ctx_lines !== undefined) {
      rgArgs.push(`-C${ctx_lines}`)
    } else {
      if (before !== undefined) rgArgs.push(`-B${before}`)
      if (after !== undefined) rgArgs.push(`-A${after}`)
    }

    // Other flags
    if (lineNumbers) rgArgs.push("-n")
    if (caseInsensitive) rgArgs.push("-i")
    if (multiline) rgArgs.push("-U", "--multiline-dotall")
    if (fileType) rgArgs.push(`--type=${fileType}`)
    if (globPattern) rgArgs.push(`--glob=${globPattern}`)

    // Escape the pattern for shell
    const escapedPattern = pattern.replace(/'/g, "'\\''")
    const escapedTarget = searchTarget.replace(/'/g, "'\\''")

    const cmd = `rg ${rgArgs.join(" ")} '${escapedPattern}' '${escapedTarget}'`

    let rawOutput = ""
    try {
      const shell = resolveShell()
      rawOutput = execSync(cmd, {
        encoding: "utf8",
        cwd: ctx.directory,
        maxBuffer: 10 * 1024 * 1024,
        ...(shell ? { shell } : {}),
      })
    } catch (err: any) {
      // Exit code 1 = no matches (not an error)
      if (err.status === 1) {
        rawOutput = ""
      } else if (err.status === 2 || err.stderr) {
        throw new Error(`rg error: ${err.stderr ?? err.message}`)
      } else {
        // No matches or other non-fatal exit
        rawOutput = err.stdout ?? ""
      }
    }

    const headLimit = head_limit ?? DEFAULT_HEAD_LIMIT
    const skip = offset ?? 0

    if (mode === "files_with_matches") {
      let files = rawOutput.split("\n").filter(Boolean)
      if (skip > 0) files = files.slice(skip)
      const truncated = files.length > headLimit
      files = files.slice(0, headLimit)
      return Promise.resolve({
        data: { mode, filenames: files, numFiles: files.length, appliedLimit: headLimit },
      })
    }

    if (mode === "count") {
      let lines = rawOutput.split("\n").filter(Boolean)
      if (skip > 0) lines = lines.slice(skip)
      lines = lines.slice(0, headLimit)
      return Promise.resolve({
        data: { mode, content: lines.join("\n"), appliedLimit: headLimit },
      })
    }

    // content mode
    let lines = rawOutput.split("\n")
    if (skip > 0) lines = lines.slice(skip)
    lines = lines.slice(0, headLimit)
    const content = lines.join("\n")

    return Promise.resolve({
      data: { mode, content, appliedLimit: headLimit },
    })
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("Grep", args.pattern, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "inline" { return "inline" },
}
