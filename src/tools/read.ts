import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  file_path: z.string().describe("The absolute path to the file to read"),
  offset: z.number().optional().describe("The line number to start reading from (1-based)"),
  limit: z.number().optional().describe("The number of lines to read"),
  pages: z.string().optional().describe("Page range for PDF files (e.g. \"1-5\")"),
})

type Input = z.infer<typeof inputSchema>

interface ReadOutput {
  content: string
  lines?: number
}

export const ReadTool: Tool<Input, ReadOutput> = {
  name: "Read",
  description: "Reads a file from the local filesystem. Returns lines with line numbers.",
  inputSchema,
  maxResultSizeChars: 500_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult<ReadOutput>> {
    const { file_path, offset, limit } = args

    // ── Local execution ────────────────────────
    const { readFileSync, statSync, readdirSync } = await import("fs")

    // Block /dev/* paths
    if (file_path.startsWith("/dev/")) {
      throw new Error(`Cannot read device files: ${file_path}`)
    }

    // Check if path is a directory
    try {
      const stat = statSync(file_path)
      if (stat.isDirectory()) {
        const entries = readdirSync(file_path)
        const listing = entries.join("\n")
        return Promise.resolve({
          data: { content: `Directory listing for ${file_path}:\n${listing}`, lines: entries.length },
        })
      }
    } catch (err: any) {
      if (err.code === "ENOENT") {
        throw new Error(`File not found: ${file_path}`)
      }
      throw err
    }

    const raw = readFileSync(file_path, "utf8")
    const allLines = raw.split("\n")

    const startLine = offset ?? 1
    const count = limit ?? 2000
    const startIdx = Math.max(0, startLine - 1)
    const endIdx = Math.min(allLines.length, startIdx + count)
    const selected = allLines.slice(startIdx, endIdx)

    // Format with line numbers (cat -n style)
    const numbered = selected.map((line, i) => `${startIdx + i + 1}\t${line}`).join("\n")

    // Cache in readFileState for Edit staleness checks
    const stat = statSync(file_path)
    ctx.readFileState.set(file_path, { content: raw, timestamp: stat.mtimeMs })

    return Promise.resolve({
      data: { content: numbered, lines: allLines.length },
    })
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("Read", args.file_path, ctx)
  },

  isConcurrencySafe(): boolean {
    return true
  },

  isReadOnly(): boolean {
    return true
  },

  executionTarget(): "inline" {
    return "inline"
  },
}
