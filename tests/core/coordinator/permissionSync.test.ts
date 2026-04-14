// tests/core/coordinator/permissionSync.test.ts
import { describe, it, expect } from "vitest"
import {
  resolvePermission,
  isTeamLeader,
  isSwarmWorker,
  generateRequestId,
} from "../../../src/core/coordinator/permissionSync.js"
import { createSwarmPermissionRequest, type PermissionResolution } from "../../../src/core/coordinator/types.js"

describe("permissionSync", () => {
  describe("generateRequestId", () => {
    it("generates a prefixed ID", () => {
      const id = generateRequestId("shutdown", "worker-1")
      expect(id).toMatch(/^shutdown-worker-1-/)
    })

    it("generates unique IDs", () => {
      const a = generateRequestId("perm", "w")
      const b = generateRequestId("perm", "w")
      expect(a).not.toBe(b)
    })
  })

  describe("resolvePermission", () => {
    it("applies an approved resolution to a pending request", () => {
      const request = createSwarmPermissionRequest({
        workerId: "a-1",
        workerName: "w-1",
        teamName: "t",
        toolName: "Bash",
        toolUseId: "tu-1",
        description: "run tests",
        input: { command: "npm test" },
      })

      const resolution: PermissionResolution = {
        decision: "approved",
        resolvedBy: "leader",
      }

      const resolved = resolvePermission(request, resolution)
      expect(resolved.status).toBe("approved")
      expect(resolved.resolvedBy).toBe("leader")
      expect(resolved.resolvedAt).toBeGreaterThan(0)
    })

    it("applies a rejected resolution with feedback", () => {
      const request = createSwarmPermissionRequest({
        workerId: "a-1",
        workerName: "w-1",
        teamName: "t",
        toolName: "Bash",
        toolUseId: "tu-1",
        description: "rm -rf /",
        input: { command: "rm -rf /" },
      })

      const resolution: PermissionResolution = {
        decision: "rejected",
        resolvedBy: "leader",
        feedback: "Dangerous command",
      }

      const resolved = resolvePermission(request, resolution)
      expect(resolved.status).toBe("rejected")
      expect(resolved.feedback).toBe("Dangerous command")
    })

    it("preserves original request fields", () => {
      const request = createSwarmPermissionRequest({
        workerId: "a-1",
        workerName: "w-1",
        teamName: "t",
        toolName: "Edit",
        toolUseId: "tu-2",
        description: "edit file",
        input: { file: "test.ts" },
      })

      const resolved = resolvePermission(request, { decision: "approved", resolvedBy: "worker" })
      expect(resolved.id).toBe(request.id)
      expect(resolved.toolName).toBe("Edit")
      expect(resolved.workerId).toBe("a-1")
    })

    it("includes updatedInput when provided", () => {
      const request = createSwarmPermissionRequest({
        workerId: "a-1",
        workerName: "w-1",
        teamName: "t",
        toolName: "Bash",
        toolUseId: "tu-1",
        description: "run cmd",
        input: { command: "ls" },
      })

      const resolved = resolvePermission(request, {
        decision: "approved",
        resolvedBy: "leader",
        updatedInput: { command: "ls -la" },
      })
      expect(resolved.updatedInput).toEqual({ command: "ls -la" })
    })
  })

  describe("isTeamLeader", () => {
    it("returns true when no agentId (main session)", () => {
      expect(isTeamLeader({ agentId: undefined, teamName: "t" })).toBe(true)
    })

    it("returns true for team-lead agentId", () => {
      expect(isTeamLeader({ agentId: "team-lead", teamName: "t" })).toBe(true)
    })

    it("returns false for a worker agentId", () => {
      expect(isTeamLeader({ agentId: "agent-abc", teamName: "t" })).toBe(false)
    })

    it("returns false when no teamName", () => {
      expect(isTeamLeader({ agentId: undefined, teamName: undefined })).toBe(false)
    })
  })

  describe("isSwarmWorker", () => {
    it("returns true for a worker with teamName and agentId", () => {
      expect(isSwarmWorker({ agentId: "agent-abc", teamName: "t" })).toBe(true)
    })

    it("returns false for the team lead", () => {
      expect(isSwarmWorker({ agentId: undefined, teamName: "t" })).toBe(false)
    })

    it("returns false for team-lead agentId", () => {
      expect(isSwarmWorker({ agentId: "team-lead", teamName: "t" })).toBe(false)
    })

    it("returns false when no teamName", () => {
      expect(isSwarmWorker({ agentId: "agent-abc", teamName: undefined })).toBe(false)
    })
  })
})
