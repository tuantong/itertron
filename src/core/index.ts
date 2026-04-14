// src/core/index.ts

// State
export { createStore } from "./state/store.js"
export { createInitialAppState } from "./state/AppState.js"
export type { AppState, PermissionMode, ThinkingConfig, HooksConfig, HookRule, HookDefinition, VendorId, ModelTierConfig } from "./state/AppState.js"
export type { CostState, ModelUsage } from "./cost/types.js"
export type { Store, StateAccessor, DeepImmutable } from "./state/types.js"
export * from "./state/selectors.js"

// Config
export { resolveConfig } from "./config/loader.js"
export type { ItertronConfig, ResolveConfigOptions, McpServerConfig } from "./config/types.js"
export { CONFIG_DEFAULTS } from "./config/defaults.js"

// Cost
export { CostTracker } from "./cost/tracker.js"
export { MODEL_PRICING, getModelPricing } from "./cost/modelCost.js"
export type { StreamUsage, ModelPricing } from "./cost/types.js"

// Tools
export { createTool } from "./tools/createTool.js"
export { ToolRegistry as CoreToolRegistry } from "./tools/registry.js"
export type {
  Tool as CoreTool,
  ToolUseContext,
  ToolRenderResult,
} from "./tools/types.js"

// Query
export { query } from "./query/index.js"
export type {
  QueryEvent,
  QueryDeps,
  CoreQueryParams,
  QueryTransition,
} from "./query/index.js"

// Hooks
export { executeHooks, createEmptyHookResult } from "./hooks/index.js"
export type {
  HookEvent,
  HookPayload,
  HookContext,
  HookResult,
  HookExecutorResult,
  HookExecutorDeps,
} from "./hooks/index.js"

// Skills
export { createSkillDefinition, parseSkillMarkdown, loadSkillsFromDirs, SkillRegistry } from "./skills/index.js"
export type {
  SkillDefinition,
  SkillSource,
  SkillContext,
  CreateSkillDefinitionInput,
  ParsedSkillMarkdown,
  SkillLoaderFs,
  SkillDirEntry,
} from "./skills/index.js"

// MCP
export {
  MCPClient,
  MCPConnectionManager,
  createMcpToolFromSpec,
  normalizeNameForMCP,
  mcpInfoFromString,
  buildMcpToolName,
  getMcpPrefix,
  getMcpDisplayName,
  isMcpToolName,
  expandEnvVars,
  createMcpServerConfig,
  createMcpToolSpec,
  createMcpResource,
} from "./mcp/index.js"

// Context
export {
  createBudgetTracker,
  updateBudgetTracker,
  createCollapseState,
  armCollapse,
  isArmed,
  stageCollapse,
  drainStagedCollapses,
  snipHistory,
  discoverInstructionFiles,
  BLOCKING_LIMIT_BUFFER,
  WARNING_BUFFER,
  AUTOCOMPACT_BUFFER,
  DIMINISHING_DELTA_THRESHOLD,
  DIMINISHING_CONSECUTIVE_THRESHOLD,
} from "./context/index.js"
export type {
  BudgetTracker as CoreBudgetTracker,
  CollapseState,
  StagedCollapse,
  CompactionDeps,
  InstructionFile,
  InstructionDiscoveryFs,
  SnipResult,
  DrainResult,
  DiscoverOptions,
} from "./context/index.js"

// Commands
export { createCommand, CommandRegistry, skillsToCommands } from "./commands/index.js"
export type {
  Command as CoreCommand,
  CommandType,
  CommandSource,
  CommandContext as CoreCommandContext,
  CommandResult,
  CreateCommandInput,
} from "./commands/index.js"

export type {
  ConfigScope as McpConfigScope,
  McpStdioConfig,
  McpSSEConfig,
  McpHTTPConfig,
  McpWebSocketConfig,
  McpSdkConfig,
  ScopedMcpServerConfig,
  MCPServerStatus,
  MCPTransportDeps,
  MCPToolSpec,
  MCPToolInputSchema,
  MCPToolResult,
  MCPToolResultContent,
  MCPResource,
  MCPServerConnection as CoreMCPServerConnection,
  ServerCapabilities as McpServerCapabilities,
  JSONRPCMessage,
  TransportFactory,
} from "./mcp/index.js"

// Coordinator
export {
  createTeamFile,
  createTeamMember,
  createMailboxMessage,
  createSwarmPermissionRequest,
  TEAM_LEAD_NAME,
  isCoordinatorEnabled,
  matchSessionMode,
  getCoordinatorSystemPrompt,
  getCoordinatorUserContext,
  getWorkerToolNames,
  INTERNAL_WORKER_TOOLS,
  addMember,
  removeMember,
  findMember,
  findMemberByName,
  isTeamLead,
  getActiveMembers,
  getNonLeadMembers,
  sanitizeTeamName,
  formatAgentId,
  sendMailboxMessage,
  broadcastMessage,
  createPermissionRequestMessage,
  createPermissionResponseMessage,
  createShutdownRequestMessage,
  createShutdownApprovedMessage,
  createShutdownRejectedMessage,
  resolvePermission,
  isTeamLeader,
  isSwarmWorker,
  generateRequestId,
} from "./coordinator/index.js"
export type {
  TeamFile,
  TeamMember,
  TeammateInfo,
  TeamContext,
  InboxState,
  MailboxMessage,
  MailboxDeps,
  SwarmPermissionRequest,
  PermissionResolution,
  CoordinatorConfig,
  WorkerToolSet,
  StructuredMessage,
  PermissionRequestMessage,
  PermissionResponseMessage,
  ShutdownRequestMessage,
  ShutdownApprovedMessage,
  ShutdownRejectedMessage,
} from "./coordinator/index.js"
