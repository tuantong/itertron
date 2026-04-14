import { describe, it, expect, beforeEach } from "vitest"
import { TaskStore } from "../../src/tasks/store.js"

describe("TaskStore", () => {
  let store: TaskStore

  beforeEach(() => {
    store = new TaskStore()
  })

  describe("create", () => {
    it("assigns incrementing integer IDs per session", () => {
      const t1 = store.create("s1", { subject: "First", description: "desc" })
      const t2 = store.create("s1", { subject: "Second", description: "desc" })
      const t3 = store.create("s2", { subject: "Other session", description: "desc" })
      expect(t1.id).toBe("1")
      expect(t2.id).toBe("2")
      expect(t3.id).toBe("1")
    })

    it("sets initial fields", () => {
      const task = store.create("s1", { subject: "Test", description: "Do stuff" })
      expect(task.subject).toBe("Test")
      expect(task.description).toBe("Do stuff")
      expect(task.status).toBe("pending")
      expect(task.blocks).toEqual([])
      expect(task.blockedBy).toEqual([])
      expect(task.metadata).toEqual({})
      expect(task.createdAt).toBeTypeOf("number")
    })

    it("supports activeForm and metadata", () => {
      const task = store.create("s1", {
        subject: "Run tests",
        description: "desc",
        activeForm: "Running tests",
        metadata: { priority: "high" },
      })
      expect(task.activeForm).toBe("Running tests")
      expect(task.metadata).toEqual({ priority: "high" })
    })
  })

  describe("update", () => {
    it("updates status", () => {
      store.create("s1", { subject: "Task", description: "desc" })
      const updated = store.update("s1", "1", { status: "in_progress" })
      expect(updated.status).toBe("in_progress")
      expect(updated.updatedAt).toBeGreaterThanOrEqual(updated.createdAt)
    })

    it("updates subject and description", () => {
      store.create("s1", { subject: "Old", description: "old desc" })
      const updated = store.update("s1", "1", { subject: "New", description: "new desc" })
      expect(updated.subject).toBe("New")
      expect(updated.description).toBe("new desc")
    })

    it("sets owner", () => {
      store.create("s1", { subject: "Task", description: "desc" })
      const updated = store.update("s1", "1", { owner: "explore-agent" })
      expect(updated.owner).toBe("explore-agent")
    })

    it("merges metadata (null deletes key)", () => {
      store.create("s1", { subject: "Task", description: "desc", metadata: { a: 1, b: 2 } })
      const updated = store.update("s1", "1", { metadata: { b: null, c: 3 } })
      expect(updated.metadata).toEqual({ a: 1, c: 3 })
    })

    it("sets status to deleted", () => {
      store.create("s1", { subject: "Task", description: "desc" })
      store.update("s1", "1", { status: "deleted" })
      expect(store.get("s1", "1")).toBeUndefined()
    })
  })

  describe("dependencies", () => {
    it("addBlocks creates bidirectional relationship", () => {
      store.create("s1", { subject: "A", description: "desc" })
      store.create("s1", { subject: "B", description: "desc" })
      store.update("s1", "1", { addBlocks: ["2"] })

      const a = store.get("s1", "1")!
      const b = store.get("s1", "2")!
      expect(a.blocks).toContain("2")
      expect(b.blockedBy).toContain("1")
    })

    it("addBlockedBy creates bidirectional relationship", () => {
      store.create("s1", { subject: "A", description: "desc" })
      store.create("s1", { subject: "B", description: "desc" })
      store.update("s1", "2", { addBlockedBy: ["1"] })

      const a = store.get("s1", "1")!
      const b = store.get("s1", "2")!
      expect(a.blocks).toContain("2")
      expect(b.blockedBy).toContain("1")
    })

    it("rejects circular dependencies", () => {
      store.create("s1", { subject: "A", description: "desc" })
      store.create("s1", { subject: "B", description: "desc" })
      store.update("s1", "1", { addBlocks: ["2"] })
      expect(() => store.update("s1", "2", { addBlocks: ["1"] })).toThrow("circular")
    })
  })

  describe("list", () => {
    it("returns all non-deleted tasks for session", () => {
      store.create("s1", { subject: "A", description: "desc" })
      store.create("s1", { subject: "B", description: "desc" })
      store.create("s2", { subject: "C", description: "desc" })
      store.update("s1", "2", { status: "deleted" })
      const list = store.list("s1")
      expect(list).toHaveLength(1)
      expect(list[0].subject).toBe("A")
    })
  })

  describe("deleted IDs not reused", () => {
    it("next ID skips deleted IDs", () => {
      store.create("s1", { subject: "A", description: "desc" })
      store.update("s1", "1", { status: "deleted" })
      const t2 = store.create("s1", { subject: "B", description: "desc" })
      expect(t2.id).toBe("2")
    })
  })
})
