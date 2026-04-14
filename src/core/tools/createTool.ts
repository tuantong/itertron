import type { Tool, ToolRenderResult, ToolResult, ToolUseContext, ValidationResult } from "./types.js"
import type { z } from "zod/v4"
import type { PermissionResult } from "../../permissions/types.js"

/**
 * Required fields when creating a tool. Everything else gets sensible defaults.
 */
type CreateToolDef<I, O> = {
  name: string
  inputSchema: z.ZodType<I>
  maxResultSizeChars: number
  call(input: I, context: ToolUseContext): Promise<ToolResult<O>>
} & Partial<Omit<Tool<I, O>, "name" | "inputSchema" | "maxResultSizeChars" | "call">>

/**
 * Create a Tool with sensible defaults for all optional methods.
 * Tool authors only need to provide: name, inputSchema, maxResultSizeChars, and call().
 */
export function createTool<I = any, O = any>(def: CreateToolDef<I, O>): Tool<I, O> {
  return {
    // Identity
    name: def.name,
    aliases: def.aliases,
    searchHint: def.searchHint,

    // Schema
    inputSchema: def.inputSchema,
    outputSchema: def.outputSchema,

    // Configuration
    maxResultSizeChars: def.maxResultSizeChars,
    shouldDefer: def.shouldDefer,

    // Lifecycle
    call: def.call,
    description: def.description ?? (() => def.name),
    prompt: def.prompt ?? (() => ""),
    checkPermissions: def.checkPermissions ?? (() => ({ behavior: "allow" }) as PermissionResult),
    validateInput: def.validateInput,

    // Security Classification
    isConcurrencySafe: def.isConcurrencySafe ?? (() => false),
    isReadOnly: def.isReadOnly ?? (() => false),
    isDestructive: def.isDestructive ?? (() => false),
    isOpenWorld: def.isOpenWorld ?? (() => false),
    getPath: def.getPath,
    toAutoClassifierInput: def.toAutoClassifierInput ?? ((input: I) => JSON.stringify(input)),
    executionTarget: def.executionTarget ?? (() => "inline"),

    // Rendering
    renderToolUseMessage: def.renderToolUseMessage ?? ((input: I): ToolRenderResult => ({
      text: `[${def.name}] ${JSON.stringify(input).slice(0, 200)}`,
    })),
    renderToolResultMessage: def.renderToolResultMessage ?? ((_output: O): ToolRenderResult => ({
      text: `[${def.name}] completed`,
    })),
    renderToolUseProgressMessage: def.renderToolUseProgressMessage ?? ((input: I, _progress: unknown): ToolRenderResult => ({
      text: `[${def.name}] in progress...`,
    })),
    renderToolUseRejectedMessage: def.renderToolUseRejectedMessage ?? ((input: I): ToolRenderResult => ({
      text: `[${def.name}] rejected`,
    })),
    renderToolUseErrorMessage: def.renderToolUseErrorMessage ?? ((input: I, error: Error): ToolRenderResult => ({
      text: `[${def.name}] error: ${error.message}`,
    })),

    // Activity
    getActivityDescription: def.getActivityDescription ?? (() => def.name),
    getToolUseSummary: def.getToolUseSummary ?? (() => "completed"),
  }
}
