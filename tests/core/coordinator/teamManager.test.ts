// tests/core/coordinator/teamManager.test.ts
import { describe, it, expect } from "vitest"
import {
  addMember,
  removeMember,
  findMember,
  findMemberByName,
  isTeamLead,
  getActiveMembers,
  getNonLeadMembers,
  sanitizeTeamName,
  formatAgentId,
} from "../../../src/core/coordinator/teamManager.js"
import { createTeamFile, createTeamMember, TEAM_LEAD_NAME } from "../../../src/core/coordinator/types.js"

describe("teamManager", () => {
  function makeTeam() {
    return createTeamFile({
      name: "test-team",
      leadAgentId: "team-lead@test-team",
      leadSessionId: "session-1",
      cwd: "/tmp",
    })
  }

  describe("addMember", () => {
    it("adds a member to the team file", () => {
      const team = makeTeam()
      const member = createTeamMember({ agentId: "agent-1", name: "worker-1", cwd: "/tmp" })
      const updated = addMember(team, member)
      expect(updated.members).toHaveLength(2)
      expect(updated.members[1].name).toBe("worker-1")
    })

    it("does not mutate the original team file", () => {
      const team = makeTeam()
      const member = createTeamMember({ agentId: "agent-1", name: "worker-1", cwd: "/tmp" })
      const updated = addMember(team, member)
      expect(team.members).toHaveLength(1)
      expect(updated.members).toHaveLength(2)
    })
  })

  describe("removeMember", () => {
    it("removes a member by agentId", () => {
      const team = makeTeam()
      const member = createTeamMember({ agentId: "agent-1", name: "worker-1", cwd: "/tmp" })
      const withMember = addMember(team, member)
      const removed = removeMember(withMember, "agent-1")
      expect(removed.members).toHaveLength(1)
      expect(removed.members[0].name).toBe(TEAM_LEAD_NAME)
    })

    it("returns unchanged team if agentId not found", () => {
      const team = makeTeam()
      const removed = removeMember(team, "nonexistent")
      expect(removed.members).toHaveLength(1)
    })
  })

  describe("findMember", () => {
    it("finds a member by agentId", () => {
      const team = makeTeam()
      const found = findMember(team, "team-lead@test-team")
      expect(found).toBeDefined()
      expect(found!.name).toBe(TEAM_LEAD_NAME)
    })

    it("returns undefined for unknown agentId", () => {
      const team = makeTeam()
      expect(findMember(team, "unknown")).toBeUndefined()
    })
  })

  describe("findMemberByName", () => {
    it("finds a member by name (case-insensitive)", () => {
      const team = makeTeam()
      const found = findMemberByName(team, "Team-Lead")
      expect(found).toBeDefined()
      expect(found!.agentId).toBe("team-lead@test-team")
    })

    it("returns undefined for unknown name", () => {
      const team = makeTeam()
      expect(findMemberByName(team, "ghost")).toBeUndefined()
    })
  })

  describe("isTeamLead", () => {
    it("returns true for the team lead", () => {
      expect(isTeamLead("team-lead@test-team", "team-lead@test-team")).toBe(true)
    })

    it("returns false for a regular member", () => {
      expect(isTeamLead("agent-1", "team-lead@test-team")).toBe(false)
    })
  })

  describe("getActiveMembers", () => {
    it("returns only active members", () => {
      const team = makeTeam()
      const active = createTeamMember({ agentId: "a-1", name: "w-1", cwd: "/tmp" })
      const inactive = createTeamMember({ agentId: "a-2", name: "w-2", cwd: "/tmp" })
      inactive.isActive = false
      const updated = addMember(addMember(team, active), inactive)
      const result = getActiveMembers(updated)
      expect(result).toHaveLength(2) // lead + w-1
      expect(result.map((m) => m.name)).toContain("w-1")
      expect(result.map((m) => m.name)).not.toContain("w-2")
    })
  })

  describe("getNonLeadMembers", () => {
    it("excludes the team lead", () => {
      const team = makeTeam()
      const member = createTeamMember({ agentId: "a-1", name: "w-1", cwd: "/tmp" })
      const updated = addMember(team, member)
      const result = getNonLeadMembers(updated)
      expect(result).toHaveLength(1)
      expect(result[0].name).toBe("w-1")
    })
  })

  describe("sanitizeTeamName", () => {
    it("lowercases and replaces spaces with hyphens", () => {
      expect(sanitizeTeamName("My Cool Team")).toBe("my-cool-team")
    })

    it("removes non-alphanumeric characters except hyphens", () => {
      expect(sanitizeTeamName("team@#$name!")).toBe("teamname")
    })

    it("collapses multiple hyphens", () => {
      expect(sanitizeTeamName("team---name")).toBe("team-name")
    })

    it("trims leading/trailing hyphens", () => {
      expect(sanitizeTeamName("-team-")).toBe("team")
    })
  })

  describe("formatAgentId", () => {
    it("formats as name@teamName", () => {
      expect(formatAgentId("worker-1", "my-team")).toBe("worker-1@my-team")
    })

    it("formats team lead ID", () => {
      expect(formatAgentId(TEAM_LEAD_NAME, "test")).toBe("team-lead@test")
    })
  })
})
