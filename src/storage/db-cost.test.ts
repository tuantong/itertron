// src/storage/db-cost.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "node:fs"
import * as path from "node:path"
import * as os from "node:os"
import { createLocalDb, type Db } from "./db.js"

describe("Db cost methods", () => {
  let db: Db
  let dbPath: string

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `test-cost-${Date.now()}.db`)
    db = createLocalDb(dbPath)
  })

  afterEach(() => {
    db.close()
    try { fs.unlinkSync(dbPath) } catch {}
  })

  it("upsertSessionCost creates and updates cost record", async () => {
    await db.upsertSessionCost({
      sessionId: "s1",
      model: "claude-sonnet-4-6",
      inputTokens: 1000,
      outputTokens: 500,
      totalCostUsd: "0.0180",
    })

    const costs = await db.getSessionCosts("s1")
    expect(costs).toHaveLength(1)
    expect(costs[0].model).toBe("claude-sonnet-4-6")
    expect(costs[0].inputTokens).toBe(1000)

    // Update same session+model
    await db.upsertSessionCost({
      sessionId: "s1",
      model: "claude-sonnet-4-6",
      inputTokens: 2000,
      outputTokens: 1000,
      totalCostUsd: "0.0360",
    })

    const updated = await db.getSessionCosts("s1")
    expect(updated).toHaveLength(1)
    expect(updated[0].inputTokens).toBe(2000)
  })

  it("getSessionCosts returns empty for unknown session", async () => {
    const costs = await db.getSessionCosts("nonexistent")
    expect(costs).toEqual([])
  })
})
