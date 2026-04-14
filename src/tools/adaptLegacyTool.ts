// src/tools/adaptLegacyTool.ts
import type { z } from "zod/v4"
import type { PermissionResult } from "../permissions/types.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { Tool, ToolUseContext, ToolResult, ValidationResult } from "../core/tools/types.js"

/**
 * Shape of a tool written against the old interface (execute + description string).
 */
export interface LegacyToolDef<Input = any, Output = any> {
  name: string
  aliases?: string[]
  description: string
  inputSchema: z.ZodType<Input>
  searchHint?: string
  shouldDefer?: boolean
  maxResultSizeChars: number
  execute(args: Input, ctx: ToolUseContext): Promise<ToolResult<Output>>
  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult
  validateInput?(args: Input, ctx: ToolUseContext): Promise<ValidationResult>
  isConcurrencySafe(args: Input): boolean
  isReadOnly(args: Input): boolean
  isDestructive?(args: Input): boolean
  isSearchOrReadCommand?(args: Input): { isSearch: boolean; isRead: boolean; isList?: boolean }
  executionTarget(args: Input): "inline" | "mcp"
}

/**
 * Wrap a legacy tool (execute + description string) in the new Tool interface.
 */
export function adaptLegacyTool<I, O>(legacy: LegacyToolDef<I, O>): Tool<I, O> {
  return {
    // Identity
    name: legacy.name,
    aliases: legacy.aliases,
    searchHint: legacy.searchHint,

    // Schema
    inputSchema: legacy.inputSchema,

    // Configuration
    maxResultSizeChars: legacy.maxResultSizeChars,
    shouldDefer: legacy.shouldDefer,

    // Lifecycle — delegate to execute()
    call: (input, ctx) => legacy.execute(input, ctx),
    description: () => legacy.description,
    prompt: () => "",
    checkPermissions: (input, ctx) => legacy.checkPermissions(input, ctx.permissions),
    validateInput: legacy.validateInput,

    // Classification
    isConcurrencySafe: (input) => legacy.isConcurrencySafe(input),
    isReadOnly: (input) => legacy.isReadOnly(input),
    isDestructive: (input) => legacy.isDestructive?.(input) ?? false,
    isOpenWorld: () => false,
    toAutoClassifierInput: (input) => JSON.stringify(input),
    executionTarget: (input) => legacy.executionTarget(input),

    // Rendering defaults
    renderToolUseMessage: (input) => ({ text: `[${legacy.name}] ${JSON.stringify(input).slice(0, 200)}` }),
    renderToolResultMessage: () => ({ text: `[${legacy.name}] completed` }),
    renderToolUseProgressMessage: () => ({ text: `[${legacy.name}] in progress...` }),
    renderToolUseRejectedMessage: () => ({ text: `[${legacy.name}] rejected` }),
    renderToolUseErrorMessage: (_input, error) => ({ text: `[${legacy.name}] error: ${error.message}` }),

    // Activity defaults
    getActivityDescription: () => legacy.name,
    getToolUseSummary: () => "completed",
  }
}
