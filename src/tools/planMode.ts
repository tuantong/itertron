import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const emptySchema = z.object({})

export const EnterPlanMode: Tool<Record<string, never>> = {
  name: "EnterPlanMode",
  description: "Enter read-only mode — restricts tool usage to read-only operations.",
  inputSchema: emptySchema,
  maxResultSizeChars: 1_000,

  execute(_args: Record<string, never>, _ctx: ToolContext): Promise<ToolResult> {
    return Promise.resolve({
      data: { mode: "plan", message: "Entered read-only mode. Only read-only operations allowed." },
    })
  },

  checkPermissions(_args: unknown, ctx: PermissionContext): PermissionResult {
    return checkPermission("EnterPlanMode", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "inline" { return "inline" },
}

export const ExitPlanMode: Tool<Record<string, never>> = {
  name: "ExitPlanMode",
  description: "Exit read-only mode — restores normal tool permissions.",
  inputSchema: emptySchema,
  maxResultSizeChars: 1_000,

  execute(_args: Record<string, never>, _ctx: ToolContext): Promise<ToolResult> {
    return Promise.resolve({
      data: { mode: "default", message: "Exited read-only mode. Full tool access restored." },
    })
  },

  checkPermissions(_args: unknown, ctx: PermissionContext): PermissionResult {
    return checkPermission("ExitPlanMode", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "inline" { return "inline" },
}
