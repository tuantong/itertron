import { describe, it, expect, beforeEach } from "vitest"
import { z } from "zod/v4"
import { ToolRegistry } from "../../src/tools/registry.js"
import { registerAllTools } from "../../src/tools/index.js"
import { adaptLegacyTool } from "../../src/tools/adaptLegacyTool.js"
import type { Tool, ToolContext, ToolResult } from "../../src/tools/types.js"
import type { PermissionResult } from "../../src/permissions/types.js"
import type { PermissionContext } from "../../src/permissions/engine.js"

// ──────────────────────────────────────────────
// Test helpers
// ──────────────────────────────────────────────

function makeTool(overrides: Partial<any> & { name: string }): Tool {
  const legacy = {
    description: `Test tool: ${overrides.name}`,
    inputSchema: z.object({ value: z.string().optional() }),
    maxResultSizeChars: 10_000,
    async execute(args: any): Promise<ToolResult> {
      return { data: { echo: args.value ?? "ok" } }
    },
    checkPermissions(): PermissionResult {
      return { behavior: "allow" }
    },
    isConcurrencySafe(): boolean { return true },
    isReadOnly(): boolean { return true },
    executionTarget(): "inline" { return "inline" },
    ...overrides,
  }
  return adaptLegacyTool(legacy)
}

function makeToolContext(partial?: Partial<ToolContext>): ToolContext {
  const registry = new ToolRegistry()
  return {
    sessionId: "test-session",
    directory: "/tmp",
    abortController: new AbortController(),
    tools: {
      get: (n: string) => registry.get(n),
      definitions: () => registry.definitions(),
      deferredNames: () => registry.deferredNames(),
    },
    permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
    messages: [],
    readFileState: new Map(),
    bus: { on() {}, off() {}, emit() {}, requestPermission: () => Promise.resolve("allow" as const) } as any,
    db: {} as any,
    storage: {} as any,
    ...partial,
  }
}

// ──────────────────────────────────────────────
// ToolRegistry basics
// ──────────────────────────────────────────────

describe("ToolRegistry", () => {
  let registry: ToolRegistry

  beforeEach(() => {
    registry = new ToolRegistry()
  })

  it("registers and retrieves an eager tool", () => {
    const tool = makeTool({ name: "Alpha" })
    registry.register(tool)

    expect(registry.get("Alpha")).toBe(tool)
    expect(registry.has("Alpha")).toBe(true)
  })

  it("returns undefined for unknown tools", () => {
    expect(registry.get("Nonexistent")).toBeUndefined()
    expect(registry.has("Nonexistent")).toBe(false)
  })

  it("includes eager tools in definitions()", () => {
    registry.register(makeTool({ name: "Eager1" }))
    registry.register(makeTool({ name: "Eager2" }))

    const defs = registry.definitions()
    const names = defs.map((d) => d.name)
    expect(names).toContain("Eager1")
    expect(names).toContain("Eager2")
  })

  it("each definition has name, description, and input_schema", () => {
    registry.register(makeTool({ name: "SchemaCheck" }))
    const def = registry.definitions().find((d) => d.name === "SchemaCheck")!
    expect(def).toBeDefined()
    expect(def.description).toBe("Test tool: SchemaCheck")
    expect(def.input_schema).toBeDefined()
    expect(typeof def.input_schema).toBe("object")
  })

  // ──────────────────────────────────────────────
  // Deferred tools
  // ──────────────────────────────────────────────

  it("deferred tools are NOT in definitions()", () => {
    registry.register(makeTool({ name: "DeferredTool", shouldDefer: true }))

    const defs = registry.definitions()
    const names = defs.map((d) => d.name)
    expect(names).not.toContain("DeferredTool")
  })

  it("deferred tools appear in deferredNames()", () => {
    registry.register(makeTool({ name: "DeferredA", shouldDefer: true }))
    registry.register(makeTool({ name: "DeferredB", shouldDefer: true }))

    const names = registry.deferredNames()
    expect(names).toContain("DeferredA")
    expect(names).toContain("DeferredB")
  })

  it("deferred tools are still accessible via get()", () => {
    const tool = makeTool({ name: "Deferred1", shouldDefer: true })
    registry.register(tool)
    expect(registry.get("Deferred1")).toBe(tool)
  })

  it("activate() moves a deferred tool into eager", () => {
    registry.register(makeTool({ name: "ToActivate", shouldDefer: true }))

    expect(registry.deferredNames()).toContain("ToActivate")
    expect(registry.definitions().map((d) => d.name)).not.toContain("ToActivate")

    const activated = registry.activate("ToActivate")
    expect(activated).toBe(true)

    expect(registry.deferredNames()).not.toContain("ToActivate")
    expect(registry.definitions().map((d) => d.name)).toContain("ToActivate")
  })

  it("activate() returns false for unknown tools", () => {
    expect(registry.activate("Ghost")).toBe(false)
  })

  it("activate() returns false for already-eager tools", () => {
    registry.register(makeTool({ name: "AlreadyEager" }))
    expect(registry.activate("AlreadyEager")).toBe(false)
  })

  // ──────────────────────────────────────────────
  // Aliases
  // ──────────────────────────────────────────────

  it("resolves aliases to the canonical tool", () => {
    const tool = makeTool({ name: "OriginalName", aliases: ["Alias1", "Alias2"] })
    registry.register(tool)

    expect(registry.get("Alias1")).toBe(tool)
    expect(registry.get("Alias2")).toBe(tool)
    expect(registry.has("Alias1")).toBe(true)
  })

  // ──────────────────────────────────────────────
  // Execute
  // ──────────────────────────────────────────────

  it("executes a tool and returns its result", async () => {
    registry.register(makeTool({ name: "Echo" }))
    const ctx = makeToolContext()
    const result = await registry.execute("Echo", { value: "hello" }, ctx)
    expect(result.data).toEqual({ echo: "hello" })
  })

  it("throws ToolExecutionError for unknown tool", async () => {
    const ctx = makeToolContext()
    await expect(registry.execute("Missing", {}, ctx)).rejects.toThrow('Unknown tool "Missing"')
  })

  it("truncates output exceeding maxResultSizeChars", async () => {
    const bigTool = makeTool({
      name: "BigOutput",
      maxResultSizeChars: 50,
      async execute(): Promise<ToolResult> {
        return { data: "A".repeat(200) }
      },
    })
    registry.register(bigTool)

    const ctx = makeToolContext()
    const result = await registry.execute("BigOutput", {}, ctx)
    const data = result.data as string
    expect(data.length).toBeLessThan(200)
    expect(data).toContain("[output truncated at 50 chars]")
  })

  it("does NOT truncate output within limits", async () => {
    const smallTool = makeTool({
      name: "SmallOutput",
      maxResultSizeChars: 10_000,
      async execute(): Promise<ToolResult> {
        return { data: { msg: "short" } }
      },
    })
    registry.register(smallTool)

    const ctx = makeToolContext()
    const result = await registry.execute("SmallOutput", {}, ctx)
    expect(result.data).toEqual({ msg: "short" })
  })
})

// ──────────────────────────────────────────────
// registerAllTools integration
// ──────────────────────────────────────────────

describe("registerAllTools", () => {
  it("returns a registry with all eager tools in definitions()", () => {
    const registry = registerAllTools()
    const names = registry.definitions().map((d) => d.name)

    // Spot-check core tools
    expect(names).toContain("Read")
    expect(names).toContain("Edit")
    expect(names).toContain("Bash")
    expect(names).toContain("ToolSearch")

    // Spot-check eager stubs
    expect(names).toContain("Write")
    expect(names).toContain("Glob")
    expect(names).toContain("Grep")
    expect(names).toContain("WebFetch")
    expect(names).toContain("WebSearch")
    expect(names).toContain("Agent")
    expect(names).toContain("Skill")
    expect(names).toContain("Memory")
    expect(names).toContain("AskUserQuestion")
    expect(names).toContain("EnterPlanMode")
    expect(names).toContain("ExitPlanMode")
    expect(names).toContain("TaskCreate")
    expect(names).toContain("TaskUpdate")
    expect(names).toContain("TaskGet")
    expect(names).toContain("TaskList")
    expect(names).toContain("TaskOutput")
    expect(names).toContain("TaskStop")
    expect(names).toContain("EnterWorktree")
    expect(names).toContain("ExitWorktree")
  })

  it("has deferred tools NOT in definitions but in deferredNames", () => {
    const registry = registerAllTools()
    const eagerNames = registry.definitions().map((d) => d.name)
    const deferred = registry.deferredNames()

    expect(deferred).toContain("NotebookEdit")
    expect(deferred).toContain("ListMcpResources")
    expect(deferred).toContain("ReadMcpResource")

    expect(eagerNames).not.toContain("NotebookEdit")
    expect(eagerNames).not.toContain("ListMcpResources")
    expect(eagerNames).not.toContain("ReadMcpResource")
  })

  it("deferred tools become eager after activate()", () => {
    const registry = registerAllTools()

    expect(registry.activate("NotebookEdit")).toBe(true)
    const names = registry.definitions().map((d) => d.name)
    expect(names).toContain("NotebookEdit")
    expect(registry.deferredNames()).not.toContain("NotebookEdit")
  })

  it("every definition has a valid JSON schema", () => {
    const registry = registerAllTools()
    for (const def of registry.definitions()) {
      expect(def.input_schema).toBeDefined()
      expect(typeof def.input_schema).toBe("object")
      // Should have type: "object" at the top level (or at least be a valid schema)
      expect(def.input_schema.type).toBe("object")
    }
  })
})
