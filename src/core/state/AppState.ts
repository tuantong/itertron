// src/core/state/AppState.ts
import type { StreamMessage } from "../../providers/types.js"
import type { TeamContext, InboxState } from "../coordinator/types.js"

// ── Vendor / Model tiers ───────────────────────────────────────────────────

export type VendorId = "anthropic" | "openai" | "openrouter" | "gemini" | "local"

export interface ModelTierConfig {
  default: string
  large: string
  medium: string
  small: string
}

// ── Permission ──────────────────────────────────────────────────────────────

export type PermissionMode =
  | "default"
  | "plan"
  | "bypassPermissions"
  | "acceptEdits"

// ── Thinking ────────────────────────────────────────────────────────────────

export interface ThinkingConfig {
  enabled: boolean
  budgetTokens?: number
}

// ── Cost (defined here temporarily, will import from core/cost/types later) ─

export interface ModelUsage {
  inputTokens: number
  outputTokens: number
  cacheReadInputTokens: number
  cacheCreationInputTokens: number
  webSearchRequests: number
}

export interface CostState {
  totalCostUSD: number
  totalAPIDuration: number
  totalToolDuration: number
  totalLinesAdded: number
  totalLinesRemoved: number
  modelUsage: Record<string, ModelUsage>
  /** Last known context window usage (0-1 ratio) */
  contextWindowUsed: number
  /** Total context window size in tokens */
  contextWindowSize: number
}

// ── Tasks ───────────────────────────────────────────────────────────────────

export interface TaskState {
  id: string
  status: "pending" | "in_progress" | "completed" | "failed"
  description: string
  startTime?: number
  endTime?: number
}

// ── Plugins ─────────────────────────────────────────────────────────────────

export interface PluginSkill {
  name: string
  description: string
  source: string
}

export interface PluginHook {
  event: string
  source: string
}

export interface PluginError {
  source: string
  message: string
}

// ── MCP ─────────────────────────────────────────────────────────────────────

export type { MCPServerConnection } from "../mcp/types.js"

// ── Hooks ───────────────────────────────────────────────────────────────────

export interface HooksConfig {
  [event: string]: HookRule[]
}

export interface HookRule {
  matcher?: string
  if?: string
  hooks: HookDefinition[]
}

export type HookDefinition =
  | { type: "command"; command: string; timeout?: number; once?: boolean }
  | { type: "prompt"; prompt: string; model?: string }
  | { type: "http"; url: string; method?: string; headers?: Record<string, string> }
  | { type: "agent"; agent: string; prompt: string }

// ── AppState ────────────────────────────────────────────────────────────────

export interface AppState {
  // Session
  sessionId: string
  cwd: string

  // Conversation
  messages: StreamMessage[]
  isLoading: boolean

  // Display
  expandedView: boolean

  // Model / Vendor
  mainLoopModel: string
  vendor: VendorId
  modelConfig: ModelTierConfig
  /** Boot-time snapshot — used by /vendor reset to restore defaults */
  bootVendor: VendorId
  bootModelConfig: ModelTierConfig
  thinkingConfig: ThinkingConfig

  // Permissions
  permissionMode: PermissionMode

  // Tasks
  tasks: Record<string, TaskState>

  // Agents
  agentNameRegistry: Map<string, string>

  // Coordinator / Swarm
  teamContext?: TeamContext
  inbox?: InboxState

  // MCP
  mcpClients: MCPServerConnection[]

  // Plugins
  plugins: {
    skills: PluginSkill[]
    hooks: PluginHook[]
    errors: PluginError[]
  }

  // Cost
  costState: CostState

  // Hooks
  hooksConfig: HooksConfig
}

// ── Initial state factory ───────────────────────────────────────────────────

export function createInitialAppState(overrides?: Partial<AppState>): AppState {
  return {
    sessionId: "",
    cwd: "",
    messages: [],
    isLoading: false,
    expandedView: false,
    mainLoopModel: "",
    vendor: "local",
    modelConfig: { default: "", large: "", medium: "", small: "" },
    bootVendor: "local",
    bootModelConfig: { default: "", large: "", medium: "", small: "" },
    thinkingConfig: { enabled: false },
    permissionMode: "bypassPermissions",
    tasks: {},
    agentNameRegistry: new Map(),
    mcpClients: [],
    plugins: { skills: [], hooks: [], errors: [] },
    costState: {
      totalCostUSD: 0,
      totalAPIDuration: 0,
      totalToolDuration: 0,
      totalLinesAdded: 0,
      totalLinesRemoved: 0,
      modelUsage: {},
      contextWindowUsed: 0,
      contextWindowSize: 0,
    },
    hooksConfig: {},
    ...overrides,
  }
}
