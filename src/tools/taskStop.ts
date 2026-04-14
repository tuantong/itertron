import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  taskId: z.string().describe("The task ID to stop/delete"),
})

type Input = z.infer<typeof inputSchema>

export const TaskStopTool: Tool<Input> = {
  name: "TaskStop",
  description: "Stop and delete a task.",
  inputSchema,
  maxResultSizeChars: 10_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult> {
    const taskStore = (ctx as any).taskStore
    const task = taskStore.get(ctx.sessionId, args.taskId)
    if (!task) {
      return { data: { error: `Task #${args.taskId} not found` } }
    }
    taskStore.update(ctx.sessionId, args.taskId, { status: "deleted" })
    return { data: { taskId: args.taskId, stopped: true } }
  },

  checkPermissions(_args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("TaskStop", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return false },
  executionTarget(): "inline" { return "inline" },
}
