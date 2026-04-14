import { describe, it, expect, beforeEach } from "vitest"
import { createLocalDb } from "../storage/db.js"
import { MemoryDb } from "./db.js"
import { buildMemoryPrompt, formatMemoryEntries } from "./prompt.js"
import { selectRelevantMemories, formatManifest } from "./relevance.js"
import { parseMemoryType, MEMORY_TYPES } from "./types.js"
import type { Provider, StreamEvent } from "../providers/types.js"

describe("memory architecture integration", () => {
  let db: ReturnType<typeof createLocalDb>
  let memDb: MemoryDb

  beforeEach(() => {
    db = createLocalDb(":memory:")
    memDb = new MemoryDb(db)
  })

  it("full lifecycle: create, list, filter, format", async () => {
    await memDb.create({ id: "m1", name: "User Role", type: "user", description: "Senior TypeScript dev", content: "10 years experience" })
    await memDb.create({ id: "m2", name: "No Mocks", type: "feedback", description: "Don't mock DB in tests", content: "Use real DB.\n**Why:** Mock/prod divergence.\n**How to apply:** All integration tests." })
    await memDb.create({ id: "m3", name: "Merge Freeze", type: "project", description: "Freeze starts 2026-04-15", content: "Mobile release cut.\n**Why:** Release branch stability.\n**How to apply:** No non-critical merges after date." })
    await memDb.create({ id: "m4", name: "Linear Bugs", type: "reference", description: "Pipeline bugs in Linear INGEST", content: "Check there for pipeline context." })

    const all = await memDb.list()
    expect(all).toHaveLength(4)

    const manifest = await memDb.getMemoryManifest()
    expect(manifest).toHaveLength(4)
    expect(manifest[0]).not.toHaveProperty("content")

    const manifestText = formatManifest(manifest)
    expect(manifestText).toContain("m1 (User Role, user)")

    const formatted = formatMemoryEntries(all)
    expect(formatted).toContain("### User Role (id: m1)")
    expect(formatted).toContain("Type: feedback")

    const prompt = buildMemoryPrompt(all)
    expect(prompt).toContain("# auto memory")
    expect(prompt).toContain("## Types of memory")
    expect(prompt).toContain("## Current memories")
    expect(prompt).toContain("### User Role")
  })

  it("type validation rejects invalid types", () => {
    expect(parseMemoryType("note")).toBeUndefined()
    expect(parseMemoryType("user")).toBe("user")
  })

  it("consolidation lock lifecycle", async () => {
    expect(await memDb.readLastConsolidatedAt()).toBe(0)

    const prior = await memDb.tryAcquireLock()
    expect(prior).toBe(0)
    expect(await memDb.readLastConsolidatedAt()).toBeGreaterThan(0)

    expect(await memDb.tryAcquireLock()).toBeNull()

    await memDb.rollbackLock(0)
    expect(await memDb.readLastConsolidatedAt()).toBe(0)

    const prior2 = await memDb.tryAcquireLock()
    expect(prior2).toBe(0)
  })

  it("relevance filtering with mock provider", async () => {
    await memDb.create({ id: "m1", name: "Role", type: "user", description: "Dev", content: "body" })
    await memDb.create({ id: "m2", name: "Bug", type: "project", description: "Auth bug", content: "body" })

    const manifest = await memDb.getMemoryManifest()

    const provider: Provider = {
      id: "mock",
      name: "Mock",
      models: ["mock"],
      async *stream() {
        yield { type: "text-delta", text: '{"selected_memories": ["m2"]}' } as StreamEvent
        yield { type: "done", stopReason: "end_turn" } as StreamEvent
      },
    }

    const selected = await selectRelevantMemories({
      query: "fix the auth bug",
      manifest,
      provider,
      model: "mock",
    })

    expect(selected).toEqual(["m2"])
  })
})
