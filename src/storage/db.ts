import Database from "better-sqlite3"
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3"
import { eq, and } from "drizzle-orm"
import { readFileSync } from "fs"
import * as fs from "node:fs"
import { fileURLToPath } from "url"
import { dirname, join } from "path"
import * as nodePath from "node:path"
import * as schema from "./schema.js"

function getNativeAddonPath(): string | undefined {
  // Check for the native addon next to the executable (production) or launcher script.
  // In dev mode the bindings() fallback still works.
  try {
    const binDir = nodePath.dirname(process.execPath)
    const addonPath = nodePath.join(binDir, "better_sqlite3.node")
    if (fs.existsSync(addonPath)) return addonPath
  } catch {
    // ignore
  }
  return undefined
}

const nativeBinding = getNativeAddonPath()

const { sessions, messages, parts, tasks, memory, skills, mcpServers, settings, permissionRules, sessionCosts, consolidationState } = schema

// ──────────────────────────────────────────────
// Domain types (camelCase, content parsed)
// ──────────────────────────────────────────────

export type SessionRow = {
  id: string
  slug: string | null
  title: string | null
  directory: string
  agent: string | null
  parentId: string | null
  mode: string | null
  model: string | null
  sandboxId: string | null
  status: string | null
  createdAt: string | null
  updatedAt: string | null
}

export type MessageRow = {
  id: string
  sessionId: string
  role: string
  createdAt: string | null
}

export type PartRow = {
  id: string
  messageId: string
  sessionId: string
  type: string
  content: unknown // parsed JSON
  createdAt: string | null
}

export type TaskRow = {
  id: string
  sessionId: string
  type: string
  status: string
  description: string
  toolUseId: string | null
  startTime: number
  endTime: number | null
  outputKey: string | null
  notified: boolean
  createdAt: string | null
}

export type MemoryRow = {
  id: string
  name: string
  type: string
  description: string
  content: string
  updatedAt: string | null
}

export type SkillRow = {
  id: string
  name: string
  description: string | null
  type: string
  content: string
  source: string | null
  enabled: boolean
  modelInvocable: boolean
  userInvocable: boolean
  createdAt: string | null
  updatedAt: string | null
}

export type McpServerRow = {
  id: string
  name: string
  scope: string
  config: unknown // parsed JSON
  status: string | null
  lastConnected: string | null
  createdAt: string | null
}

export type SettingRow = {
  id: string
  scope: string
  key: string
  value: unknown // parsed JSON
  updatedAt: string | null
}

export type PermissionRuleRow = {
  id: string
  scope: string
  behavior: string
  toolName: string
  ruleContent: string | null
  source: string
  createdAt: string | null
}

export type SessionCostRow = {
  sessionId: string
  model: string
  inputTokens: number | null
  outputTokens: number | null
  cacheReadTokens: number | null
  cacheWriteTokens: number | null
  webSearchRequests: number | null
  totalCostUsd: string | null
  apiDurationMs: number | null
  toolDurationMs: number | null
  linesAdded: number | null
  linesRemoved: number | null
  updatedAt: string | null
}

// ──────────────────────────────────────────────
// Input types for creation
// ──────────────────────────────────────────────

export type CreateSessionInput = {
  id: string
  slug?: string
  title?: string
  directory: string
  agent?: string
  parentId?: string
  mode?: string
  model?: string
  sandboxId?: string
  status?: string
}

export type CreateMessageInput = {
  id: string
  sessionId: string
  role: string
}

export type CreatePartInput = {
  id: string
  messageId: string
  sessionId: string
  type: string
  content: unknown
}

export type CreateTaskInput = {
  id: string
  sessionId: string
  type: string
  status: string
  description: string
  toolUseId?: string
  startTime: number
  endTime?: number
  outputKey?: string
  notified?: boolean
}

export type CreateMemoryInput = {
  id: string
  name: string
  type: string
  description: string
  content: string
}

export type CreateSkillInput = {
  id: string
  name: string
  description?: string
  type: string
  content: string
  source?: string
  enabled?: boolean
  modelInvocable?: boolean
  userInvocable?: boolean
}

export type CreateMcpServerInput = {
  id: string
  name: string
  scope: string
  config: unknown
  status?: string
  lastConnected?: string
}

export type CreatePermissionRuleInput = {
  id: string
  scope: string
  behavior: string
  toolName: string
  ruleContent?: string
  source: string
}

// ──────────────────────────────────────────────
// Db interface
// ──────────────────────────────────────────────

export interface Db {
  // Sessions
  createSession(input: CreateSessionInput): Promise<SessionRow>
  getSession(id: string): Promise<SessionRow | null>
  listSessions(): Promise<SessionRow[]>
  deleteSession(id: string): Promise<void>

  // Messages
  createMessage(input: CreateMessageInput): Promise<MessageRow>
  getSessionMessages(sessionId: string): Promise<MessageRow[]>

  // Parts
  createPart(input: CreatePartInput): Promise<PartRow>
  updatePart(id: string, updates: Partial<{ content: unknown }>): Promise<void>
  getMessageParts(messageId: string): Promise<PartRow[]>
  getSessionParts(sessionId: string): Promise<PartRow[]>

  // Tasks
  createTask(input: CreateTaskInput): Promise<TaskRow>
  getTask(id: string): Promise<TaskRow | null>
  updateTask(
    id: string,
    updates: Partial<{
      status: string
      endTime: number
      outputKey: string
      notified: boolean
    }>
  ): Promise<void>
  listTasks(sessionId: string): Promise<TaskRow[]>

  // Memory
  createMemory(input: CreateMemoryInput): Promise<MemoryRow>
  getMemory(id: string): Promise<MemoryRow | null>
  listMemory(): Promise<MemoryRow[]>
  updateMemory(id: string, updates: Partial<{ content: string; description: string; name: string; type: string }>): Promise<void>
  deleteMemory(id: string): Promise<void>

  // Consolidation State
  getConsolidationState(): Promise<{ lastConsolidatedAt: number; holderPid: number | null; acquiredAt: number | null } | null>
  upsertConsolidationState(state: { lastConsolidatedAt: number; holderPid: number | null; acquiredAt: number | null }): Promise<void>

  // Skills
  createSkill(input: CreateSkillInput): Promise<SkillRow>
  getSkill(id: string): Promise<SkillRow | null>
  listSkills(): Promise<SkillRow[]>
  updateSkill(
    id: string,
    updates: Partial<{
      name: string
      description: string
      type: string
      content: string
      source: string
      enabled: boolean
      modelInvocable: boolean
      userInvocable: boolean
    }>
  ): Promise<void>
  deleteSkill(id: string): Promise<void>

  // MCP Servers
  createMcpServer(input: CreateMcpServerInput): Promise<McpServerRow>
  getMcpServer(id: string): Promise<McpServerRow | null>
  listMcpServers(): Promise<McpServerRow[]>
  updateMcpServer(
    id: string,
    updates: Partial<{ name: string; scope: string; config: unknown; status: string; lastConnected: string }>
  ): Promise<void>
  deleteMcpServer(id: string): Promise<void>

  // Settings
  getSetting(scope: string, key: string): Promise<SettingRow | null>
  setSetting(scope: string, key: string, value: unknown): Promise<SettingRow>
  listSettings(scope: string): Promise<SettingRow[]>
  deleteSetting(scope: string, key: string): Promise<void>

  // Permission Rules
  createPermissionRule(input: CreatePermissionRuleInput): Promise<PermissionRuleRow>
  listPermissionRules(scope: string): Promise<PermissionRuleRow[]>
  deletePermissionRule(id: string): Promise<void>

  // Session Costs
  upsertSessionCost(cost: {
    sessionId: string
    model: string
    inputTokens?: number
    outputTokens?: number
    cacheReadTokens?: number
    cacheWriteTokens?: number
    webSearchRequests?: number
    totalCostUsd?: string
    apiDurationMs?: number
    toolDurationMs?: number
    linesAdded?: number
    linesRemoved?: number
  }): Promise<void>
  getSessionCosts(sessionId: string): Promise<SessionCostRow[]>

  close(): void
}

// ──────────────────────────────────────────────
// SQL DDL (matches 0000_initial.sql exactly)
// ──────────────────────────────────────────────

const DDL = `
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  slug TEXT,
  title TEXT,
  directory TEXT NOT NULL,
  agent TEXT DEFAULT 'main',
  parent_id TEXT,
  mode TEXT DEFAULT 'default',
  model TEXT,
  sandbox_id TEXT,
  status TEXT DEFAULT 'idle',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  role TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS parts (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  type TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  description TEXT NOT NULL,
  tool_use_id TEXT,
  start_time INTEGER NOT NULL,
  end_time INTEGER,
  output_key TEXT,
  notified INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS memory (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  description TEXT NOT NULL,
  content TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS skills (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL,
  content TEXT NOT NULL,
  source TEXT,
  enabled INTEGER DEFAULT 1,
  model_invocable INTEGER DEFAULT 0,
  user_invocable INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS mcp_servers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  scope TEXT NOT NULL,
  config TEXT NOT NULL,
  status TEXT DEFAULT 'disconnected',
  last_connected TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS permission_rules (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  behavior TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  rule_content TEXT,
  source TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);
CREATE INDEX IF NOT EXISTS idx_parts_session ON parts(session_id);
CREATE INDEX IF NOT EXISTS idx_parts_message ON parts(message_id);
CREATE INDEX IF NOT EXISTS idx_tasks_session ON tasks(session_id);
CREATE INDEX IF NOT EXISTS idx_settings_scope_key ON settings(scope, key);
CREATE INDEX IF NOT EXISTS idx_permission_rules_scope ON permission_rules(scope);

CREATE TABLE IF NOT EXISTS session_costs (
  session_id TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  cache_read_tokens INTEGER DEFAULT 0,
  cache_write_tokens INTEGER DEFAULT 0,
  web_search_requests INTEGER DEFAULT 0,
  total_cost_usd TEXT DEFAULT '0',
  api_duration_ms INTEGER DEFAULT 0,
  tool_duration_ms INTEGER DEFAULT 0,
  lines_added INTEGER DEFAULT 0,
  lines_removed INTEGER DEFAULT 0,
  updated_at TEXT,
  PRIMARY KEY (session_id, model)
);

CREATE TABLE IF NOT EXISTS hook_log (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  event TEXT NOT NULL,
  hook_type TEXT NOT NULL,
  matcher TEXT,
  result_json TEXT,
  duration_ms INTEGER,
  created_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_session_costs_session ON session_costs(session_id);
CREATE INDEX IF NOT EXISTS idx_hook_log_session ON hook_log(session_id);
CREATE INDEX IF NOT EXISTS idx_hook_log_event ON hook_log(event);

CREATE TABLE IF NOT EXISTS consolidation_state (
  id TEXT PRIMARY KEY DEFAULT 'singleton',
  last_consolidated_at INTEGER DEFAULT 0,
  holder_pid INTEGER,
  acquired_at INTEGER
);
`

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────

function now(): string {
  return new Date().toISOString()
}

function mapTask(row: schema.Task): TaskRow {
  return {
    ...row,
    notified: row.notified === 1,
  }
}

function mapPart(row: schema.Part): PartRow {
  return {
    ...row,
    content: JSON.parse(row.content),
  }
}

function mapSkill(row: schema.Skill): SkillRow {
  return {
    ...row,
    description: row.description ?? null,
    source: row.source ?? null,
    enabled: row.enabled === 1,
    modelInvocable: row.modelInvocable === 1,
    userInvocable: row.userInvocable === 1,
  }
}

function mapMcpServer(row: schema.McpServer): McpServerRow {
  return {
    ...row,
    config: JSON.parse(row.config),
    lastConnected: row.lastConnected ?? null,
  }
}

function mapSetting(row: schema.Setting): SettingRow {
  return {
    ...row,
    value: JSON.parse(row.value),
  }
}

// ──────────────────────────────────────────────
// LocalDb implementation
// ──────────────────────────────────────────────

class LocalDb implements Db {
  private drizzle: BetterSQLite3Database<typeof schema>
  private sqlite: ReturnType<typeof Database>

  constructor(path: string) {
    this.sqlite = new Database(path, nativeBinding ? { nativeBinding } : {})
    this.sqlite.pragma("journal_mode = WAL")
    // Create tables (idempotent — works for both :memory: and file DBs)
    this.sqlite.exec(DDL)
    this.drizzle = drizzle(this.sqlite, { schema })
  }

  // ── Sessions ──────────────────────────────

  async createSession(input: CreateSessionInput): Promise<SessionRow> {
    const ts = now()
    const row: schema.NewSession = {
      id: input.id,
      slug: input.slug ?? null,
      title: input.title ?? null,
      directory: input.directory,
      agent: input.agent ?? "main",
      parentId: input.parentId ?? null,
      mode: input.mode ?? "default",
      model: input.model ?? null,
      sandboxId: input.sandboxId ?? null,
      status: input.status ?? "idle",
      createdAt: ts,
      updatedAt: ts,
    }
    await this.drizzle.insert(sessions).values(row)
    return this.drizzle
      .select()
      .from(sessions)
      .where(eq(sessions.id, input.id))
      .get() as SessionRow
  }

  async getSession(id: string): Promise<SessionRow | null> {
    const row = await this.drizzle.select().from(sessions).where(eq(sessions.id, id)).get()
    return row ?? null
  }

  async listSessions(): Promise<SessionRow[]> {
    return this.drizzle.select().from(sessions).all()
  }

  async deleteSession(id: string): Promise<void> {
    // Cascade manually (SQLite FK not enforced by default)
    await this.drizzle.delete(parts).where(eq(parts.sessionId, id))
    await this.drizzle.delete(messages).where(eq(messages.sessionId, id))
    await this.drizzle.delete(tasks).where(eq(tasks.sessionId, id))
    await this.drizzle.delete(sessions).where(eq(sessions.id, id))
  }

  // ── Messages ──────────────────────────────

  async createMessage(input: CreateMessageInput): Promise<MessageRow> {
    const row: schema.NewMessage = {
      id: input.id,
      sessionId: input.sessionId,
      role: input.role,
      createdAt: now(),
    }
    await this.drizzle.insert(messages).values(row)
    return this.drizzle.select().from(messages).where(eq(messages.id, input.id)).get() as MessageRow
  }

  async getSessionMessages(sessionId: string): Promise<MessageRow[]> {
    return this.drizzle.select().from(messages).where(eq(messages.sessionId, sessionId)).all()
  }

  // ── Parts ─────────────────────────────────

  async createPart(input: CreatePartInput): Promise<PartRow> {
    const row: schema.NewPart = {
      id: input.id,
      messageId: input.messageId,
      sessionId: input.sessionId,
      type: input.type,
      content: JSON.stringify(input.content),
      createdAt: now(),
    }
    await this.drizzle.insert(parts).values(row)
    const raw = await this.drizzle.select().from(parts).where(eq(parts.id, input.id)).get()
    return mapPart(raw as schema.Part)
  }

  async updatePart(id: string, updates: Partial<{ content: unknown }>): Promise<void> {
    const patch: Partial<schema.Part> = {}
    if (updates.content !== undefined) {
      patch.content = JSON.stringify(updates.content)
    }
    if (Object.keys(patch).length > 0) {
      await this.drizzle.update(parts).set(patch).where(eq(parts.id, id))
    }
  }

  async getMessageParts(messageId: string): Promise<PartRow[]> {
    const rows = await this.drizzle.select().from(parts).where(eq(parts.messageId, messageId)).all()
    return rows.map(mapPart)
  }

  async getSessionParts(sessionId: string): Promise<PartRow[]> {
    const rows = await this.drizzle.select().from(parts).where(eq(parts.sessionId, sessionId)).all()
    return rows.map(mapPart)
  }

  // ── Tasks ─────────────────────────────────

  async createTask(input: CreateTaskInput): Promise<TaskRow> {
    const row: schema.NewTask = {
      id: input.id,
      sessionId: input.sessionId,
      type: input.type,
      status: input.status,
      description: input.description,
      toolUseId: input.toolUseId ?? null,
      startTime: input.startTime,
      endTime: input.endTime ?? null,
      outputKey: input.outputKey ?? null,
      notified: input.notified ? 1 : 0,
      createdAt: now(),
    }
    await this.drizzle.insert(tasks).values(row)
    const raw = await this.drizzle.select().from(tasks).where(eq(tasks.id, input.id)).get()
    return mapTask(raw as schema.Task)
  }

  async getTask(id: string): Promise<TaskRow | null> {
    const raw = await this.drizzle.select().from(tasks).where(eq(tasks.id, id)).get()
    return raw ? mapTask(raw as schema.Task) : null
  }

  async updateTask(
    id: string,
    updates: Partial<{ status: string; endTime: number; outputKey: string; notified: boolean }>
  ): Promise<void> {
    const patch: Partial<schema.Task> = {}
    if (updates.status !== undefined) patch.status = updates.status
    if (updates.endTime !== undefined) patch.endTime = updates.endTime
    if (updates.outputKey !== undefined) patch.outputKey = updates.outputKey
    if (updates.notified !== undefined) patch.notified = updates.notified ? 1 : 0
    if (Object.keys(patch).length > 0) {
      await this.drizzle.update(tasks).set(patch).where(eq(tasks.id, id))
    }
  }

  async listTasks(sessionId: string): Promise<TaskRow[]> {
    const rows = await this.drizzle.select().from(tasks).where(eq(tasks.sessionId, sessionId)).all()
    return rows.map(mapTask)
  }

  // ── Memory ────────────────────────────────

  async createMemory(input: CreateMemoryInput): Promise<MemoryRow> {
    const row: schema.NewMemory = {
      id: input.id,
      name: input.name,
      type: input.type,
      description: input.description,
      content: input.content,
      updatedAt: now(),
    }
    await this.drizzle.insert(memory).values(row)
    return this.drizzle.select().from(memory).where(eq(memory.id, input.id)).get() as MemoryRow
  }

  async getMemory(id: string): Promise<MemoryRow | null> {
    const row = await this.drizzle.select().from(memory).where(eq(memory.id, id)).get()
    return row ?? null
  }

  async listMemory(): Promise<MemoryRow[]> {
    return this.drizzle.select().from(memory).all()
  }

  async updateMemory(
    id: string,
    updates: Partial<{ content: string; description: string; name: string; type: string }>
  ): Promise<void> {
    const patch: Partial<schema.Memory> = { updatedAt: now() }
    if (updates.content !== undefined) patch.content = updates.content
    if (updates.description !== undefined) patch.description = updates.description
    if (updates.name !== undefined) patch.name = updates.name
    if (updates.type !== undefined) patch.type = updates.type
    await this.drizzle.update(memory).set(patch).where(eq(memory.id, id))
  }

  async deleteMemory(id: string): Promise<void> {
    await this.drizzle.delete(memory).where(eq(memory.id, id))
  }

  // ── Consolidation State ─────────────────────

  async getConsolidationState(): Promise<{ lastConsolidatedAt: number; holderPid: number | null; acquiredAt: number | null } | null> {
    const row = this.drizzle.select().from(consolidationState).where(eq(consolidationState.id, "singleton")).get()
    if (!row) return null
    return {
      lastConsolidatedAt: row.lastConsolidatedAt ?? 0,
      holderPid: row.holderPid ?? null,
      acquiredAt: row.acquiredAt ?? null,
    }
  }

  async upsertConsolidationState(state: { lastConsolidatedAt: number; holderPid: number | null; acquiredAt: number | null }): Promise<void> {
    const existing = this.drizzle.select().from(consolidationState).where(eq(consolidationState.id, "singleton")).get()
    if (existing) {
      this.drizzle.update(consolidationState).set({
        lastConsolidatedAt: state.lastConsolidatedAt,
        holderPid: state.holderPid,
        acquiredAt: state.acquiredAt,
      }).where(eq(consolidationState.id, "singleton")).run()
    } else {
      this.drizzle.insert(consolidationState).values({
        id: "singleton",
        lastConsolidatedAt: state.lastConsolidatedAt,
        holderPid: state.holderPid,
        acquiredAt: state.acquiredAt,
      }).run()
    }
  }

  // ── Skills ────────────────────────────────

  async createSkill(input: CreateSkillInput): Promise<SkillRow> {
    const ts = now()
    const row: schema.NewSkill = {
      id: input.id,
      name: input.name,
      description: input.description ?? null,
      type: input.type,
      content: input.content,
      source: input.source ?? null,
      enabled: input.enabled !== false ? 1 : 0,
      modelInvocable: input.modelInvocable ? 1 : 0,
      userInvocable: input.userInvocable ? 1 : 0,
      createdAt: ts,
      updatedAt: ts,
    }
    await this.drizzle.insert(skills).values(row)
    const raw = await this.drizzle.select().from(skills).where(eq(skills.id, input.id)).get()
    return mapSkill(raw as schema.Skill)
  }

  async getSkill(id: string): Promise<SkillRow | null> {
    const raw = await this.drizzle.select().from(skills).where(eq(skills.id, id)).get()
    return raw ? mapSkill(raw as schema.Skill) : null
  }

  async listSkills(): Promise<SkillRow[]> {
    const rows = await this.drizzle.select().from(skills).all()
    return rows.map(mapSkill)
  }

  async updateSkill(
    id: string,
    updates: Partial<{
      name: string
      description: string
      type: string
      content: string
      source: string
      enabled: boolean
      modelInvocable: boolean
      userInvocable: boolean
    }>
  ): Promise<void> {
    const patch: Partial<schema.Skill> = { updatedAt: now() }
    if (updates.name !== undefined) patch.name = updates.name
    if (updates.description !== undefined) patch.description = updates.description
    if (updates.type !== undefined) patch.type = updates.type
    if (updates.content !== undefined) patch.content = updates.content
    if (updates.source !== undefined) patch.source = updates.source
    if (updates.enabled !== undefined) patch.enabled = updates.enabled ? 1 : 0
    if (updates.modelInvocable !== undefined) patch.modelInvocable = updates.modelInvocable ? 1 : 0
    if (updates.userInvocable !== undefined) patch.userInvocable = updates.userInvocable ? 1 : 0
    await this.drizzle.update(skills).set(patch).where(eq(skills.id, id))
  }

  async deleteSkill(id: string): Promise<void> {
    await this.drizzle.delete(skills).where(eq(skills.id, id))
  }

  // ── MCP Servers ───────────────────────────

  async createMcpServer(input: CreateMcpServerInput): Promise<McpServerRow> {
    const row: schema.NewMcpServer = {
      id: input.id,
      name: input.name,
      scope: input.scope,
      config: JSON.stringify(input.config),
      status: input.status ?? "disconnected",
      lastConnected: input.lastConnected ?? null,
      createdAt: now(),
    }
    await this.drizzle.insert(mcpServers).values(row)
    const raw = await this.drizzle.select().from(mcpServers).where(eq(mcpServers.id, input.id)).get()
    return mapMcpServer(raw as schema.McpServer)
  }

  async getMcpServer(id: string): Promise<McpServerRow | null> {
    const raw = await this.drizzle.select().from(mcpServers).where(eq(mcpServers.id, id)).get()
    return raw ? mapMcpServer(raw as schema.McpServer) : null
  }

  async listMcpServers(): Promise<McpServerRow[]> {
    const rows = await this.drizzle.select().from(mcpServers).all()
    return rows.map(mapMcpServer)
  }

  async updateMcpServer(
    id: string,
    updates: Partial<{ name: string; scope: string; config: unknown; status: string; lastConnected: string }>
  ): Promise<void> {
    const patch: Partial<schema.McpServer> = {}
    if (updates.name !== undefined) patch.name = updates.name
    if (updates.scope !== undefined) patch.scope = updates.scope
    if (updates.config !== undefined) patch.config = JSON.stringify(updates.config)
    if (updates.status !== undefined) patch.status = updates.status
    if (updates.lastConnected !== undefined) patch.lastConnected = updates.lastConnected
    if (Object.keys(patch).length > 0) {
      await this.drizzle.update(mcpServers).set(patch).where(eq(mcpServers.id, id))
    }
  }

  async deleteMcpServer(id: string): Promise<void> {
    await this.drizzle.delete(mcpServers).where(eq(mcpServers.id, id))
  }

  // ── Settings ──────────────────────────────

  async getSetting(scope: string, key: string): Promise<SettingRow | null> {
    const raw = await this.drizzle
      .select()
      .from(settings)
      .where(and(eq(settings.scope, scope), eq(settings.key, key)))
      .get()
    return raw ? mapSetting(raw as schema.Setting) : null
  }

  async setSetting(scope: string, key: string, value: unknown): Promise<SettingRow> {
    const existing = await this.drizzle
      .select()
      .from(settings)
      .where(and(eq(settings.scope, scope), eq(settings.key, key)))
      .get()

    const ts = now()
    if (existing) {
      await this.drizzle
        .update(settings)
        .set({ value: JSON.stringify(value), updatedAt: ts })
        .where(and(eq(settings.scope, scope), eq(settings.key, key)))
    } else {
      const id = `${scope}:${key}`
      await this.drizzle.insert(settings).values({
        id,
        scope,
        key,
        value: JSON.stringify(value),
        updatedAt: ts,
      })
    }

    const raw = await this.drizzle
      .select()
      .from(settings)
      .where(and(eq(settings.scope, scope), eq(settings.key, key)))
      .get()
    return mapSetting(raw as schema.Setting)
  }

  async listSettings(scope: string): Promise<SettingRow[]> {
    const rows = await this.drizzle.select().from(settings).where(eq(settings.scope, scope)).all()
    return rows.map(mapSetting)
  }

  async deleteSetting(scope: string, key: string): Promise<void> {
    await this.drizzle.delete(settings).where(and(eq(settings.scope, scope), eq(settings.key, key)))
  }

  // ── Permission Rules ──────────────────────

  async createPermissionRule(input: CreatePermissionRuleInput): Promise<PermissionRuleRow> {
    const row: schema.NewPermissionRule = {
      id: input.id,
      scope: input.scope,
      behavior: input.behavior,
      toolName: input.toolName,
      ruleContent: input.ruleContent ?? null,
      source: input.source,
      createdAt: now(),
    }
    await this.drizzle.insert(permissionRules).values(row)
    const raw = await this.drizzle.select().from(permissionRules).where(eq(permissionRules.id, input.id)).get()
    return raw as PermissionRuleRow
  }

  async listPermissionRules(scope: string): Promise<PermissionRuleRow[]> {
    return this.drizzle.select().from(permissionRules).where(eq(permissionRules.scope, scope)).all()
  }

  async deletePermissionRule(id: string): Promise<void> {
    await this.drizzle.delete(permissionRules).where(eq(permissionRules.id, id))
  }

  // ── Session Costs ─────────────────────────

  async upsertSessionCost(cost: {
    sessionId: string
    model: string
    inputTokens?: number
    outputTokens?: number
    cacheReadTokens?: number
    cacheWriteTokens?: number
    webSearchRequests?: number
    totalCostUsd?: string
    apiDurationMs?: number
    toolDurationMs?: number
    linesAdded?: number
    linesRemoved?: number
  }): Promise<void> {
    const ts = now()
    const existing = this.drizzle
      .select()
      .from(sessionCosts)
      .where(
        and(
          eq(sessionCosts.sessionId, cost.sessionId),
          eq(sessionCosts.model, cost.model),
        ),
      )
      .get()

    if (existing) {
      this.drizzle
        .update(sessionCosts)
        .set({ ...cost, updatedAt: ts })
        .where(
          and(
            eq(sessionCosts.sessionId, cost.sessionId),
            eq(sessionCosts.model, cost.model),
          ),
        )
        .run()
    } else {
      this.drizzle
        .insert(sessionCosts)
        .values({ ...cost, updatedAt: ts })
        .run()
    }
  }

  async getSessionCosts(sessionId: string): Promise<SessionCostRow[]> {
    return this.drizzle
      .select()
      .from(sessionCosts)
      .where(eq(sessionCosts.sessionId, sessionId))
      .all()
  }

  // ── Lifecycle ─────────────────────────────

  close(): void {
    this.sqlite.close()
  }
}

// ──────────────────────────────────────────────
// Factory
// ──────────────────────────────────────────────

/**
 * Create a local SQLite-backed Db instance.
 * @param path  File path or ":memory:" (default: ":memory:")
 */
export function createLocalDb(path = ":memory:"): Db {
  return new LocalDb(path)
}
