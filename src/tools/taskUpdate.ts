import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  taskId: z.string().describe("The task ID to update"),
  status: z.enum(["pending", "in_progress", "completed", "deleted"]).optional(),
  subject: z.string().optional(),
  description: z.string().optional(),
  activeForm: z.string().optional(),
  owner: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional().describe("Merge keys; null deletes key"),
  addBlocks: z.array(z.string()).optional().describe("Task IDs this task blocks"),
  addBlockedBy: z.array(z.string()).optional().describe("Task IDs that block this task"),
})

type Input = z.infer<typeof inputSchema>

export const TaskUpdateTool: Tool<Input> = {
  name: "TaskUpdate",
  description: "Update a task's status, details, or dependencies.",
  inputSchema,
  maxResultSizeChars: 10_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult> {
    try {
      const taskStore = (ctx as any).taskStore
      const updated = taskStore.update(ctx.sessionId, args.taskId, {
        status: args.status,
        subject: args.subject,
        description: args.description,
        activeForm: args.activeForm,
        owner: args.owner,
        metadata: args.metadata,
        addBlocks: args.addBlocks,
        addBlockedBy: args.addBlockedBy,
      })
      return { data: { taskId: updated.id, ...updated } }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return { data: { error: message } }
    }
  },

  checkPermissions(_args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("TaskUpdate", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return false },
  executionTarget(): "inline" { return "inline" },
}
