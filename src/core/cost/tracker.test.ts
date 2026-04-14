// src/core/cost/tracker.test.ts
import { describe, it, expect } from "vitest"
import { CostTracker } from "./tracker.js"

describe("CostTracker", () => {
  it("starts with zero state", () => {
    const tracker = new CostTracker()
    expect(tracker.getState().totalCostUSD).toBe(0)
    expect(tracker.getTotalCost()).toBe(0)
  })

  it("accumulates usage for a known model", () => {
    const tracker = new CostTracker()
    tracker.addUsage("claude-sonnet-4-6", {
      input_tokens: 1_000_000,
      output_tokens: 100_000,
    }, 500)

    const state = tracker.getState()
    // input: 1M * 3/1M = $3, output: 100k * 15/1M = $1.5 → $4.50
    expect(state.totalCostUSD).toBeCloseTo(4.5)
    expect(state.totalAPIDuration).toBe(500)
    expect(state.modelUsage["claude-sonnet-4-6"].inputTokens).toBe(1_000_000)
    expect(state.modelUsage["claude-sonnet-4-6"].outputTokens).toBe(100_000)
  })

  it("accumulates cache tokens", () => {
    const tracker = new CostTracker()
    tracker.addUsage("claude-sonnet-4-6", {
      input_tokens: 0,
      output_tokens: 0,
      cache_read_input_tokens: 1_000_000,
      cache_creation_input_tokens: 500_000,
    }, 100)

    const state = tracker.getState()
    // cacheRead: 1M * 0.3/1M = $0.30, cacheWrite: 500k * 3.75/1M = $1.875
    expect(state.totalCostUSD).toBeCloseTo(2.175)
    expect(state.modelUsage["claude-sonnet-4-6"].cacheReadInputTokens).toBe(1_000_000)
  })

  it("tracks tool duration separately", () => {
    const tracker = new CostTracker()
    tracker.addToolDuration(250)
    tracker.addToolDuration(150)
    expect(tracker.getState().totalToolDuration).toBe(400)
  })

  it("tracks lines changed", () => {
    const tracker = new CostTracker()
    tracker.addLinesChanged(50, 10)
    tracker.addLinesChanged(20, 5)
    expect(tracker.getState().totalLinesAdded).toBe(70)
    expect(tracker.getState().totalLinesRemoved).toBe(15)
  })

  it("formatCost() uses 4 decimals below $0.01", () => {
    const tracker = new CostTracker()
    expect(tracker.formatCost(0.0042)).toBe("$0.0042")
    expect(tracker.formatCost(1.23)).toBe("$1.23")
    expect(tracker.formatCost(0)).toBe("$0.0000")
  })

  it("handles unknown model gracefully (zero cost)", () => {
    const tracker = new CostTracker()
    tracker.addUsage("unknown-model-x", {
      input_tokens: 1_000_000,
      output_tokens: 500_000,
    }, 100)

    expect(tracker.getState().totalCostUSD).toBe(0)
    expect(tracker.getState().modelUsage["unknown-model-x"].inputTokens).toBe(1_000_000)
  })
})
