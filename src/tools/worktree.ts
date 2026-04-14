import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const emptySchema = z.object({})

export const EnterWorktree: Tool<Record<string, never>> = {
  name: "EnterWorktree",
  description: "Create and enter a git worktree for isolated feature work.",
  inputSchema: emptySchema,
  maxResultSizeChars: 10_000,

  execute(_args: Record<string, never>, _ctx: ToolContext): Promise<ToolResult> {
    return Promise.resolve({
      data: { message: "Worktree isolation requires sandbox container. Use Agent tool with isolation: 'worktree' instead." },
    })
  },

  checkPermissions(_args: unknown, ctx: PermissionContext): PermissionResult {
    return checkPermission("EnterWorktree", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return false },
  isReadOnly(): boolean { return false },
  executionTarget(): "inline" { return "inline" },
}

export const ExitWorktree: Tool<Record<string, never>> = {
  name: "ExitWorktree",
  description: "Exit and clean up the current git worktree.",
  inputSchema: emptySchema,
  maxResultSizeChars: 10_000,

  execute(_args: Record<string, never>, _ctx: ToolContext): Promise<ToolResult> {
    return Promise.resolve({
      data: { message: "No active worktree to exit." },
    })
  },

  checkPermissions(_args: unknown, ctx: PermissionContext): PermissionResult {
    return checkPermission("ExitWorktree", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return false },
  isReadOnly(): boolean { return false },
  executionTarget(): "inline" { return "inline" },
}
