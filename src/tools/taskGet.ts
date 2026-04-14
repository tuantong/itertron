import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  taskId: z.string().describe("The task ID to retrieve"),
})

type Input = z.infer<typeof inputSchema>

export const TaskGetTool: Tool<Input> = {
  name: "TaskGet",
  description: "Get the details of a specific task by ID.",
  inputSchema,
  maxResultSizeChars: 10_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult> {
    const taskStore = (ctx as any).taskStore
    const task = taskStore.get(ctx.sessionId, args.taskId)
    if (!task) {
      return { data: { error: `Task #${args.taskId} not found` } }
    }
    return { data: task }
  },

  checkPermissions(_args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("TaskGet", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "inline" { return "inline" },
}
