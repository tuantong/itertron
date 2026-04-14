// src/core/cost/tracker-db.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "node:fs"
import * as path from "node:path"
import * as os from "node:os"
import { CostTracker } from "./tracker.js"
import { createLocalDb, type Db } from "../../storage/db.js"

describe("CostTracker DB persistence", () => {
  let db: Db
  let dbPath: string

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `test-cost-db-${Date.now()}.db`)
    db = createLocalDb(dbPath)
  })

  afterEach(() => {
    db.close()
    try { fs.unlinkSync(dbPath) } catch {}
  })

  it("save() persists cost state to DB, restore() loads it back", async () => {
    const tracker = new CostTracker()
    tracker.addUsage("claude-sonnet-4-6", {
      input_tokens: 50_000,
      output_tokens: 10_000,
    }, 200)
    tracker.addToolDuration(100)
    tracker.addLinesChanged(30, 5)

    await tracker.save(db, "session-1")

    // Create a fresh tracker and restore
    const restored = new CostTracker()
    await restored.restore(db, "session-1")

    const state = restored.getState()
    expect(state.modelUsage["claude-sonnet-4-6"].inputTokens).toBe(50_000)
    expect(state.modelUsage["claude-sonnet-4-6"].outputTokens).toBe(10_000)
    expect(state.totalCostUSD).toBeGreaterThan(0)
  })

  it("restore() with no saved data leaves tracker at zero", async () => {
    const tracker = new CostTracker()
    await tracker.restore(db, "nonexistent")
    expect(tracker.getTotalCost()).toBe(0)
  })
})
