import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  file_path: z.string().describe("The absolute path to the file to write"),
  content: z.string().describe("The content to write to the file"),
})

type Input = z.infer<typeof inputSchema>

interface WriteOutput {
  filePath: string
  created: boolean
  size: number
}

export const WriteTool: Tool<Input, WriteOutput> = {
  name: "Write",
  description: "Writes a file to the local filesystem. Overwrites the existing file if present.",
  inputSchema,
  maxResultSizeChars: 10_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult<WriteOutput>> {
    const { file_path, content } = args

    // ── Local execution ────────────────────────
    const { existsSync, writeFileSync, statSync, mkdirSync } = await import("fs")
    const { resolve, dirname } = await import("path")

    // Resolve path: absolute or relative to ctx.directory
    const filePath = file_path.startsWith("/") ? file_path : resolve(ctx.directory, file_path)

    const fileExists = existsSync(filePath)

    // If file exists, verify it was read first via ctx.readFileState
    if (fileExists) {
      const cached = ctx.readFileState.get(filePath)
      if (!cached) {
        throw new Error(
          `File "${filePath}" already exists and has not been read yet. ` +
            `Use the Read tool first before overwriting an existing file.`,
        )
      }
    }

    // Create parent directories if needed
    mkdirSync(dirname(filePath), { recursive: true })

    // Write the content
    writeFileSync(filePath, content, "utf8")

    // Update readFileState with new content + timestamp
    const stat = statSync(filePath)
    ctx.readFileState.set(filePath, { content, timestamp: stat.mtimeMs })

    return Promise.resolve({
      data: { filePath, created: !fileExists, size: content.length },
    })
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("Write", args.file_path, ctx)
  },

  isConcurrencySafe(): boolean { return false },
  isReadOnly(): boolean { return false },
  executionTarget(): "inline" { return "inline" },
}
