import { describe, it, expect, beforeEach } from "vitest"
import { createLocalDb } from "../storage/db.js"
import { MemoryDb } from "./db.js"

describe("MemoryDb", () => {
  let db: ReturnType<typeof createLocalDb>
  let memDb: MemoryDb

  beforeEach(() => {
    db = createLocalDb(":memory:")
    memDb = new MemoryDb(db)
  })

  describe("consolidation state", () => {
    it("readLastConsolidatedAt returns 0 when no row exists", async () => {
      expect(await memDb.readLastConsolidatedAt()).toBe(0)
    })

    it("tryAcquireLock writes state and returns prior timestamp", async () => {
      const prior = await memDb.tryAcquireLock()
      expect(prior).toBe(0)
      const ts = await memDb.readLastConsolidatedAt()
      expect(ts).toBeGreaterThan(0)
    })

    it("tryAcquireLock returns null when held by live PID", async () => {
      await memDb.tryAcquireLock()
      const result = await memDb.tryAcquireLock()
      expect(result).toBeNull()
    })

    it("rollbackLock rewinds timestamp", async () => {
      const prior = await memDb.tryAcquireLock()
      expect(prior).toBe(0)
      await memDb.rollbackLock(0)
      expect(await memDb.readLastConsolidatedAt()).toBe(0)
    })

    it("recordConsolidation stamps the lock", async () => {
      await memDb.recordConsolidation()
      const ts = await memDb.readLastConsolidatedAt()
      expect(ts).toBeGreaterThan(0)
    })
  })

  describe("listSessionsSince", () => {
    it("returns empty array when no sessions", async () => {
      const result = await memDb.listSessionsSince(0, "current")
      expect(result).toEqual([])
    })
  })

  describe("memory manifest", () => {
    it("returns id, name, type, description for all memories", async () => {
      await db.createMemory({ id: "m1", name: "Test", type: "user", description: "desc", content: "body" })
      const manifest = await memDb.getMemoryManifest()
      expect(manifest).toHaveLength(1)
      expect(manifest[0]).toEqual({ id: "m1", name: "Test", type: "user", description: "desc" })
    })
  })
})
