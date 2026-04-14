import {
  sqliteTable,
  text,
  integer,
} from "drizzle-orm/sqlite-core"

// ──────────────────────────────────────────────
// sessions
// ──────────────────────────────────────────────

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  slug: text("slug"),
  title: text("title"),
  directory: text("directory").notNull(),
  agent: text("agent").default("main"),
  parentId: text("parent_id"),
  mode: text("mode").default("default"),
  model: text("model"),
  sandboxId: text("sandbox_id"),
  status: text("status").default("idle"),
  createdAt: text("created_at"),
  updatedAt: text("updated_at"),
})

// ──────────────────────────────────────────────
// messages
// ──────────────────────────────────────────────

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  role: text("role").notNull(),
  createdAt: text("created_at"),
})

// ──────────────────────────────────────────────
// parts  (content stored as JSON string)
// ──────────────────────────────────────────────

export const parts = sqliteTable("parts", {
  id: text("id").primaryKey(),
  messageId: text("message_id").notNull(),
  sessionId: text("session_id").notNull(),
  type: text("type").notNull(),
  content: text("content").notNull(), // JSON
  createdAt: text("created_at"),
})

// ──────────────────────────────────────────────
// tasks
// ──────────────────────────────────────────────

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  type: text("type").notNull(),
  status: text("status").notNull().default("pending"),
  description: text("description").notNull(),
  toolUseId: text("tool_use_id"),
  startTime: integer("start_time").notNull(),
  endTime: integer("end_time"),
  outputKey: text("output_key"),
  notified: integer("notified").default(0), // stored as 0/1
  createdAt: text("created_at"),
})

// ──────────────────────────────────────────────
// memory
// ──────────────────────────────────────────────

export const memory = sqliteTable("memory", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  description: text("description").notNull(),
  content: text("content").notNull(),
  updatedAt: text("updated_at"),
})

// ──────────────────────────────────────────────
// consolidation_state  (dream lock)
// ──────────────────────────────────────────────

export const consolidationState = sqliteTable("consolidation_state", {
  id: text("id").primaryKey().default("singleton"),
  lastConsolidatedAt: integer("last_consolidated_at").default(0),
  holderPid: integer("holder_pid"),
  acquiredAt: integer("acquired_at"),
})

// ──────────────────────────────────────────────
// skills
// ──────────────────────────────────────────────

export const skills = sqliteTable("skills", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  type: text("type").notNull(),
  content: text("content").notNull(),
  source: text("source"),
  enabled: integer("enabled").default(1),
  modelInvocable: integer("model_invocable").default(0),
  userInvocable: integer("user_invocable").default(0),
  createdAt: text("created_at"),
  updatedAt: text("updated_at"),
})

// ──────────────────────────────────────────────
// mcp_servers  (config stored as JSON string)
// ──────────────────────────────────────────────

export const mcpServers = sqliteTable("mcp_servers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  scope: text("scope").notNull(),
  config: text("config").notNull(), // JSON
  status: text("status").default("disconnected"),
  lastConnected: text("last_connected"),
  createdAt: text("created_at"),
})

// ──────────────────────────────────────────────
// settings  (value stored as JSON string)
// ──────────────────────────────────────────────

export const settings = sqliteTable("settings", {
  id: text("id").primaryKey(),
  scope: text("scope").notNull(),
  key: text("key").notNull(),
  value: text("value").notNull(), // JSON
  updatedAt: text("updated_at"),
})

// ──────────────────────────────────────────────
// permission_rules
// ──────────────────────────────────────────────

export const permissionRules = sqliteTable("permission_rules", {
  id: text("id").primaryKey(),
  scope: text("scope").notNull(),
  behavior: text("behavior").notNull(),
  toolName: text("tool_name").notNull(),
  ruleContent: text("rule_content"),
  source: text("source").notNull(),
  createdAt: text("created_at"),
})

// ──────────────────────────────────────────────
// session_costs  (cost tracking per model per session)
// ──────────────────────────────────────────────

export const sessionCosts = sqliteTable("session_costs", {
  sessionId: text("session_id").notNull(),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").default(0),
  outputTokens: integer("output_tokens").default(0),
  cacheReadTokens: integer("cache_read_tokens").default(0),
  cacheWriteTokens: integer("cache_write_tokens").default(0),
  webSearchRequests: integer("web_search_requests").default(0),
  totalCostUsd: text("total_cost_usd").default("0"), // stored as text for precision
  apiDurationMs: integer("api_duration_ms").default(0),
  toolDurationMs: integer("tool_duration_ms").default(0),
  linesAdded: integer("lines_added").default(0),
  linesRemoved: integer("lines_removed").default(0),
  updatedAt: text("updated_at"),
})

// ──────────────────────────────────────────────
// hook_log  (hook execution audit trail)
// ──────────────────────────────────────────────

export const hookLog = sqliteTable("hook_log", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  event: text("event").notNull(),
  hookType: text("hook_type").notNull(),
  matcher: text("matcher"),
  resultJson: text("result_json"),
  durationMs: integer("duration_ms"),
  createdAt: text("created_at"),
})

// ──────────────────────────────────────────────
// Inferred types
// ──────────────────────────────────────────────

export type Session = typeof sessions.$inferSelect
export type NewSession = typeof sessions.$inferInsert

export type Message = typeof messages.$inferSelect
export type NewMessage = typeof messages.$inferInsert

export type Part = typeof parts.$inferSelect
export type NewPart = typeof parts.$inferInsert

export type Task = typeof tasks.$inferSelect
export type NewTask = typeof tasks.$inferInsert

export type Memory = typeof memory.$inferSelect
export type NewMemory = typeof memory.$inferInsert

export type Skill = typeof skills.$inferSelect
export type NewSkill = typeof skills.$inferInsert

export type McpServer = typeof mcpServers.$inferSelect
export type NewMcpServer = typeof mcpServers.$inferInsert

export type Setting = typeof settings.$inferSelect
export type NewSetting = typeof settings.$inferInsert

export type PermissionRule = typeof permissionRules.$inferSelect
export type NewPermissionRule = typeof permissionRules.$inferInsert

export type SessionCost = typeof sessionCosts.$inferSelect
export type NewSessionCost = typeof sessionCosts.$inferInsert

export type HookLogEntry = typeof hookLog.$inferSelect
export type NewHookLogEntry = typeof hookLog.$inferInsert

export type ConsolidationState = typeof consolidationState.$inferSelect
export type NewConsolidationState = typeof consolidationState.$inferInsert
