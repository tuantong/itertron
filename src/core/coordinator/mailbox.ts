// src/core/coordinator/mailbox.ts
import { createMailboxMessage, type MailboxDeps } from "./types.js"

export async function sendMailboxMessage(
  deps: MailboxDeps,
  params: {
    recipientName: string
    from: string
    text: string
    summary?: string
    color?: string
    teamName?: string
  },
): Promise<void> {
  const msg = createMailboxMessage({
    from: params.from,
    text: params.text,
    summary: params.summary,
    color: params.color,
  })
  await deps.writeMessage(params.recipientName, msg, params.teamName)
}

export async function broadcastMessage(
  deps: MailboxDeps,
  params: {
    senderName: string
    text: string
    recipientNames: string[]
    summary?: string
    color?: string
    teamName?: string
  },
): Promise<string[]> {
  const recipients = params.recipientNames.filter(
    (name) => name.toLowerCase() !== params.senderName.toLowerCase(),
  )

  for (const recipientName of recipients) {
    const msg = createMailboxMessage({
      from: params.senderName,
      text: params.text,
      summary: params.summary,
      color: params.color,
    })
    await deps.writeMessage(recipientName, msg, params.teamName)
  }

  return recipients
}

// ── Structured message factories ──────────────────────────────────────────

export interface PermissionRequestMessage {
  type: "permission_request"
  request_id: string
  agent_id: string
  tool_name: string
  tool_use_id: string
  description: string
  input: Record<string, unknown>
  permission_suggestions?: unknown[]
}

export function createPermissionRequestMessage(params: {
  request_id: string
  agent_id: string
  tool_name: string
  tool_use_id: string
  description: string
  input: Record<string, unknown>
  permission_suggestions?: unknown[]
}): PermissionRequestMessage {
  return {
    type: "permission_request",
    request_id: params.request_id,
    agent_id: params.agent_id,
    tool_name: params.tool_name,
    tool_use_id: params.tool_use_id,
    description: params.description,
    input: params.input,
    permission_suggestions: params.permission_suggestions,
  }
}

export interface PermissionResponseMessage {
  type: "permission_response"
  request_id: string
  subtype: "success" | "error"
  error?: string
  updated_input?: Record<string, unknown>
  permission_updates?: unknown[]
}

export function createPermissionResponseMessage(params: {
  request_id: string
  subtype: "success" | "error"
  error?: string
  updated_input?: Record<string, unknown>
  permission_updates?: unknown[]
}): PermissionResponseMessage {
  return {
    type: "permission_response",
    request_id: params.request_id,
    subtype: params.subtype,
    error: params.error,
    updated_input: params.updated_input,
    permission_updates: params.permission_updates,
  }
}

export interface ShutdownRequestMessage {
  type: "shutdown_request"
  requestId: string
  from: string
  reason?: string
}

export function createShutdownRequestMessage(params: {
  requestId: string
  from: string
  reason?: string
}): ShutdownRequestMessage {
  return {
    type: "shutdown_request",
    requestId: params.requestId,
    from: params.from,
    reason: params.reason,
  }
}

export interface ShutdownApprovedMessage {
  type: "shutdown_approved"
  requestId: string
  from: string
  paneId?: string
  backendType?: string
}

export function createShutdownApprovedMessage(params: {
  requestId: string
  from: string
  paneId?: string
  backendType?: string
}): ShutdownApprovedMessage {
  return {
    type: "shutdown_approved",
    requestId: params.requestId,
    from: params.from,
    paneId: params.paneId,
    backendType: params.backendType,
  }
}

export interface ShutdownRejectedMessage {
  type: "shutdown_rejected"
  requestId: string
  from: string
  reason: string
}

export function createShutdownRejectedMessage(params: {
  requestId: string
  from: string
  reason: string
}): ShutdownRejectedMessage {
  return {
    type: "shutdown_rejected",
    requestId: params.requestId,
    from: params.from,
    reason: params.reason,
  }
}
