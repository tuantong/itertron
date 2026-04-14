// ── CC-style message types (new) ──────────────────────────────────────────
// Re-export all CC-style message types
export type {
  Message,
  AssistantMessage,
  UserMessage,
  SystemMessage,
  ProgressMessage,
  SystemInformationalMessage,
  SystemPermissionRetryMessage,
  SystemAPIErrorMessage,
  SystemApiMetricsMessage,
  SystemTurnDurationMessage,
  SystemCompactBoundaryMessage,
  SystemMicrocompactBoundaryMessage,
  SystemMemorySavedMessage,
  SystemAgentsKilledMessage,
  SystemLocalCommandMessage,
  SystemStopHookSummaryMessage,
  SystemAwaySummaryMessage,
  SystemBridgeStatusMessage,
  SystemScheduledTaskFireMessage,
} from './messageTypes.js'

export {
  createAssistantMsg,
  createUserMsg,
  createProgressMsg,
  createSystemInformational,
  createSystemApiError,
  createSystemApiMetrics,
  createSystemTurnDuration,
  createSystemCompactBoundary,
  createSystemMemorySaved,
  createSystemLocalCommand,
  createSystemPermissionRetry,
  createSystemAgentsKilled,
  createSystemAwaySummary,
  createSystemBridgeStatus,
  createSystemScheduledTaskFire,
  createSystemMicrocompactBoundary,
  createSystemStopHookSummary,
} from './messageTypes.js'

// ── Legacy flat types (deprecated — kept for existing consumers) ──────────

export interface UserTextMessage {
  kind: "user_text"
  text: string
}

export interface AssistantTextMessage {
  kind: "assistant_text"
  text: string
}

export interface AssistantThinkingMessage {
  kind: "assistant_thinking"
  text: string
}

export interface ToolUseMessage {
  kind: "tool_use"
  id: string
  name: string
  input: Record<string, unknown>
}

export interface ToolResultMessage {
  kind: "tool_result"
  tool_use_id: string
  content: string
  is_error: boolean
}

export interface SystemTextMessage {
  kind: "system_text"
  text: string
}

export type RenderableMessage =
  | UserTextMessage
  | AssistantTextMessage
  | AssistantThinkingMessage
  | ToolUseMessage
  | ToolResultMessage
  | SystemTextMessage
