import { describe, it, expect } from "vitest"
import { ProgressTracker } from "../../src/agents/progressTracker.js"

describe("ProgressTracker", () => {
  it("starts with zero counts", () => {
    const tracker = new ProgressTracker()
    const snapshot = tracker.snapshot()
    expect(snapshot.toolUseCount).toBe(0)
    expect(snapshot.tokenCount).toBe(0)
    expect(snapshot.turnCount).toBe(0)
    expect(snapshot.recentActivities).toEqual([])
  })

  it("records tool use", () => {
    const tracker = new ProgressTracker()
    tracker.recordToolUse("Read /tmp/file.txt")
    tracker.recordToolUse("Bash: git status")
    const snapshot = tracker.snapshot()
    expect(snapshot.toolUseCount).toBe(2)
    expect(snapshot.recentActivities).toEqual(["Read /tmp/file.txt", "Bash: git status"])
  })

  it("keeps only last 5 activities", () => {
    const tracker = new ProgressTracker()
    for (let i = 0; i < 8; i++) {
      tracker.recordToolUse(`Tool ${i}`)
    }
    const snapshot = tracker.snapshot()
    expect(snapshot.recentActivities).toHaveLength(5)
    expect(snapshot.recentActivities[0]).toBe("Tool 3")
    expect(snapshot.recentActivities[4]).toBe("Tool 7")
  })

  it("records token usage", () => {
    const tracker = new ProgressTracker()
    tracker.addTokens(100)
    tracker.addTokens(200)
    expect(tracker.snapshot().tokenCount).toBe(300)
  })

  it("increments turn count", () => {
    const tracker = new ProgressTracker()
    tracker.incrementTurn()
    tracker.incrementTurn()
    expect(tracker.snapshot().turnCount).toBe(2)
  })
})
