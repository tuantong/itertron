import type { StreamMessage, StreamEvent, StreamOptions } from "../../providers/types.js"
import type { ToolRegistry } from "../../tools/registry.js"
import type { PermissionContext } from "../../permissions/engine.js"
import type { Bus } from "../../bus.js"
import type { StateAccessor } from "../state/types.js"
import type { AppState, ThinkingConfig } from "../state/AppState.js"
import type { ToolUseContext } from "../tools/types.js"
import type { StopHook } from "../../query/stopHooks.js"
import type { CollapseState, CompactionDeps } from "../context/types.js"
import type { SnipResult } from "../context/snipHistory.js"

// ── QueryEvent ─────────────────────────────────────────────────────────────

export interface ToolCallInfo {
  id: string
  name: string
}

export interface ToolResultInfo {
  toolUseId: string
  content: string
  isError?: boolean
}

export type QueryEvent =
  | { type: "stream_request_start"; turnCount: number }
  | { type: "stream_request_end" }
  | { type: "text-delta"; text: string }
  | { type: "thinking-delta"; text: string }
  | { type: "tool-call"; id: string; name: string; args: Record<string, unknown> }
  | { type: "tool_execution_start"; tools: ToolCallInfo[] }
  | { type: "tool_progress"; toolId: string; progress: unknown }
  | { type: "tool_execution_end"; results: ToolResultInfo[] }
  | {
      type: "usage"
      input: number
      output: number
      cacheRead?: number
      cacheWrite?: number
      model: string
    }
  | { type: "status"; message: string }
  | { type: "done"; stopReason: string }
  | { type: "error"; error: Error; recoverable: boolean }
  | { type: "message"; message: StreamMessage }

// ── QueryTransition ────────────────────────────────────────────────────────

export type QueryTransition =
  | { type: "next_turn" }
  | { type: "reactive_compact_retry" }
  | { type: "max_output_tokens_escalate" }
  | { type: "max_output_tokens_recovery" }
  | { type: "stop_hook_blocking" }
  | { type: "collapse_drain_retry" }
  | { type: "token_budget_continuation" }

// ── QueryDeps ──────────────────────────────────────────────────────────────

export interface QueryDeps {
  callModel: (opts: StreamOptions) => AsyncGenerator<StreamEvent>
  microcompact: (messages: StreamMessage[]) => StreamMessage[]
  autocompact: (messages: StreamMessage[], model: string) => Promise<StreamMessage[]>
  snipHistory: (messages: StreamMessage[], tokenBudget: number, deps: CompactionDeps) => SnipResult
  uuid: () => string
}

// ── CoreQueryParams ────────────────────────────────────────────────────────

export interface CoreQueryParams {
  deps: QueryDeps
  model: string
  systemPrompt: string
  messages: StreamMessage[]
  tools: ToolRegistry
  permissions: PermissionContext | (() => PermissionContext)
  toolContext?: Partial<ToolUseContext>
  state?: StateAccessor<AppState>
  thinkingConfig?: ThinkingConfig
  mainLoopModel?: string
  modelConfig?: import("../config/types.js").ModelConfig
  maxTurns?: number
  bus?: Bus
  maxOutputTokensOverride?: number
  stopHooks?: StopHook[]
  collapseState?: CollapseState
  compactionDeps?: CompactionDeps
  signal?: AbortSignal
}
