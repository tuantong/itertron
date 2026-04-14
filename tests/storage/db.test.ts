import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { createLocalDb, type Db } from "../../src/storage/db.js"

let db: Db

beforeEach(() => {
  // Use in-memory SQLite for each test
  db = createLocalDb(":memory:")
})

afterEach(() => {
  db.close()
})

// ──────────────────────────────────────────────
// Sessions
// ──────────────────────────────────────────────

describe("sessions", () => {
  it("creates and retrieves a session", async () => {
    const session = await db.createSession({
      id: "sess-1",
      directory: "/tmp/test",
    })
    expect(session.id).toBe("sess-1")
    expect(session.directory).toBe("/tmp/test")
    expect(session.status).toBe("idle")
    expect(session.agent).toBe("main")

    const fetched = await db.getSession("sess-1")
    expect(fetched).not.toBeNull()
    expect(fetched!.id).toBe("sess-1")
    expect(fetched!.directory).toBe("/tmp/test")
  })

  it("returns null for missing session", async () => {
    const fetched = await db.getSession("nope")
    expect(fetched).toBeNull()
  })

  it("lists sessions", async () => {
    await db.createSession({ id: "s1", directory: "/a" })
    await db.createSession({ id: "s2", directory: "/b" })
    const list = await db.listSessions()
    expect(list.length).toBe(2)
    const ids = list.map((s) => s.id)
    expect(ids).toContain("s1")
    expect(ids).toContain("s2")
  })

  it("stores optional fields", async () => {
    const session = await db.createSession({
      id: "sess-2",
      slug: "my-slug",
      title: "My Session",
      directory: "/tmp",
      agent: "coder",
      mode: "plan",
      model: "claude-opus-4-5",
      status: "running",
    })
    const fetched = await db.getSession("sess-2")
    expect(fetched!.slug).toBe("my-slug")
    expect(fetched!.title).toBe("My Session")
    expect(fetched!.agent).toBe("coder")
    expect(fetched!.mode).toBe("plan")
    expect(fetched!.model).toBe("claude-opus-4-5")
    expect(fetched!.status).toBe("running")
  })

  it("deletes a session", async () => {
    await db.createSession({ id: "del-1", directory: "/tmp" })
    await db.deleteSession("del-1")
    const fetched = await db.getSession("del-1")
    expect(fetched).toBeNull()
  })

  it("cascades delete to messages, parts, and tasks", async () => {
    await db.createSession({ id: "casc", directory: "/tmp" })
    const msg = await db.createMessage({ id: "m1", sessionId: "casc", role: "user" })
    await db.createPart({
      id: "p1",
      messageId: "m1",
      sessionId: "casc",
      type: "text",
      content: { type: "text", text: "hello" },
    })
    await db.createTask({
      id: "t1",
      sessionId: "casc",
      type: "tool_call",
      status: "pending",
      description: "do thing",
      startTime: Date.now(),
    })

    await db.deleteSession("casc")

    const messages = await db.getSessionMessages("casc")
    expect(messages.length).toBe(0)

    const parts = await db.getSessionParts("casc")
    expect(parts.length).toBe(0)

    const tasks = await db.listTasks("casc")
    expect(tasks.length).toBe(0)
  })
})

// ──────────────────────────────────────────────
// Messages
// ──────────────────────────────────────────────

describe("messages", () => {
  beforeEach(async () => {
    await db.createSession({ id: "sess", directory: "/tmp" })
  })

  it("creates and retrieves messages for a session", async () => {
    await db.createMessage({ id: "m1", sessionId: "sess", role: "user" })
    await db.createMessage({ id: "m2", sessionId: "sess", role: "assistant" })

    const msgs = await db.getSessionMessages("sess")
    expect(msgs.length).toBe(2)
    expect(msgs[0].role).toBe("user")
    expect(msgs[1].role).toBe("assistant")
  })

  it("returns empty array for session with no messages", async () => {
    const msgs = await db.getSessionMessages("sess")
    expect(msgs).toEqual([])
  })
})

// ──────────────────────────────────────────────
// Parts
// ──────────────────────────────────────────────

describe("parts", () => {
  beforeEach(async () => {
    await db.createSession({ id: "sess", directory: "/tmp" })
    await db.createMessage({ id: "m1", sessionId: "sess", role: "user" })
  })

  it("creates and retrieves parts for a message", async () => {
    await db.createPart({
      id: "p1",
      messageId: "m1",
      sessionId: "sess",
      type: "text",
      content: { type: "text", text: "Hello world" },
    })

    const parts = await db.getMessageParts("m1")
    expect(parts.length).toBe(1)
    expect(parts[0].type).toBe("text")
    expect(parts[0].content).toEqual({ type: "text", text: "Hello world" })
  })

  it("updates a part", async () => {
    await db.createPart({
      id: "p1",
      messageId: "m1",
      sessionId: "sess",
      type: "tool_use",
      content: { type: "tool_use", id: "tu1", name: "bash", input: {} },
    })

    await db.updatePart("p1", { content: { type: "tool_use", id: "tu1", name: "bash", input: { cmd: "ls" } } })

    const parts = await db.getMessageParts("m1")
    expect((parts[0].content as any).input).toEqual({ cmd: "ls" })
  })

  it("retrieves all parts for a session", async () => {
    await db.createMessage({ id: "m2", sessionId: "sess", role: "assistant" })
    await db.createPart({ id: "p1", messageId: "m1", sessionId: "sess", type: "text", content: { type: "text", text: "a" } })
    await db.createPart({ id: "p2", messageId: "m2", sessionId: "sess", type: "text", content: { type: "text", text: "b" } })

    const parts = await db.getSessionParts("sess")
    expect(parts.length).toBe(2)
  })
})

// ──────────────────────────────────────────────
// Tasks
// ──────────────────────────────────────────────

describe("tasks", () => {
  beforeEach(async () => {
    await db.createSession({ id: "sess", directory: "/tmp" })
  })

  it("creates and retrieves a task", async () => {
    const now = Date.now()
    await db.createTask({
      id: "task-1",
      sessionId: "sess",
      type: "tool_call",
      status: "pending",
      description: "Run bash command",
      startTime: now,
    })

    const task = await db.getTask("task-1")
    expect(task).not.toBeNull()
    expect(task!.id).toBe("task-1")
    expect(task!.type).toBe("tool_call")
    expect(task!.status).toBe("pending")
    expect(task!.description).toBe("Run bash command")
    expect(task!.startTime).toBe(now)
  })

  it("updates a task", async () => {
    const now = Date.now()
    await db.createTask({
      id: "task-2",
      sessionId: "sess",
      type: "tool_call",
      status: "pending",
      description: "Do stuff",
      startTime: now,
    })

    const end = now + 1000
    await db.updateTask("task-2", { status: "done", endTime: end, notified: true })

    const task = await db.getTask("task-2")
    expect(task!.status).toBe("done")
    expect(task!.endTime).toBe(end)
    expect(task!.notified).toBe(true)
  })

  it("lists tasks for a session", async () => {
    const now = Date.now()
    await db.createTask({ id: "t1", sessionId: "sess", type: "tool_call", status: "pending", description: "a", startTime: now })
    await db.createTask({ id: "t2", sessionId: "sess", type: "tool_call", status: "done", description: "b", startTime: now })

    const tasks = await db.listTasks("sess")
    expect(tasks.length).toBe(2)
  })

  it("stores optional tool_use_id and output_key", async () => {
    await db.createTask({
      id: "t3",
      sessionId: "sess",
      type: "tool_call",
      status: "pending",
      description: "test",
      toolUseId: "tu-abc",
      outputKey: "output/t3.json",
      startTime: Date.now(),
    })

    const task = await db.getTask("t3")
    expect(task!.toolUseId).toBe("tu-abc")
    expect(task!.outputKey).toBe("output/t3.json")
  })
})

// ──────────────────────────────────────────────
// Memory
// ──────────────────────────────────────────────

describe("memory", () => {
  it("creates and retrieves a memory entry", async () => {
    await db.createMemory({
      id: "mem-1",
      name: "project-context",
      type: "fact",
      description: "Context about this project",
      content: "Itertron is a multi-agent system",
    })

    const mem = await db.getMemory("mem-1")
    expect(mem).not.toBeNull()
    expect(mem!.name).toBe("project-context")
    expect(mem!.type).toBe("fact")
    expect(mem!.content).toBe("Itertron is a multi-agent system")
  })

  it("lists all memory entries", async () => {
    await db.createMemory({ id: "m1", name: "a", type: "fact", description: "d1", content: "c1" })
    await db.createMemory({ id: "m2", name: "b", type: "rule", description: "d2", content: "c2" })

    const list = await db.listMemory()
    expect(list.length).toBe(2)
  })

  it("updates a memory entry", async () => {
    await db.createMemory({ id: "m3", name: "test", type: "fact", description: "old desc", content: "old content" })

    await db.updateMemory("m3", { content: "new content", description: "new desc" })

    const mem = await db.getMemory("m3")
    expect(mem!.content).toBe("new content")
    expect(mem!.description).toBe("new desc")
  })

  it("deletes a memory entry", async () => {
    await db.createMemory({ id: "m4", name: "del", type: "fact", description: "d", content: "c" })
    await db.deleteMemory("m4")
    const mem = await db.getMemory("m4")
    expect(mem).toBeNull()
  })

  it("returns null for missing memory", async () => {
    const mem = await db.getMemory("nope")
    expect(mem).toBeNull()
  })
})

// ──────────────────────────────────────────────
// Skills
// ──────────────────────────────────────────────

describe("skills", () => {
  it("creates and retrieves a skill", async () => {
    const skill = await db.createSkill({
      id: "skill-1",
      name: "bash-runner",
      description: "Runs bash commands",
      type: "tool",
      content: "function run() {}",
      source: "builtin",
      enabled: true,
      modelInvocable: true,
      userInvocable: false,
    })

    expect(skill.id).toBe("skill-1")
    expect(skill.name).toBe("bash-runner")
    expect(skill.type).toBe("tool")
    expect(skill.enabled).toBe(true)
    expect(skill.modelInvocable).toBe(true)
    expect(skill.userInvocable).toBe(false)

    const fetched = await db.getSkill("skill-1")
    expect(fetched).not.toBeNull()
    expect(fetched!.description).toBe("Runs bash commands")
  })

  it("returns null for missing skill", async () => {
    expect(await db.getSkill("nope")).toBeNull()
  })

  it("lists skills", async () => {
    await db.createSkill({ id: "s1", name: "a", type: "tool", content: "x" })
    await db.createSkill({ id: "s2", name: "b", type: "prompt", content: "y" })
    const list = await db.listSkills()
    expect(list.length).toBe(2)
    expect(list.map((s) => s.id)).toContain("s1")
  })

  it("updates a skill", async () => {
    await db.createSkill({ id: "s3", name: "orig", type: "tool", content: "old" })
    await db.updateSkill("s3", { name: "updated", content: "new", enabled: false })
    const skill = await db.getSkill("s3")
    expect(skill!.name).toBe("updated")
    expect(skill!.content).toBe("new")
    expect(skill!.enabled).toBe(false)
  })

  it("deletes a skill", async () => {
    await db.createSkill({ id: "s4", name: "del", type: "tool", content: "x" })
    await db.deleteSkill("s4")
    expect(await db.getSkill("s4")).toBeNull()
  })
})

// ──────────────────────────────────────────────
// MCP Servers
// ──────────────────────────────────────────────

describe("mcpServers", () => {
  it("creates and retrieves an mcp server", async () => {
    const srv = await db.createMcpServer({
      id: "mcp-1",
      name: "filesystem",
      scope: "global",
      config: { command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem"] },
    })

    expect(srv.id).toBe("mcp-1")
    expect(srv.name).toBe("filesystem")
    expect(srv.scope).toBe("global")
    expect(srv.status).toBe("disconnected")
    expect((srv.config as any).command).toBe("npx")

    const fetched = await db.getMcpServer("mcp-1")
    expect(fetched).not.toBeNull()
    expect((fetched!.config as any).args).toEqual(["-y", "@modelcontextprotocol/server-filesystem"])
  })

  it("returns null for missing mcp server", async () => {
    expect(await db.getMcpServer("nope")).toBeNull()
  })

  it("lists mcp servers", async () => {
    await db.createMcpServer({ id: "m1", name: "a", scope: "global", config: {} })
    await db.createMcpServer({ id: "m2", name: "b", scope: "session", config: {} })
    const list = await db.listMcpServers()
    expect(list.length).toBe(2)
  })

  it("updates an mcp server", async () => {
    await db.createMcpServer({ id: "m3", name: "orig", scope: "global", config: {} })
    await db.updateMcpServer("m3", { status: "connected", name: "renamed" })
    const srv = await db.getMcpServer("m3")
    expect(srv!.status).toBe("connected")
    expect(srv!.name).toBe("renamed")
  })

  it("deletes an mcp server", async () => {
    await db.createMcpServer({ id: "m4", name: "del", scope: "global", config: {} })
    await db.deleteMcpServer("m4")
    expect(await db.getMcpServer("m4")).toBeNull()
  })
})

// ──────────────────────────────────────────────
// Settings
// ──────────────────────────────────────────────

describe("settings", () => {
  it("sets and gets a setting", async () => {
    const s = await db.setSetting("global", "theme", "dark")
    expect(s.scope).toBe("global")
    expect(s.key).toBe("theme")
    expect(s.value).toBe("dark")

    const fetched = await db.getSetting("global", "theme")
    expect(fetched).not.toBeNull()
    expect(fetched!.value).toBe("dark")
  })

  it("returns null for missing setting", async () => {
    expect(await db.getSetting("global", "nope")).toBeNull()
  })

  it("updates an existing setting via setSetting", async () => {
    await db.setSetting("global", "theme", "dark")
    await db.setSetting("global", "theme", "light")
    const s = await db.getSetting("global", "theme")
    expect(s!.value).toBe("light")
  })

  it("stores complex JSON values", async () => {
    await db.setSetting("session:abc", "config", { timeout: 30, retries: 3 })
    const s = await db.getSetting("session:abc", "config")
    expect((s!.value as any).timeout).toBe(30)
    expect((s!.value as any).retries).toBe(3)
  })

  it("lists settings by scope", async () => {
    await db.setSetting("global", "a", 1)
    await db.setSetting("global", "b", 2)
    await db.setSetting("other", "c", 3)
    const list = await db.listSettings("global")
    expect(list.length).toBe(2)
    expect(list.map((s) => s.key)).toContain("a")
    expect(list.map((s) => s.key)).toContain("b")
  })

  it("deletes a setting", async () => {
    await db.setSetting("global", "del", "bye")
    await db.deleteSetting("global", "del")
    expect(await db.getSetting("global", "del")).toBeNull()
  })
})

// ──────────────────────────────────────────────
// Permission Rules
// ──────────────────────────────────────────────

describe("permissionRules", () => {
  it("creates and lists permission rules", async () => {
    const rule = await db.createPermissionRule({
      id: "pr-1",
      scope: "global",
      behavior: "allow",
      toolName: "bash",
      ruleContent: null,
      source: "user",
    })

    expect(rule.id).toBe("pr-1")
    expect(rule.behavior).toBe("allow")
    expect(rule.toolName).toBe("bash")

    const list = await db.listPermissionRules("global")
    expect(list.length).toBe(1)
    expect(list[0].id).toBe("pr-1")
  })

  it("lists rules filtered by scope", async () => {
    await db.createPermissionRule({ id: "pr-g1", scope: "global", behavior: "allow", toolName: "bash", source: "user" })
    await db.createPermissionRule({ id: "pr-s1", scope: "session:abc", behavior: "deny", toolName: "write", source: "agent" })

    const globalRules = await db.listPermissionRules("global")
    expect(globalRules.length).toBe(1)
    expect(globalRules[0].id).toBe("pr-g1")

    const sessionRules = await db.listPermissionRules("session:abc")
    expect(sessionRules.length).toBe(1)
    expect(sessionRules[0].id).toBe("pr-s1")
  })

  it("returns empty array when no rules match scope", async () => {
    const list = await db.listPermissionRules("nope")
    expect(list).toEqual([])
  })

  it("stores optional rule_content", async () => {
    await db.createPermissionRule({
      id: "pr-2",
      scope: "global",
      behavior: "allow",
      toolName: "read",
      ruleContent: "only /tmp",
      source: "config",
    })
    const list = await db.listPermissionRules("global")
    expect(list[0].ruleContent).toBe("only /tmp")
  })

  it("deletes a permission rule", async () => {
    await db.createPermissionRule({ id: "pr-3", scope: "global", behavior: "deny", toolName: "write", source: "user" })
    await db.deletePermissionRule("pr-3")
    const list = await db.listPermissionRules("global")
    expect(list.length).toBe(0)
  })
})
