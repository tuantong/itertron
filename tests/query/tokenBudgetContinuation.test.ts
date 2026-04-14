import { describe, it, expect } from "vitest"
import {
  createBudgetTracker,
  checkTokenBudget,
} from "../../src/query/tokenBudget.js"

describe("token budget continuation", () => {
  describe("createBudgetTracker", () => {
    it("creates a tracker with zero counts", () => {
      const tracker = createBudgetTracker()
      expect(tracker.continuationCount).toBe(0)
      expect(tracker.lastCheckpointTokens).toBe(0)
    })
  })

  describe("checkTokenBudget", () => {
    it("returns continue when under threshold", () => {
      const tracker = createBudgetTracker()
      const result = checkTokenBudget(tracker, 50_000, 500_000)
      expect(result.action).toBe("continue")
    })

    it("returns stop when at 90% of budget", () => {
      const tracker = createBudgetTracker()
      const result = checkTokenBudget(tracker, 450_000, 500_000)
      expect(result.action).toBe("stop")
    })

    it("detects diminishing returns after 3+ continuations with low delta", () => {
      const tracker = createBudgetTracker()
      tracker.continuationCount = 3
      tracker.lastCheckpointTokens = 49_700
      tracker.lastDeltaTokens = 200
      const result = checkTokenBudget(tracker, 50_000, 500_000)
      expect(result.action).toBe("stop")
      expect(result.reason).toBe("diminishing_returns")
    })

    it("continues when progress is being made", () => {
      const tracker = createBudgetTracker()
      tracker.continuationCount = 1
      tracker.lastCheckpointTokens = 30_000
      const result = checkTokenBudget(tracker, 50_000, 500_000)
      expect(result.action).toBe("continue")
    })
  })
})
