import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { ToolUseContext, ToolResult } from "../core/tools/types.js"
import { MEMORY_TYPES, parseMemoryType } from "./types.js"

const inputSchema = z.object({
  action: z.enum(["list", "get", "create", "update", "delete"]).describe("The memory operation"),
  id: z.string().optional().describe("Memory entry ID (for get/update/delete)"),
  name: z.string().optional().describe("Memory entry name (for create/update)"),
  type: z.string().optional().describe(`Memory entry type. Valid values: ${MEMORY_TYPES.join(", ")}`),
  description: z.string().optional().describe("Memory entry description"),
  content: z.string().optional().describe("Memory entry content"),
})

type Input = z.infer<typeof inputSchema>

const VALID_TYPES_MSG = MEMORY_TYPES.join(", ")

export const MemoryTool = {
  name: "Memory",
  description: "Read and write memory entries for persistent context across sessions.",
  inputSchema,
  maxResultSizeChars: 200_000,

  async execute(args: Input, ctx: ToolUseContext): Promise<ToolResult> {
    switch (args.action) {
      case "list": {
        const entries = await ctx.db.listMemory()
        if (entries.length === 0) return { data: { entries: [], message: "No memory entries found." } }
        const formatted = entries.map(e => `[${e.id}] ${e.name} (${e.type}): ${e.description}`).join("\n")
        return { data: { entries, formatted } }
      }
      case "get": {
        if (!args.id) return { data: { error: "id is required for get" } }
        const entry = await ctx.db.getMemory(args.id)
        if (!entry) return { data: { error: `Memory entry '${args.id}' not found` } }
        return { data: entry }
      }
      case "create": {
        if (!args.name || !args.content) return { data: { error: "name and content are required for create" } }
        const rawType = args.type ?? "reference"
        const validType = parseMemoryType(rawType)
        if (!validType) {
          return { data: { error: `Invalid memory type '${rawType}'. Valid types are: ${VALID_TYPES_MSG}` } }
        }
        const id = args.id ?? crypto.randomUUID()
        const created = await ctx.db.createMemory({
          id,
          name: args.name,
          type: validType,
          description: args.description ?? "",
          content: args.content,
        })
        return { data: { created, message: `Memory entry '${args.name}' created.` } }
      }
      case "update": {
        if (!args.id) return { data: { error: "id is required for update" } }
        const updates: Partial<{ content: string; description: string; name: string; type: string }> = {}
        if (args.name) updates.name = args.name
        if (args.type) {
          const validType = parseMemoryType(args.type)
          if (!validType) {
            return { data: { error: `Invalid memory type '${args.type}'. Valid types are: ${VALID_TYPES_MSG}` } }
          }
          updates.type = validType
        }
        if (args.description) updates.description = args.description
        if (args.content) updates.content = args.content
        await ctx.db.updateMemory(args.id, updates)
        return { data: { id: args.id, message: `Memory entry '${args.id}' updated.` } }
      }
      case "delete": {
        if (!args.id) return { data: { error: "id is required for delete" } }
        await ctx.db.deleteMemory(args.id)
        return { data: { id: args.id, message: `Memory entry '${args.id}' deleted.` } }
      }
    }
  },

  checkPermissions(_args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("Memory", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return false },
  executionTarget(): "inline" { return "inline" },
}
