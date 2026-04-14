import { describe, it, expect, beforeEach } from "vitest"
import { createLocalDb } from "../../storage/db.js"
import { MemoryDb } from "../db.js"

describe("consolidation lock", () => {
  let db: ReturnType<typeof createLocalDb>
  let memDb: MemoryDb

  beforeEach(() => {
    db = createLocalDb(":memory:")
    memDb = new MemoryDb(db)
  })

  it("readLastConsolidatedAt returns 0 initially", async () => {
    expect(await memDb.readLastConsolidatedAt()).toBe(0)
  })

  it("acquire returns 0 (prior timestamp) on first acquire", async () => {
    const prior = await memDb.tryAcquireLock()
    expect(prior).toBe(0)
  })

  it("acquire sets lastConsolidatedAt to now", async () => {
    const before = Date.now()
    await memDb.tryAcquireLock()
    const ts = await memDb.readLastConsolidatedAt()
    expect(ts).toBeGreaterThanOrEqual(before)
  })

  it("acquire returns null when held by current PID", async () => {
    await memDb.tryAcquireLock()
    const result = await memDb.tryAcquireLock()
    expect(result).toBeNull()
  })

  it("rollback rewinds to prior timestamp", async () => {
    const prior = await memDb.tryAcquireLock()
    expect(prior).toBe(0)
    await memDb.rollbackLock(0)
    const ts = await memDb.readLastConsolidatedAt()
    expect(ts).toBe(0)
  })

  it("recordConsolidation stamps current time", async () => {
    const before = Date.now()
    await memDb.recordConsolidation()
    const ts = await memDb.readLastConsolidatedAt()
    expect(ts).toBeGreaterThanOrEqual(before)
  })
})
