import { describe, it, expect } from "vitest"
import { z } from "zod/v4"
import { ToolRegistry } from "./registry.js"
import { createTool } from "./createTool.js"
import type { ToolUseContext } from "./types.js"

const mockCtx = {} as ToolUseContext

function makeTestTool(name: string, opts?: { shouldDefer?: boolean; aliases?: string[] }) {
  return createTool({
    name,
    inputSchema: z.object({ value: z.string() }),
    maxResultSizeChars: 10_000,
    aliases: opts?.aliases,
    shouldDefer: opts?.shouldDefer,
    async call(input) {
      return { data: `${name}:${input.value}` }
    },
  })
}

describe("ToolRegistry", () => {
  it("registers and retrieves a tool by name", () => {
    const registry = new ToolRegistry()
    const tool = makeTestTool("Read")
    registry.register(tool)
    expect(registry.get("Read")).toBe(tool)
  })

  it("resolves aliases to canonical name", () => {
    const registry = new ToolRegistry()
    const tool = makeTestTool("Read", { aliases: ["cat", "view"] })
    registry.register(tool)
    expect(registry.get("cat")).toBe(tool)
    expect(registry.get("view")).toBe(tool)
  })

  it("has() returns true for registered tools and aliases", () => {
    const registry = new ToolRegistry()
    registry.register(makeTestTool("Read", { aliases: ["cat"] }))
    expect(registry.has("Read")).toBe(true)
    expect(registry.has("cat")).toBe(true)
    expect(registry.has("Unknown")).toBe(false)
  })

  it("definitions() returns only eager tools", () => {
    const registry = new ToolRegistry()
    registry.register(makeTestTool("Eager"))
    registry.register(makeTestTool("Lazy", { shouldDefer: true }))
    const defs = registry.definitions()
    expect(defs).toHaveLength(1)
    expect(defs[0].name).toBe("Eager")
  })

  it("deferredNames() returns deferred tool names", () => {
    const registry = new ToolRegistry()
    registry.register(makeTestTool("Eager"))
    registry.register(makeTestTool("Lazy", { shouldDefer: true }))
    expect(registry.deferredNames()).toEqual(["Lazy"])
  })

  it("activate() moves deferred to eager", () => {
    const registry = new ToolRegistry()
    registry.register(makeTestTool("Lazy", { shouldDefer: true }))
    expect(registry.definitions()).toHaveLength(0)
    expect(registry.activate("Lazy")).toBe(true)
    expect(registry.definitions()).toHaveLength(1)
    expect(registry.deferredNames()).toEqual([])
  })

  it("activate() returns false for unknown tools", () => {
    const registry = new ToolRegistry()
    expect(registry.activate("Missing")).toBe(false)
  })

  it("execute() calls tool.call() and returns result", async () => {
    const registry = new ToolRegistry()
    registry.register(makeTestTool("Echo"))
    const result = await registry.execute("Echo", { value: "hi" }, mockCtx)
    expect(result.data).toBe("Echo:hi")
  })

  it("execute() validates input via Zod schema", async () => {
    const registry = new ToolRegistry()
    registry.register(makeTestTool("Echo"))
    await expect(registry.execute("Echo", { value: 123 }, mockCtx)).rejects.toThrow()
  })

  it("execute() throws for unknown tool", async () => {
    const registry = new ToolRegistry()
    await expect(registry.execute("Missing", {}, mockCtx)).rejects.toThrow('Unknown tool "Missing"')
  })

  it("execute() truncates oversized output", async () => {
    const registry = new ToolRegistry()
    const tool = createTool({
      name: "Big",
      inputSchema: z.object({}),
      maxResultSizeChars: 50,
      async call() {
        return { data: "x".repeat(200) }
      },
    })
    registry.register(tool)
    const result = await registry.execute("Big", {}, mockCtx)
    expect(typeof result.data).toBe("string")
    expect((result.data as string).length).toBeLessThanOrEqual(120) // 50 chars + truncation notice
  })
})
