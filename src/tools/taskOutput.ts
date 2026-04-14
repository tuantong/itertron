import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  taskId: z.string().describe("The task ID to retrieve output for"),
})

type Input = z.infer<typeof inputSchema>

export const TaskOutputTool: Tool<Input> = {
  name: "TaskOutput",
  description: "Get the output of a completed task.",
  inputSchema,
  maxResultSizeChars: 200_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult> {
    const task = await ctx.db.getTask(args.taskId)
    if (!task) {
      return { data: { error: "Task not found" } }
    }
    let output: string | null = null
    if (task.outputKey) {
      output = await ctx.storage.get(task.outputKey)
    }
    return { data: { taskId: args.taskId, output: output ?? "No output available" } }
  },

  checkPermissions(_args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("TaskOutput", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "inline" { return "inline" },
}
