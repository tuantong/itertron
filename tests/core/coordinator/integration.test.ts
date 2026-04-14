// tests/core/coordinator/integration.test.ts
import { describe, it, expect, vi } from "vitest"
import {
  createTeamFile,
  createTeamMember,
  createSwarmPermissionRequest,
  TEAM_LEAD_NAME,
  isCoordinatorEnabled,
  getCoordinatorSystemPrompt,
  getCoordinatorUserContext,
  addMember,
  removeMember,
  getActiveMembers,
  getNonLeadMembers,
  formatAgentId,
  sendMailboxMessage,
  broadcastMessage,
  resolvePermission,
  isTeamLeader,
  isSwarmWorker,
} from "../../../src/core/coordinator/index.js"
import type { MailboxDeps } from "../../../src/core/coordinator/types.js"

describe("coordinator integration", () => {
  it("full team lifecycle: create → add workers → permission → remove → delete", () => {
    // 1. Create team
    const team = createTeamFile({
      name: "integration-team",
      description: "Integration test team",
      leadAgentId: formatAgentId(TEAM_LEAD_NAME, "integration-team"),
      leadSessionId: "session-int",
      cwd: "/tmp/int",
    })
    expect(team.members).toHaveLength(1)
    expect(team.members[0].name).toBe(TEAM_LEAD_NAME)

    // 2. Add workers
    const w1 = createTeamMember({ agentId: "w-1", name: "researcher", cwd: "/tmp" })
    const w2 = createTeamMember({ agentId: "w-2", name: "implementer", cwd: "/tmp" })
    const withWorkers = addMember(addMember(team, w1), w2)
    expect(withWorkers.members).toHaveLength(3)
    expect(getNonLeadMembers(withWorkers)).toHaveLength(2)

    // 3. Mark one as inactive
    withWorkers.members[2].isActive = false
    const active = getActiveMembers(withWorkers)
    expect(active).toHaveLength(2) // lead + researcher

    // 4. Permission request from worker
    const permReq = createSwarmPermissionRequest({
      workerId: "w-1",
      workerName: "researcher",
      teamName: "integration-team",
      toolName: "Bash",
      toolUseId: "tu-1",
      description: "Run tests",
      input: { command: "npm test" },
    })
    expect(permReq.status).toBe("pending")

    // 5. Leader resolves it
    const resolved = resolvePermission(permReq, { decision: "approved", resolvedBy: "leader" })
    expect(resolved.status).toBe("approved")

    // 6. Remove worker
    const afterRemoval = removeMember(withWorkers, "w-2")
    expect(afterRemoval.members).toHaveLength(2)
  })

  it("coordinator mode prompt and context generation", () => {
    // Coordinator mode check
    expect(isCoordinatorEnabled({ coordinatorMode: true, swarmMode: true })).toBe(true)
    expect(isCoordinatorEnabled({ coordinatorMode: false, swarmMode: true })).toBe(false)

    // System prompt
    const prompt = getCoordinatorSystemPrompt()
    expect(prompt.length).toBeGreaterThan(500)

    // User context with MCP servers
    const ctx = getCoordinatorUserContext({
      enabled: true,
      allToolNames: ["Bash", "Read", "Edit", "Agent", "TeamCreate", "SendMessage"],
      mcpClients: [{ name: "github-mcp" }],
    })
    expect(ctx.workerToolsContext).toContain("Bash")
    expect(ctx.workerToolsContext).not.toContain("TeamCreate")
    expect(ctx.workerToolsContext).toContain("github-mcp")
  })

  it("role detection", () => {
    // Team leader
    expect(isTeamLeader({ agentId: undefined, teamName: "t" })).toBe(true)
    expect(isTeamLeader({ agentId: "team-lead", teamName: "t" })).toBe(true)

    // Worker
    expect(isSwarmWorker({ agentId: "agent-xyz", teamName: "t" })).toBe(true)
    expect(isSwarmWorker({ agentId: "team-lead", teamName: "t" })).toBe(false)

    // No team
    expect(isTeamLeader({ agentId: undefined, teamName: undefined })).toBe(false)
    expect(isSwarmWorker({ agentId: "agent-xyz", teamName: undefined })).toBe(false)
  })

  it("mailbox send and broadcast", async () => {
    const deps: MailboxDeps = {
      writeMessage: vi.fn().mockResolvedValue(undefined),
      readMessages: vi.fn().mockResolvedValue([]),
    }

    // Send
    await sendMailboxMessage(deps, {
      recipientName: "worker-1",
      from: "team-lead",
      text: "Do the thing",
      teamName: "test",
    })
    expect(deps.writeMessage).toHaveBeenCalledTimes(1)

    // Broadcast
    const recipients = await broadcastMessage(deps, {
      senderName: "team-lead",
      text: "All hands",
      recipientNames: ["team-lead", "w-1", "w-2"],
      teamName: "test",
    })
    expect(recipients).toEqual(["w-1", "w-2"])
    // 1 from send + 2 from broadcast = 3
    expect(deps.writeMessage).toHaveBeenCalledTimes(3)
  })
})
