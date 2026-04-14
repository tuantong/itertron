import type { StreamMessage, StreamEvent, Provider } from "../providers/types.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { ToolRegistry } from "../tools/registry.js"
import type { ToolUseContext } from "../tools/types.js"
import type { Bus } from "../bus.js"
import type { StateAccessor } from "../core/state/types.js"
import type { AppState, ThinkingConfig } from "../core/state/AppState.js"
import type { CollapseState } from "../core/context/types.js"

export type TerminalReason =
  | "completed"
  | "blocking_limit"
  | "model_error"
  | "aborted_streaming"
  | "aborted_tools"
  | "prompt_too_long"
  | "max_turns"
  | "stop_hook_prevented"

export interface Terminal {
  reason: TerminalReason
  turnCount: number
  error?: unknown
}

export type ContinueReason =
  | "next_turn"
  | "max_output_tokens_recovery"
  | "max_output_tokens_escalate"
  | "reactive_compact_retry"
  | "stop_hook_blocking"
  | "token_budget_continuation"

export interface QueryState {
  messages: StreamMessage[]
  turnCount: number
  recoveryCount: number
  hasAttemptedReactiveCompact: boolean
  autoCompactTracking: {
    compacted: boolean
    turnCounter: number
    consecutiveFailures: number
  }
  collapseState?: CollapseState
  transition?: ContinueReason
  maxOutputTokensOverride?: number
  stopHookActive: boolean
  lastStopReason?: string
}

export interface QueryParams {
  provider: Provider
  model: string
  systemPrompt: string
  messages: StreamMessage[]
  tools: ToolRegistry
  permissions: PermissionContext
  toolContext?: Partial<ToolUseContext>
  state?: StateAccessor<AppState>
  thinkingConfig?: ThinkingConfig
  mainLoopModel?: string
  modelConfig?: import("../core/config/types.js").ModelConfig
  maxTurns?: number
  bus?: Bus
  onEvent: (event: StreamEvent) => void
  maxOutputTokensOverride?: number
  stopHooks?: StopHook[]
  signal?: AbortSignal
}

export interface StopHook {
  name: string
  execute(messages: StreamMessage[], lastAssistant: StreamMessage): Promise<StopHookResult>
}

export interface StopHookResult {
  preventContinuation?: boolean
  blockingErrors?: StreamMessage[]
}
