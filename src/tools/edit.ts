import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  file_path: z.string().describe("The absolute path to the file to modify"),
  old_string: z.string().describe("The text to replace (empty string = create new file)"),
  new_string: z.string().describe("The text to replace it with"),
  replace_all: z.boolean().optional().default(false).describe("Replace all occurrences"),
})

type Input = z.infer<typeof inputSchema>

interface EditOutput {
  result: string
  newContent?: string
}

export const EditTool: Tool<Input, EditOutput> = {
  name: "Edit",
  description:
    "Performs exact string replacements in files. Use empty old_string to create a new file.",
  inputSchema,
  maxResultSizeChars: 10_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult<EditOutput>> {
    const { file_path, old_string, new_string, replace_all } = args

    // ── Local execution ────────────────────────
    const { readFileSync, writeFileSync, statSync, mkdirSync } = await import("fs")
    const { dirname } = await import("path")

    // Create new file when old_string is empty
    if (old_string === "") {
      mkdirSync(dirname(file_path), { recursive: true })
      writeFileSync(file_path, new_string, "utf8")
      // Update readFileState cache
      const stat = statSync(file_path)
      ctx.readFileState.set(file_path, { content: new_string, timestamp: stat.mtimeMs })
      return Promise.resolve({
        data: { result: `Created file: ${file_path}` },
      })
    }

    // Validate: file must have been read first
    const cached = ctx.readFileState.get(file_path)
    if (!cached) {
      throw new Error(
        `File "${file_path}" has not been read yet. Use the Read tool first before editing.`,
      )
    }

    // Staleness check: compare mtime
    try {
      const stat = statSync(file_path)
      if (stat.mtimeMs > cached.timestamp) {
        // Re-read and update cache
        const fresh = readFileSync(file_path, "utf8")
        ctx.readFileState.set(file_path, { content: fresh, timestamp: stat.mtimeMs })
        throw new Error(
          `File "${file_path}" has been modified since last read. Please re-read it.`,
        )
      }
    } catch (err: any) {
      if (err.code === "ENOENT") {
        throw new Error(`File not found: ${file_path}`)
      }
      throw err
    }

    const currentContent = readFileSync(file_path, "utf8")

    // Check old_string exists
    if (!currentContent.includes(old_string)) {
      throw new Error(
        `old_string not found in "${file_path}". Make sure the string matches exactly.`,
      )
    }

    // Unique match check (unless replace_all)
    if (!replace_all) {
      const firstIdx = currentContent.indexOf(old_string)
      const secondIdx = currentContent.indexOf(old_string, firstIdx + 1)
      if (secondIdx !== -1) {
        throw new Error(
          `old_string is not unique in "${file_path}" (found multiple matches). ` +
            `Provide more context to make it unique, or set replace_all to true.`,
        )
      }
    }

    // Perform replacement
    let newContent: string
    if (replace_all) {
      newContent = currentContent.split(old_string).join(new_string)
    } else {
      newContent = currentContent.replace(old_string, new_string)
    }

    writeFileSync(file_path, newContent, "utf8")

    // Update cache
    const stat = statSync(file_path)
    ctx.readFileState.set(file_path, { content: newContent, timestamp: stat.mtimeMs })

    return Promise.resolve({
      data: { result: `Edited ${file_path}` },
    })
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("Edit", args.file_path, ctx)
  },

  isConcurrencySafe(): boolean {
    return false
  },

  isReadOnly(): boolean {
    return false
  },

  executionTarget(): "inline" {
    return "inline"
  },
}
