import type { PermissionMode } from "../permissions/types.js"

export interface AgentDefinition {
  name: string
  description: string
  source: "builtin" | "plugin" | "user" | "custom"
  model?: string
  allowedTools?: string[]
  deniedTools?: string[]
  permissionMode?: PermissionMode
  requiredMcpServers?: string[]
  mcpServers?: string[]
  background?: boolean
  maxTurns?: number
  color?: string
  searchHint?: string
  systemPromptBody?: string
}

export interface AgentProgress {
  toolUseCount: number
  tokenCount: number
  turnCount: number
  recentActivities: string[]
}

export interface AgentStatus {
  agentId: string
  status: "running" | "completed" | "failed" | "killed"
  startTime: number
  endTime?: number
  progress: AgentProgress
  result?: { reason: string; turnCount: number }
  error?: string
}
