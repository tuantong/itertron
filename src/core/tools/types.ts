// src/core/tools/types.ts
import type { z } from "zod/v4"
import type { StateAccessor } from "../state/types.js"
import type { AppState, ThinkingConfig } from "../state/AppState.js"
import type { PermissionResult } from "../../permissions/types.js"
import type { PermissionContext } from "../../permissions/engine.js"
import type { Bus } from "../../bus.js"
import type { Db } from "../../storage/db.js"
import type { StorageAdapter } from "../../storage/storage.js"
import type { StreamMessage, ToolDef } from "../../providers/types.js"

// ── Rendering ──────────────────────────────────────────────────────────────

/**
 * Dual-runtime render result.
 * - `text`: plain text (Worker, logs, fallback)
 * - `structured`: structured data (Worker API responses)
 * - `ink`: React/Ink component factory (CLI only, never imported in Worker)
 */
export interface ToolRenderResult {
  text: string
  structured?: Record<string, unknown>
  ink?: () => unknown // JSX.Element at runtime, unknown here to avoid React dep in core
}

// ── Tool Result ────────────────────────────────────────────────────────────

export interface ToolResult<T = unknown> {
  data: T
  newMessages?: StreamMessage[]
}

export interface ValidationResult {
  valid: boolean
  error?: string
}

// ── ToolUseContext ──────────────────────────────────────────────────────────

/**
 * Context passed to every tool's `call()` method.
 * Aligned with CC's ToolUseContext.
 */
export interface ToolUseContext {
  // State (Phase 1)
  state: StateAccessor<AppState>

  // Tool registry access
  tools: {
    get(name: string): Tool | undefined
    definitions(): ToolDef[]
    deferredNames(): string[]
  }

  // Permissions
  permissions: PermissionContext

  // Infrastructure
  bus: Bus
  db: Db
  storage: StorageAdapter

  // Session
  sessionId: string
  directory: string
  messages: StreamMessage[]
  abortController: AbortController
  readFileState: Map<string, { content: string; timestamp: number }>

  // Model context
  thinkingConfig: ThinkingConfig
  mainLoopModel: string
  modelConfig?: import("../config/types.js").ModelConfig

  // Agent context (optional)
  agentId?: string
  agentType?: string

  // Skills
  skillRegistry?: import("../skills/registry.js").SkillRegistry

  /** Command registry (Phase 8) */
  commandRegistry?: import("../commands/registry.js").CommandRegistry

  // MCP
  mcpClients?: import("../mcp/connectionManager.js").MCPConnectionManager

  // Full tool registry (needed by Agent tool to spawn sub-agents)
  toolRegistry?: import("./registry.js").ToolRegistry

  // Runtime-specific
  providers?: any
  agentRegistry?: any
  backgroundRunner?: any
  taskStore?: any
}

// ── Tool Interface ─────────────────────────────────────────────────────────

export interface Tool<Input = any, Output = any> {
  // Identity
  name: string
  aliases?: string[]
  searchHint?: string

  // Schema
  inputSchema: z.ZodType<Input>
  outputSchema?: z.ZodType<Output>

  // Configuration
  maxResultSizeChars: number
  shouldDefer?: boolean

  // Lifecycle
  call(input: Input, context: ToolUseContext): Promise<ToolResult<Output>>
  description(): string
  prompt(): string
  checkPermissions(input: Input, context: ToolUseContext): PermissionResult
  validateInput?(input: Input, context: ToolUseContext): Promise<ValidationResult>

  // Security Classification
  isConcurrencySafe(input: Input): boolean
  isReadOnly(input: Input): boolean
  isDestructive(input: Input): boolean
  isOpenWorld(input: Input): boolean
  getPath?(input: Input): string
  toAutoClassifierInput(input: Input): string
  executionTarget(input: Input): "inline" | "mcp"

  // Rendering
  renderToolUseMessage(input: Input): ToolRenderResult
  renderToolResultMessage(output: Output): ToolRenderResult
  renderToolUseProgressMessage(input: Input, progress: unknown): ToolRenderResult
  renderToolUseRejectedMessage(input: Input): ToolRenderResult
  renderToolUseErrorMessage(input: Input, error: Error): ToolRenderResult

  // Activity
  getActivityDescription(input: Input): string
  getToolUseSummary(input: Input, output: Output): string
}
