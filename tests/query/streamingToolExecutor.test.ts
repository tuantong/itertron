import { describe, it, expect } from "vitest"
import { StreamingToolExecutor } from "../../src/query/streamingToolExecutor.js"
import type { ToolContext } from "../../src/tools/types.js"
import type { PermissionContext } from "../../src/permissions/engine.js"

function createMockRegistry(results: Record<string, unknown>) {
  return {
    get: (name: string) => (results[name] !== undefined ? { name, isConcurrencySafe: () => false } : undefined),
    execute: async (name: string) => ({ data: results[name] ?? "unknown" }),
    definitions: () => [],
    deferredNames: () => [],
    has: () => true,
    register: () => {},
    activate: () => false,
  } as any
}

describe("StreamingToolExecutor", () => {
  it("queues tool calls and returns results", async () => {
    const registry = createMockRegistry({ Read: "file content here" })
    const permissions = { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] } as PermissionContext

    const executor = new StreamingToolExecutor(registry, {} as ToolContext, permissions)
    executor.addTool({ id: "t1", name: "Read", args: { file_path: "/tmp/x" } })
    executor.finalize()

    const results = []
    for await (const update of executor.results()) {
      results.push(update)
    }

    expect(results).toHaveLength(1)
    expect(results[0].toolUseId).toBe("t1")
    expect(results[0].message.content[0].content).toBe("file content here")
  })

  it("handles unknown tools gracefully", async () => {
    const registry = createMockRegistry({})
    const permissions = { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] } as PermissionContext

    const executor = new StreamingToolExecutor(registry, {} as ToolContext, permissions)
    executor.addTool({ id: "t2", name: "UnknownTool", args: {} })
    executor.finalize()

    const results = []
    for await (const update of executor.results()) {
      results.push(update)
    }

    expect(results).toHaveLength(1)
    expect(results[0].message.content[0].is_error).toBe(true)
  })

  it("runs concurrency-safe tools in parallel", async () => {
    let concurrentCount = 0
    let maxConcurrent = 0

    const registry = {
      get: () => ({ name: "test", isConcurrencySafe: () => true }),
      execute: async (name: string) => {
        concurrentCount++
        maxConcurrent = Math.max(maxConcurrent, concurrentCount)
        await new Promise((r) => setTimeout(r, 50))
        concurrentCount--
        return { data: `result-${name}` }
      },
      definitions: () => [],
      deferredNames: () => [],
    } as any

    const permissions = { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] } as PermissionContext

    const executor = new StreamingToolExecutor(registry, {} as ToolContext, permissions)
    executor.addTool({ id: "t1", name: "Read", args: {} })
    executor.addTool({ id: "t2", name: "Glob", args: {} })
    executor.finalize()

    const results = []
    for await (const update of executor.results()) {
      results.push(update)
    }

    expect(results).toHaveLength(2)
    expect(maxConcurrent).toBe(2)
  })
})
