import { describe, it, expect } from "vitest"
import {
  createBudgetTracker,
  updateBudgetTracker,
  BLOCKING_LIMIT_BUFFER,
  WARNING_BUFFER,
  AUTOCOMPACT_BUFFER,
  DIMINISHING_DELTA_THRESHOLD,
  DIMINISHING_CONSECUTIVE_THRESHOLD,
} from "./budgetTracker.js"

describe("createBudgetTracker", () => {
  it("initializes with zero tokens and empty deltas", () => {
    const tracker = createBudgetTracker(200_000)
    expect(tracker.contextWindow).toBe(200_000)
    expect(tracker.estimatedTokens).toBe(0)
    expect(tracker.recentDeltas).toEqual([])
    expect(tracker.consecutiveLowDeltas).toBe(0)
    expect(tracker.isAtBlockingLimit).toBe(false)
    expect(tracker.isAtWarningLimit).toBe(false)
    expect(tracker.shouldAutoCompact).toBe(false)
    expect(tracker.shouldStopForDiminishingReturns).toBe(false)
  })
})

describe("updateBudgetTracker", () => {
  it("computes limits from estimated tokens", () => {
    const tracker = createBudgetTracker(200_000)
    const updated = updateBudgetTracker(tracker, 185_000)
    expect(updated.estimatedTokens).toBe(185_000)
    expect(updated.isAtWarningLimit).toBe(true)
    expect(updated.shouldAutoCompact).toBe(false)
    expect(updated.isAtBlockingLimit).toBe(false)
  })

  it("triggers shouldAutoCompact at contextWindow - 13k", () => {
    const tracker = createBudgetTracker(200_000)
    const updated = updateBudgetTracker(tracker, 188_000)
    expect(updated.shouldAutoCompact).toBe(true)
    expect(updated.isAtBlockingLimit).toBe(false)
  })

  it("triggers isAtBlockingLimit at contextWindow - 3k", () => {
    const tracker = createBudgetTracker(200_000)
    const updated = updateBudgetTracker(tracker, 198_000)
    expect(updated.isAtBlockingLimit).toBe(true)
    expect(updated.shouldAutoCompact).toBe(true)
    expect(updated.isAtWarningLimit).toBe(true)
  })

  it("tracks deltas between updates", () => {
    let tracker = createBudgetTracker(200_000)
    tracker = updateBudgetTracker(tracker, 10_000)
    expect(tracker.recentDeltas).toEqual([10_000])
    tracker = updateBudgetTracker(tracker, 12_000)
    expect(tracker.recentDeltas).toEqual([10_000, 2_000])
    tracker = updateBudgetTracker(tracker, 12_500)
    expect(tracker.recentDeltas).toEqual([10_000, 2_000, 500])
  })

  it("detects diminishing returns after 3+ consecutive low deltas", () => {
    let tracker = createBudgetTracker(200_000)
    tracker = updateBudgetTracker(tracker, 10_000)
    expect(tracker.shouldStopForDiminishingReturns).toBe(false)
    tracker = updateBudgetTracker(tracker, 10_400)
    expect(tracker.consecutiveLowDeltas).toBe(1)
    tracker = updateBudgetTracker(tracker, 10_700)
    expect(tracker.consecutiveLowDeltas).toBe(2)
    tracker = updateBudgetTracker(tracker, 10_900)
    expect(tracker.consecutiveLowDeltas).toBe(3)
    expect(tracker.shouldStopForDiminishingReturns).toBe(true)
  })

  it("resets consecutive low deltas on a high delta", () => {
    let tracker = createBudgetTracker(200_000)
    tracker = updateBudgetTracker(tracker, 10_000)
    tracker = updateBudgetTracker(tracker, 10_300)
    tracker = updateBudgetTracker(tracker, 10_500)
    expect(tracker.consecutiveLowDeltas).toBe(2)
    tracker = updateBudgetTracker(tracker, 12_000)
    expect(tracker.consecutiveLowDeltas).toBe(0)
    expect(tracker.shouldStopForDiminishingReturns).toBe(false)
  })

  it("caps recentDeltas to last 10 entries", () => {
    let tracker = createBudgetTracker(200_000)
    for (let i = 1; i <= 15; i++) {
      tracker = updateBudgetTracker(tracker, i * 1000)
    }
    expect(tracker.recentDeltas).toHaveLength(10)
    expect(tracker.recentDeltas[0]).toBe(1000)
  })
})

describe("constants", () => {
  it("exports CC-aligned buffer constants", () => {
    expect(BLOCKING_LIMIT_BUFFER).toBe(3_000)
    expect(WARNING_BUFFER).toBe(20_000)
    expect(AUTOCOMPACT_BUFFER).toBe(13_000)
    expect(DIMINISHING_DELTA_THRESHOLD).toBe(500)
    expect(DIMINISHING_CONSECUTIVE_THRESHOLD).toBe(3)
  })
})
