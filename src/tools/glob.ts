import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  pattern: z.string().describe("The glob pattern to match files against"),
  path: z.string().optional().describe("The directory to search in"),
})

type Input = z.infer<typeof inputSchema>

interface GlobOutput {
  filenames: string[]
  numFiles: number
  truncated: boolean
  durationMs: number
}

const MAX_RESULTS = 100

export const GlobTool: Tool<Input, GlobOutput> = {
  name: "Glob",
  description: "Fast file pattern matching tool that works with any codebase size.",
  inputSchema,
  maxResultSizeChars: 200_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult<GlobOutput>> {
    const { pattern, path: searchPath } = args

    // ── Local execution ────────────────────────
    const { globSync, statSync } = await import("fs")
    const { resolve, relative } = await import("path")

    // Resolve search directory
    const searchDir = searchPath
      ? searchPath.startsWith("/")
        ? searchPath
        : resolve(ctx.directory, searchPath)
      : ctx.directory

    // Verify it's a directory, not a file
    try {
      const stat = statSync(searchDir)
      if (!stat.isDirectory()) {
        throw new Error(`Path is not a directory: ${searchDir}`)
      }
    } catch (err: any) {
      if (err.code === "ENOENT") {
        throw new Error(`Directory not found: ${searchDir}`)
      }
      throw err
    }

    const start = Date.now()

    // Use Node 22's built-in globSync
    const matches = globSync(pattern, { cwd: searchDir })

    const truncated = matches.length > MAX_RESULTS
    const limited = truncated ? matches.slice(0, MAX_RESULTS) : matches

    // Relativize paths to ctx.directory
    const filenames = limited.map((f) => {
      const abs = resolve(searchDir, f)
      return relative(ctx.directory, abs)
    })

    const durationMs = Date.now() - start

    return Promise.resolve({
      data: { filenames, numFiles: filenames.length, truncated, durationMs },
    })
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("Glob", args.pattern, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "inline" { return "inline" },
}
