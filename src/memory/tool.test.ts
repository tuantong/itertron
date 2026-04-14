import { describe, it, expect, beforeEach } from "vitest"
import { MemoryTool } from "./tool.js"
import { createLocalDb } from "../storage/db.js"

describe("MemoryTool", () => {
  let db: ReturnType<typeof createLocalDb>
  let ctx: any

  beforeEach(() => {
    db = createLocalDb(":memory:")
    ctx = { db } as any
  })

  it("rejects create with invalid type", async () => {
    const result = await MemoryTool.execute(
      { action: "create", name: "Test", type: "note", description: "desc", content: "body" },
      ctx,
    )
    expect(result.data).toHaveProperty("error")
    expect((result.data as any).error).toContain("user, feedback, project, reference")
  })

  it("accepts create with valid type", async () => {
    const result = await MemoryTool.execute(
      { action: "create", name: "Test", type: "user", description: "desc", content: "body" },
      ctx,
    )
    expect(result.data).toHaveProperty("created")
  })

  it("rejects update with invalid type", async () => {
    await db.createMemory({ id: "m1", name: "Test", type: "user", description: "desc", content: "body" })
    const result = await MemoryTool.execute(
      { action: "update", id: "m1", type: "invalid" },
      ctx,
    )
    expect(result.data).toHaveProperty("error")
    expect((result.data as any).error).toContain("user, feedback, project, reference")
  })

  it("lists all memories", async () => {
    await db.createMemory({ id: "m1", name: "Test", type: "user", description: "desc", content: "body" })
    const result = await MemoryTool.execute({ action: "list" }, ctx)
    expect((result.data as any).formatted).toContain("Test")
  })
})
