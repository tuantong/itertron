// src/tools/types.ts
// Re-export new canonical types from core
export type {
  Tool,
  ToolUseContext,
  ToolRenderResult,
  ToolResult,
  ValidationResult,
} from "../core/tools/types.js"

// Legacy alias — existing code that imports ToolContext still works
export type { ToolUseContext as ToolContext } from "../core/tools/types.js"
