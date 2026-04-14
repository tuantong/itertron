import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({})

type Input = z.infer<typeof inputSchema>

export const TaskListTool: Tool<Input> = {
  name: "TaskList",
  description: "List all tasks in the current session.",
  inputSchema,
  maxResultSizeChars: 50_000,

  async execute(_args: Input, ctx: ToolContext): Promise<ToolResult> {
    const taskStore = (ctx as any).taskStore
    const tasks = taskStore.list(ctx.sessionId)
    return { data: { tasks, count: tasks.length } }
  },

  checkPermissions(_args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("TaskList", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "inline" { return "inline" },
}
