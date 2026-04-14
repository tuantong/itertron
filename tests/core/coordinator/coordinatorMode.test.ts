// tests/core/coordinator/coordinatorMode.test.ts
import { describe, it, expect } from "vitest"
import {
  isCoordinatorEnabled,
  matchSessionMode,
  getCoordinatorSystemPrompt,
  getCoordinatorUserContext,
  getWorkerToolNames,
  INTERNAL_WORKER_TOOLS,
} from "../../../src/core/coordinator/coordinatorMode.js"
import type { CoordinatorConfig, WorkerToolSet } from "../../../src/core/coordinator/types.js"

describe("coordinatorMode", () => {
  describe("isCoordinatorEnabled", () => {
    it("returns false when config has coordinatorMode: false", () => {
      expect(isCoordinatorEnabled({ coordinatorMode: false, swarmMode: false })).toBe(false)
    })

    it("returns true when config has coordinatorMode: true", () => {
      expect(isCoordinatorEnabled({ coordinatorMode: true, swarmMode: false })).toBe(true)
    })
  })

  describe("matchSessionMode", () => {
    it("returns undefined when no stored mode", () => {
      expect(matchSessionMode(undefined, true)).toBeUndefined()
    })

    it("returns undefined when modes match (both coordinator)", () => {
      expect(matchSessionMode("coordinator", true)).toBeUndefined()
    })

    it("returns undefined when modes match (both normal)", () => {
      expect(matchSessionMode("normal", false)).toBeUndefined()
    })

    it("returns switch-to-coordinator message when mismatched", () => {
      const result = matchSessionMode("coordinator", false)
      expect(result).toBe("Entered coordinator mode to match resumed session.")
    })

    it("returns exit-coordinator message when mismatched", () => {
      const result = matchSessionMode("normal", true)
      expect(result).toBe("Exited coordinator mode to match resumed session.")
    })
  })

  describe("getWorkerToolNames", () => {
    it("returns provided tools minus internal worker tools", () => {
      const allTools = ["Bash", "Read", "Edit", "TeamCreate", "TeamDelete", "SendMessage", "SyntheticOutput"]
      const result = getWorkerToolNames(allTools)
      expect(result).toContain("Bash")
      expect(result).toContain("Read")
      expect(result).toContain("Edit")
      expect(result).not.toContain("TeamCreate")
      expect(result).not.toContain("TeamDelete")
      expect(result).not.toContain("SendMessage")
      expect(result).not.toContain("SyntheticOutput")
    })

    it("returns sorted tool names", () => {
      const result = getWorkerToolNames(["Edit", "Bash", "Read"])
      expect(result).toEqual(["Bash", "Edit", "Read"])
    })
  })

  describe("INTERNAL_WORKER_TOOLS", () => {
    it("contains the four internal tools", () => {
      expect(INTERNAL_WORKER_TOOLS).toContain("TeamCreate")
      expect(INTERNAL_WORKER_TOOLS).toContain("TeamDelete")
      expect(INTERNAL_WORKER_TOOLS).toContain("SendMessage")
      expect(INTERNAL_WORKER_TOOLS).toContain("SyntheticOutput")
    })
  })

  describe("getCoordinatorSystemPrompt", () => {
    it("returns coordinator instructions when enabled", () => {
      const prompt = getCoordinatorSystemPrompt()
      expect(prompt).toContain("coordinator")
      expect(prompt).toContain("Agent")
      expect(prompt).toContain("SendMessage")
      expect(prompt).toContain("worker")
    })

    it("includes phases section", () => {
      const prompt = getCoordinatorSystemPrompt()
      expect(prompt).toContain("Research")
      expect(prompt).toContain("Implementation")
      expect(prompt).toContain("Verification")
    })
  })

  describe("getCoordinatorUserContext", () => {
    it("returns empty object when coordinator mode disabled", () => {
      const result = getCoordinatorUserContext({
        enabled: false,
        allToolNames: ["Bash"],
        mcpClients: [],
      })
      expect(result).toEqual({})
    })

    it("returns workerToolsContext when enabled", () => {
      const result = getCoordinatorUserContext({
        enabled: true,
        allToolNames: ["Bash", "Read", "Edit"],
        mcpClients: [],
      })
      expect(result.workerToolsContext).toBeDefined()
      expect(result.workerToolsContext).toContain("Bash")
      expect(result.workerToolsContext).toContain("Read")
    })

    it("includes MCP server names when present", () => {
      const result = getCoordinatorUserContext({
        enabled: true,
        allToolNames: ["Bash"],
        mcpClients: [{ name: "github" }, { name: "slack" }],
      })
      expect(result.workerToolsContext).toContain("github")
      expect(result.workerToolsContext).toContain("slack")
    })

    it("includes scratchpad info when provided", () => {
      const result = getCoordinatorUserContext({
        enabled: true,
        allToolNames: ["Bash"],
        mcpClients: [],
        scratchpadDir: "/tmp/scratch",
      })
      expect(result.workerToolsContext).toContain("/tmp/scratch")
      expect(result.workerToolsContext).toContain("Scratchpad")
    })
  })
})
