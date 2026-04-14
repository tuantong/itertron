import type { StreamMessage } from "../../providers/types.js"
import type { HooksConfig, HookRule, HookDefinition } from "../state/AppState.js"

// ── Hook Events (26, matching CC) ──────────────────────────────────────────

export type HookEvent =
  | "PreToolUse" | "PostToolUse" | "PostToolUseFailure"
  | "Notification" | "UserPromptSubmit" | "SessionStart"
  | "SessionEnd" | "Stop" | "StopFailure"
  | "SubagentStart" | "SubagentStop" | "PreCompact"
  | "PostCompact" | "PermissionRequest" | "PermissionDenied"
  | "Setup" | "TeammateIdle" | "TaskCreated"
  | "TaskCompleted" | "Elicitation" | "ElicitationResult"
  | "ConfigChange" | "WorktreeCreate" | "WorktreeRemove"
  | "InstructionsLoaded" | "CwdChanged"

// ── Payload (event-specific data passed to hooks) ──────────────────────────

export interface HookPayload {
  event: HookEvent
  toolName?: string
  toolInput?: Record<string, unknown>
  toolOutput?: unknown
  toolError?: string
  prompt?: string
  messages?: StreamMessage[]
  lastAssistant?: StreamMessage
  [key: string]: unknown
}

// ── Context (session + runtime info) ───────────────────────────────────────

export interface HookContext {
  sessionId: string
  cwd: string
  runtime: "cli" | "worker"
}

// ── Result (aggregated from all matching hooks) ────────────────────────────

export interface HookResult {
  block?: boolean
  modifiedInput?: unknown
  modifiedOutput?: unknown
  preventContinuation?: boolean
  message?: string
  blockingErrors: StreamMessage[]
}

// ── Per-executor result (single hook execution) ────────────────────────────

export interface HookExecutorResult {
  block?: boolean
  modifiedInput?: unknown
  modifiedOutput?: unknown
  message?: string
  error?: string
  durationMs: number
}

// ── Dependency injection for executors ──────────────────────────────────────

export interface SpawnResult {
  stdout: string
  stderr: string
  exitCode: number
}

export interface FetchResult {
  ok: boolean
  status: number
  json: () => Promise<unknown>
}

export interface HookExecutorDeps {
  spawn: (command: string, timeout?: number) => Promise<SpawnResult>
  fetch: (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<FetchResult>
  callModel: (prompt: string, model?: string) => Promise<string>
  runAgent: (agent: string, prompt: string) => Promise<{ result: string }>
  log: (entry: {
    sessionId: string
    event: string
    hookType: string
    matcher?: string
    resultJson?: string
    durationMs: number
  }) => Promise<void>
  uuid: () => string
}

export function createEmptyHookResult(): HookResult {
  return {
    block: undefined,
    modifiedInput: undefined,
    modifiedOutput: undefined,
    preventContinuation: undefined,
    message: undefined,
    blockingErrors: [],
  }
}

// Re-export config types for convenience
export type { HooksConfig, HookRule, HookDefinition }
