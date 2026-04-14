import { randomUUID } from 'crypto'
import type { ContentBlock } from '../../providers/types.js'

// ── Top-level Message union ────────────────────────────────────────────────

export type Message =
  | AssistantMessage
  | UserMessage
  | SystemMessage
  | ProgressMessage

// ── AssistantMessage ───────────────────────────────────────────────────────

export interface AssistantMessage {
  type: 'assistant'
  uuid: string
  timestamp: string
  message: {
    role: 'assistant'
    content: ContentBlock[]
  }
}

// ── UserMessage ────────────────────────────────────────────────────────────

export interface UserMessage {
  type: 'user'
  uuid: string
  timestamp: string
  message: {
    role: 'user'
    content: ContentBlock[]
  }
}

// ── ProgressMessage ────────────────────────────────────────────────────────

export interface ProgressMessage<P = unknown> {
  type: 'progress'
  toolUseID: string
  data: P
  timestamp: string
  uuid: string
}

// ── SystemMessage base ─────────────────────────────────────────────────────

interface SystemMessageBase {
  type: 'system'
  timestamp: string
  uuid: string
  isMeta: boolean
}

// ── System subtypes ────────────────────────────────────────────────────────

export interface SystemInformationalMessage extends SystemMessageBase {
  subtype: 'informational'
  content: string
  toolUseID?: string
  preventContinuation?: boolean
}

export interface SystemPermissionRetryMessage extends SystemMessageBase {
  subtype: 'permission_retry'
  content: string
  commands: string[]
  level: string
}

export interface SystemAPIErrorMessage extends SystemMessageBase {
  subtype: 'api_error'
  level: 'error'
  error: Error
  cause?: Error
  retryInMs: number
  retryAttempt: number
  maxRetries: number
}

export interface SystemApiMetricsMessage extends SystemMessageBase {
  subtype: 'api_metrics'
  ttftMs: number
  otps: number
  turnDurationMs: number
  hookDurationMs?: number
  isP50?: boolean
  classifierCount?: number
  configWriteCount?: number
}

export interface SystemTurnDurationMessage extends SystemMessageBase {
  subtype: 'turn_duration'
  durationMs: number
  budgetTokens?: number
  budgetLimit?: number
  budgetNudges?: number
  messageCount?: number
}

export interface SystemCompactBoundaryMessage extends SystemMessageBase {
  subtype: 'compact_boundary'
  content: string
  level: 'info'
  userContext?: string
  messagesSummarized?: number
}

export interface SystemMicrocompactBoundaryMessage extends SystemMessageBase {
  subtype: 'microcompact_boundary'
  content: string
  level: 'info'
  compactedToolIds: string[]
  tokensSaved: number
}

export interface SystemMemorySavedMessage extends SystemMessageBase {
  subtype: 'memory_saved'
  writtenPaths: string[]
}

export interface SystemAgentsKilledMessage extends SystemMessageBase {
  subtype: 'agents_killed'
}

export interface SystemLocalCommandMessage extends SystemMessageBase {
  subtype: 'local_command'
  content: string
  level: 'info'
}

export interface SystemStopHookSummaryMessage extends SystemMessageBase {
  subtype: 'stop_hook_summary'
  hookCount: number
  hookInfos: unknown[]
  hookErrors: unknown[]
  preventedContinuation: boolean
  stopReason?: string
  hookLabel?: string
  totalDurationMs?: number
}

export interface SystemAwaySummaryMessage extends SystemMessageBase {
  subtype: 'away_summary'
  content: string
}

export interface SystemBridgeStatusMessage extends SystemMessageBase {
  subtype: 'bridge_status'
  content: string
  url: string
  upgradeNudge?: string
}

export interface SystemScheduledTaskFireMessage extends SystemMessageBase {
  subtype: 'scheduled_task_fire'
  content: string
}

export type SystemMessage =
  | SystemInformationalMessage
  | SystemPermissionRetryMessage
  | SystemAPIErrorMessage
  | SystemApiMetricsMessage
  | SystemTurnDurationMessage
  | SystemCompactBoundaryMessage
  | SystemMicrocompactBoundaryMessage
  | SystemMemorySavedMessage
  | SystemAgentsKilledMessage
  | SystemLocalCommandMessage
  | SystemStopHookSummaryMessage
  | SystemAwaySummaryMessage
  | SystemBridgeStatusMessage
  | SystemScheduledTaskFireMessage

// ── Factory functions ──────────────────────────────────────────────────────

function now(): string {
  return new Date().toISOString()
}

export function createAssistantMsg(content: ContentBlock[]): AssistantMessage {
  return {
    type: 'assistant',
    uuid: randomUUID(),
    timestamp: now(),
    message: { role: 'assistant', content },
  }
}

export function createUserMsg(content: ContentBlock[]): UserMessage {
  return {
    type: 'user',
    uuid: randomUUID(),
    timestamp: now(),
    message: { role: 'user', content },
  }
}

export function createProgressMsg<P>(toolUseID: string, data: P): ProgressMessage<P> {
  return {
    type: 'progress',
    toolUseID,
    data,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemInformational(
  content: string,
  toolUseID?: string,
  preventContinuation?: boolean,
): SystemInformationalMessage {
  return {
    type: 'system',
    subtype: 'informational',
    content,
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
    toolUseID,
    preventContinuation,
  }
}

export function createSystemApiError(
  error: Error,
  retryInMs: number,
  retryAttempt: number,
  maxRetries: number,
): SystemAPIErrorMessage {
  return {
    type: 'system',
    subtype: 'api_error',
    level: 'error',
    cause: error.cause instanceof Error ? error.cause : undefined,
    error,
    retryInMs,
    retryAttempt,
    maxRetries,
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemApiMetrics(metrics: {
  ttftMs: number
  otps: number
  turnDurationMs: number
  hookDurationMs?: number
  isP50?: boolean
  classifierCount?: number
  configWriteCount?: number
}): SystemApiMetricsMessage {
  return {
    type: 'system',
    subtype: 'api_metrics',
    ...metrics,
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemTurnDuration(
  durationMs: number,
  budget?: { tokens: number; limit: number; nudges: number },
  messageCount?: number,
): SystemTurnDurationMessage {
  return {
    type: 'system',
    subtype: 'turn_duration',
    durationMs,
    budgetTokens: budget?.tokens,
    budgetLimit: budget?.limit,
    budgetNudges: budget?.nudges,
    messageCount,
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemCompactBoundary(
  userContext?: string,
  messagesSummarized?: number,
): SystemCompactBoundaryMessage {
  return {
    type: 'system',
    subtype: 'compact_boundary',
    content: 'Conversation compacted',
    level: 'info',
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
    userContext,
    messagesSummarized,
  }
}

export function createSystemMemorySaved(writtenPaths: string[]): SystemMemorySavedMessage {
  return {
    type: 'system',
    subtype: 'memory_saved',
    writtenPaths,
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemLocalCommand(content: string): SystemLocalCommandMessage {
  return {
    type: 'system',
    subtype: 'local_command',
    content,
    level: 'info',
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemPermissionRetry(
  commands: string[],
): SystemPermissionRetryMessage {
  return {
    type: 'system',
    subtype: 'permission_retry',
    content: `Allowed ${commands.join(', ')}`,
    commands,
    level: 'info',
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemAgentsKilled(): SystemAgentsKilledMessage {
  return {
    type: 'system',
    subtype: 'agents_killed',
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemAwaySummary(content: string): SystemAwaySummaryMessage {
  return {
    type: 'system',
    subtype: 'away_summary',
    content,
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemBridgeStatus(
  url: string,
  upgradeNudge?: string,
): SystemBridgeStatusMessage {
  return {
    type: 'system',
    subtype: 'bridge_status',
    content: `Remote control active at ${url}`,
    url,
    upgradeNudge,
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemScheduledTaskFire(content: string): SystemScheduledTaskFireMessage {
  return {
    type: 'system',
    subtype: 'scheduled_task_fire',
    content,
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemMicrocompactBoundary(
  compactedToolIds: string[],
  tokensSaved: number,
): SystemMicrocompactBoundaryMessage {
  return {
    type: 'system',
    subtype: 'microcompact_boundary',
    content: 'Context microcompacted',
    level: 'info',
    compactedToolIds,
    tokensSaved,
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}

export function createSystemStopHookSummary(opts: {
  hookCount: number
  hookInfos: unknown[]
  hookErrors: unknown[]
  preventedContinuation: boolean
  stopReason?: string
  hookLabel?: string
  totalDurationMs?: number
}): SystemStopHookSummaryMessage {
  return {
    type: 'system',
    subtype: 'stop_hook_summary',
    ...opts,
    isMeta: false,
    timestamp: now(),
    uuid: randomUUID(),
  }
}
