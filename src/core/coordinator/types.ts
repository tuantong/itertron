// src/core/coordinator/types.ts

// ── Team ──────────────────────────────────────────────────────────────────

export interface TeamMember {
  agentId: string
  name: string
  agentType: string
  model?: string
  joinedAt: number
  cwd: string
  subscriptions: string[]
  tmuxPaneId?: string
  backendType?: "tmux" | "in-process" | "pane"
  isActive?: boolean
  color?: string
}

export interface TeamFile {
  name: string
  description?: string
  createdAt: number
  leadAgentId: string
  leadSessionId: string
  members: TeamMember[]
}

export interface TeammateInfo {
  name: string
  agentType: string
  color?: string
  tmuxSessionName?: string
  tmuxPaneId?: string
  cwd: string
  spawnedAt: number
}

export interface TeamContext {
  teamName: string
  teamFilePath: string
  leadAgentId: string
  teammates: Record<string, TeammateInfo>
}

export interface InboxState {
  messages: MailboxMessage[]
}

// ── Mailbox ───────────────────────────────────────────────────────────────

export interface MailboxMessage {
  from: string
  text: string
  summary?: string
  timestamp: string
  color?: string
}

/** DI for mailbox I/O — no real filesystem access in core */
export interface MailboxDeps {
  writeMessage(recipientName: string, message: MailboxMessage, teamName?: string): Promise<void>
  readMessages(recipientName: string, teamName?: string): Promise<MailboxMessage[]>
}

// ── Permission Sync ───────────────────────────────────────────────────────

export interface SwarmPermissionRequest {
  id: string
  workerId: string
  workerName: string
  workerColor?: string
  teamName: string
  toolName: string
  toolUseId: string
  description: string
  input: Record<string, unknown>
  permissionSuggestions: unknown[]
  status: "pending" | "approved" | "rejected"
  resolvedBy?: "worker" | "leader"
  resolvedAt?: number
  feedback?: string
  updatedInput?: Record<string, unknown>
  permissionUpdates?: unknown[]
  createdAt: number
}

export interface PermissionResolution {
  decision: "approved" | "rejected"
  resolvedBy: "worker" | "leader"
  feedback?: string
  updatedInput?: Record<string, unknown>
  permissionUpdates?: unknown[]
}

// ── Coordinator Config ────────────────────────────────────────────────────

export interface CoordinatorConfig {
  coordinatorMode: boolean
  swarmMode: boolean
}

export interface WorkerToolSet {
  tools: string[]
  mcpServers?: string[]
}

// ── Structured Messages (SendMessage) ─────────────────────────────────────

export type StructuredMessage =
  | { type: "shutdown_request"; reason?: string }
  | { type: "shutdown_response"; request_id: string; approve: boolean; reason?: string }
  | { type: "plan_approval_response"; request_id: string; approve: boolean; feedback?: string }

// ── Factories ─────────────────────────────────────────────────────────────

export const TEAM_LEAD_NAME = "team-lead"

export function createTeamFile(params: {
  name: string
  description?: string
  leadAgentId: string
  leadSessionId: string
  cwd: string
  leadAgentType?: string
  leadModel?: string
}): TeamFile {
  return {
    name: params.name,
    description: params.description,
    createdAt: Date.now(),
    leadAgentId: params.leadAgentId,
    leadSessionId: params.leadSessionId,
    members: [
      createTeamMember({
        agentId: params.leadAgentId,
        name: TEAM_LEAD_NAME,
        agentType: params.leadAgentType ?? TEAM_LEAD_NAME,
        model: params.leadModel,
        cwd: params.cwd,
      }),
    ],
  }
}

export function createTeamMember(params: {
  agentId: string
  name: string
  agentType?: string
  model?: string
  cwd: string
  tmuxPaneId?: string
  backendType?: "tmux" | "in-process" | "pane"
  color?: string
}): TeamMember {
  return {
    agentId: params.agentId,
    name: params.name,
    agentType: params.agentType ?? "worker",
    model: params.model,
    joinedAt: Date.now(),
    cwd: params.cwd,
    subscriptions: [],
    tmuxPaneId: params.tmuxPaneId,
    backendType: params.backendType,
    isActive: true,
    color: params.color,
  }
}

export function createMailboxMessage(params: {
  from: string
  text: string
  summary?: string
  color?: string
}): MailboxMessage {
  return {
    from: params.from,
    text: params.text,
    summary: params.summary,
    timestamp: new Date().toISOString(),
    color: params.color,
  }
}

export function createSwarmPermissionRequest(params: {
  workerId: string
  workerName: string
  workerColor?: string
  teamName: string
  toolName: string
  toolUseId: string
  description: string
  input: Record<string, unknown>
  permissionSuggestions?: unknown[]
}): SwarmPermissionRequest {
  return {
    id: `perm-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    workerId: params.workerId,
    workerName: params.workerName,
    workerColor: params.workerColor,
    teamName: params.teamName,
    toolName: params.toolName,
    toolUseId: params.toolUseId,
    description: params.description,
    input: params.input,
    permissionSuggestions: params.permissionSuggestions ?? [],
    status: "pending",
    createdAt: Date.now(),
  }
}
