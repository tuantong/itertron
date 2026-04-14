import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  subject: z.string().describe("Brief title for the task"),
  description: z.string().describe("What needs to be done"),
  activeForm: z.string().optional().describe("Present continuous form for spinner display"),
  metadata: z.record(z.string(), z.unknown()).optional().describe("Arbitrary metadata"),
})

type Input = z.infer<typeof inputSchema>

export const TaskCreateTool: Tool<Input> = {
  name: "TaskCreate",
  description: "Create a new task to track progress on a piece of work.",
  inputSchema,
  maxResultSizeChars: 10_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult> {
    const taskStore = (ctx as any).taskStore
    const task = taskStore.create(ctx.sessionId, {
      subject: args.subject,
      description: args.description,
      activeForm: args.activeForm,
      metadata: args.metadata,
    })
    return {
      data: {
        taskId: task.id,
        subject: task.subject,
        status: task.status,
        message: `Task #${task.id} created successfully: ${task.subject}`,
      },
    }
  },

  checkPermissions(_args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("TaskCreate", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return false },
  executionTarget(): "inline" { return "inline" },
}
