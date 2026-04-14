import { describe, it, expect } from "vitest"
import { z } from "zod/v4"
import { createTool } from "./createTool.js"
import { ToolRegistry } from "./registry.js"
import type { ToolUseContext } from "./types.js"

const mockCtx = {
  state: { getState: () => ({}), setState: () => {} },
  permissions: {},
  thinkingConfig: { enabled: false },
  mainLoopModel: "test-model",
} as unknown as ToolUseContext

describe("Tool system integration", () => {
  it("createTool → register → execute → render round-trip", async () => {
    const GreetTool = createTool({
      name: "Greet",
      inputSchema: z.object({ name: z.string() }),
      maxResultSizeChars: 10_000,
      async call(input) {
        return { data: { greeting: `Hello, ${input.name}!` } }
      },
      description() {
        return "Greets someone by name"
      },
      isReadOnly() {
        return true
      },
      isConcurrencySafe() {
        return true
      },
      renderToolResultMessage(output) {
        return { text: output.greeting, structured: { greeting: output.greeting } }
      },
      getActivityDescription(input) {
        return `Greeting ${input.name}`
      },
    })

    // Register
    const registry = new ToolRegistry()
    registry.register(GreetTool)

    // Definitions include description method output
    const defs = registry.definitions()
    expect(defs).toHaveLength(1)
    expect(defs[0].name).toBe("Greet")
    expect(defs[0].description).toBe("Greets someone by name")

    // Execute
    const result = await registry.execute("Greet", { name: "World" }, mockCtx)
    expect(result.data).toEqual({ greeting: "Hello, World!" })

    // Render
    const rendered = GreetTool.renderToolResultMessage(result.data as any)
    expect(rendered.text).toBe("Hello, World!")
    expect(rendered.structured).toEqual({ greeting: "Hello, World!" })

    // Activity
    expect(GreetTool.getActivityDescription({ name: "World" })).toBe("Greeting World")

    // Classification
    expect(GreetTool.isReadOnly({ name: "x" })).toBe(true)
    expect(GreetTool.isConcurrencySafe({ name: "x" })).toBe(true)
    expect(GreetTool.isDestructive({ name: "x" })).toBe(false)
  })

  it("legacy adapter + new registry work together", async () => {
    // Simulate what src/tools/index.ts does: adapt legacy tools into new registry
    const { adaptLegacyTool } = await import("../../tools/adaptLegacyTool.js")

    const legacyTool = {
      name: "LegacyRead",
      description: "Reads files the old way",
      inputSchema: z.object({ path: z.string() }),
      maxResultSizeChars: 50_000,
      async execute(args: { path: string }) {
        return { data: `content of ${args.path}` }
      },
      checkPermissions() {
        return { behavior: "allow" as const }
      },
      isConcurrencySafe() { return true },
      isReadOnly() { return true },
      executionTarget() { return "inline" as const },
    }

    const adapted = adaptLegacyTool(legacyTool as any)
    const registry = new ToolRegistry()
    registry.register(adapted)

    // call() delegates to execute()
    const result = await registry.execute("LegacyRead", { path: "/foo" }, mockCtx)
    expect(result.data).toBe("content of /foo")

    // description() returns string property
    expect(adapted.description()).toBe("Reads files the old way")

    // Default renders work
    expect(adapted.renderToolUseMessage({ path: "/foo" }).text).toContain("LegacyRead")
  })
})
