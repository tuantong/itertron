// tests/core/coordinator/types.test.ts
import { describe, it, expect } from "vitest"
import {
  createTeamFile,
  createTeamMember,
  createMailboxMessage,
  createSwarmPermissionRequest,
  type TeamFile,
  type TeamMember,
  type MailboxMessage,
  type SwarmPermissionRequest,
  type PermissionResolution,
  type CoordinatorConfig,
  type TeamContext,
  type InboxState,
  type WorkerToolSet,
} from "../../../src/core/coordinator/types.js"

describe("coordinator types", () => {
  describe("createTeamFile", () => {
    it("creates a team file with required fields", () => {
      const tf = createTeamFile({
        name: "test-team",
        leadAgentId: "team-lead@test-team",
        leadSessionId: "session-123",
        cwd: "/tmp/test",
      })
      expect(tf.name).toBe("test-team")
      expect(tf.leadAgentId).toBe("team-lead@test-team")
      expect(tf.leadSessionId).toBe("session-123")
      expect(tf.members).toHaveLength(1)
      expect(tf.members[0].name).toBe("team-lead")
      expect(tf.members[0].agentId).toBe("team-lead@test-team")
      expect(tf.createdAt).toBeGreaterThan(0)
    })

    it("accepts optional description", () => {
      const tf = createTeamFile({
        name: "my-team",
        description: "A test team",
        leadAgentId: "team-lead@my-team",
        leadSessionId: "s-1",
        cwd: "/tmp",
      })
      expect(tf.description).toBe("A test team")
    })
  })

  describe("createTeamMember", () => {
    it("creates a member with defaults", () => {
      const m = createTeamMember({
        agentId: "agent-abc",
        name: "worker-1",
        cwd: "/tmp",
      })
      expect(m.agentId).toBe("agent-abc")
      expect(m.name).toBe("worker-1")
      expect(m.agentType).toBe("worker")
      expect(m.subscriptions).toEqual([])
      expect(m.joinedAt).toBeGreaterThan(0)
      expect(m.isActive).toBe(true)
    })

    it("accepts overrides", () => {
      const m = createTeamMember({
        agentId: "a-1",
        name: "researcher",
        agentType: "researcher",
        model: "claude-sonnet-4-6",
        cwd: "/tmp",
      })
      expect(m.agentType).toBe("researcher")
      expect(m.model).toBe("claude-sonnet-4-6")
    })
  })

  describe("createMailboxMessage", () => {
    it("creates a mailbox message", () => {
      const msg = createMailboxMessage({
        from: "worker-1",
        text: "Hello team lead",
      })
      expect(msg.from).toBe("worker-1")
      expect(msg.text).toBe("Hello team lead")
      expect(msg.timestamp).toBeDefined()
    })

    it("accepts optional fields", () => {
      const msg = createMailboxMessage({
        from: "worker-1",
        text: "done",
        summary: "Task complete",
        color: "#ff0000",
      })
      expect(msg.summary).toBe("Task complete")
      expect(msg.color).toBe("#ff0000")
    })
  })

  describe("createSwarmPermissionRequest", () => {
    it("creates a permission request with defaults", () => {
      const req = createSwarmPermissionRequest({
        workerId: "agent-abc",
        workerName: "worker-1",
        teamName: "test-team",
        toolName: "Bash",
        toolUseId: "tu-1",
        description: "Run npm test",
        input: { command: "npm test" },
      })
      expect(req.id).toMatch(/^perm-/)
      expect(req.workerId).toBe("agent-abc")
      expect(req.toolName).toBe("Bash")
      expect(req.status).toBe("pending")
      expect(req.createdAt).toBeGreaterThan(0)
      expect(req.permissionSuggestions).toEqual([])
    })
  })

  describe("type structure", () => {
    it("PermissionResolution has required fields", () => {
      const res: PermissionResolution = {
        decision: "approved",
        resolvedBy: "leader",
      }
      expect(res.decision).toBe("approved")
    })

    it("CoordinatorConfig has feature flags", () => {
      const config: CoordinatorConfig = {
        coordinatorMode: true,
        swarmMode: false,
      }
      expect(config.coordinatorMode).toBe(true)
    })

    it("TeamContext tracks team state", () => {
      const ctx: TeamContext = {
        teamName: "test",
        teamFilePath: "/tmp/test.json",
        leadAgentId: "lead-1",
        teammates: {},
      }
      expect(ctx.teamName).toBe("test")
    })

    it("InboxState holds messages", () => {
      const inbox: InboxState = { messages: [] }
      expect(inbox.messages).toEqual([])
    })

    it("WorkerToolSet lists available tools", () => {
      const wts: WorkerToolSet = {
        tools: ["Bash", "Read", "Edit"],
        mcpServers: ["server-1"],
      }
      expect(wts.tools).toHaveLength(3)
    })
  })
})
