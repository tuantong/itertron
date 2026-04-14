// src/cli/tools/renders.ts
import type { ToolRenderResult } from "../../core/tools/types.js"

/**
 * Per-tool render overrides for CLI (Ink) rendering.
 * Each method returns a ToolRenderResult with an `ink` field.
 *
 * Tools not listed here fall back to the default text rendering
 * provided by their `renderToolUseMessage()` etc. methods.
 */
export interface ToolRenderExtension {
  renderToolUseMessage?(input: any): Partial<ToolRenderResult>
  renderToolResultMessage?(output: any): Partial<ToolRenderResult>
  renderToolUseProgressMessage?(input: any, progress: unknown): Partial<ToolRenderResult>
  renderToolUseRejectedMessage?(input: any): Partial<ToolRenderResult>
  renderToolUseErrorMessage?(input: any, error: Error): Partial<ToolRenderResult>
}

/**
 * Registry of CLI-specific render extensions, keyed by tool name.
 * Add entries here as tools get rich CLI rendering.
 */
export const toolRenderExtensions: Record<string, ToolRenderExtension> = {
  // Example (Ink components to be added as CLI rendering is built out):
  //
  // Bash: {
  //   renderToolUseMessage: (input) => ({
  //     text: `$ ${input.command}`,
  //     ink: () => React.createElement(BashToolUse, { command: input.command }),
  //   }),
  // },
}

/**
 * Apply CLI render extension to a tool's render result.
 * If an extension exists for the tool, merge its output over the base result.
 */
export function applyRenderExtension(
  toolName: string,
  method: keyof ToolRenderExtension,
  baseResult: ToolRenderResult,
  ...args: any[]
): ToolRenderResult {
  const ext = toolRenderExtensions[toolName]
  if (!ext) return baseResult

  const fn = ext[method] as ((...a: any[]) => Partial<ToolRenderResult>) | undefined
  if (!fn) return baseResult

  const override = fn(...args)
  return { ...baseResult, ...override }
}
