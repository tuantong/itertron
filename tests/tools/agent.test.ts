import { describe, it, expect, beforeEach } from "vitest"
import { AgentTool } from "../../src/tools/agent.js"
import { AgentRegistry } from "../../src/agents/registry.js"
import { InProcessRunner } from "../../src/agents/backgroundRunner.js"
import { Bus } from "../../src/bus.js"
import type { Provider } from "../../src/providers/types.js"

function createMockProvider(text: string): Provider {
  return {
    id: "mock",
    name: "Mock",
    models: ["mock-model"],
    async *stream() {
      yield { type: "text-delta" as const, text }
      yield { type: "usage" as const, input: 50, output: 50 }
      yield { type: "done" as const, stopReason: "end_turn" }
    },
  }
}

function createMockProviderRegistry(provider: Provider) {
  return {
    resolve: () => provider,
    register: () => {},
    list: () => [],
  } as any
}

function createMockTools() {
  return {
    get: () => undefined,
    definitions: () => [],
    deferredNames: () => [],
    execute: async () => ({ data: "ok" }),
    has: () => false,
    register: () => {},
    activate: () => false,
  } as any
}

describe("AgentTool", () => {
  let registry: AgentRegistry
  let bus: Bus
  let provider: Provider

  beforeEach(() => {
    registry = new AgentRegistry()
    registry.registerBuiltins()
    bus = new Bus()
    provider = createMockProvider("Hello from agent!")
  })

  it("runs foreground agent and returns output", async () => {
    const ctx = {
      sessionId: "s1",
      directory: "/tmp",
      abortController: new AbortController(),
      tools: createMockTools(),
      toolRegistry: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      messages: [],
      readFileState: new Map(),
      mainLoopModel: "mock-model",
      bus,
      providers: createMockProviderRegistry(provider),
      agentRegistry: registry,
      backgroundRunner: new InProcessRunner(bus),
    } as any

    const result = await AgentTool.execute(
      { description: "Say hello", prompt: "Say hello" },
      ctx,
    )
    expect(result.data.output).toContain("Hello from agent!")
    expect(result.data.reason).toBe("completed")
  })

  it("runs background agent and returns handle", async () => {
    const ctx = {
      sessionId: "s1",
      directory: "/tmp",
      abortController: new AbortController(),
      tools: createMockTools(),
      toolRegistry: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      messages: [],
      readFileState: new Map(),
      mainLoopModel: "mock-model",
      bus,
      providers: createMockProviderRegistry(provider),
      agentRegistry: registry,
      backgroundRunner: new InProcessRunner(bus),
    } as any

    const result = await AgentTool.execute(
      { description: "Background task", prompt: "Do work", run_in_background: true },
      ctx,
    )
    expect(result.data.status).toBe("async_launched")
    expect(result.data.agentId).toBeTruthy()
    expect(result.data.outputFile).toContain(".jsonl")
  })

  it("resolves agent type from registry", async () => {
    const ctx = {
      sessionId: "s1",
      directory: "/tmp",
      abortController: new AbortController(),
      tools: createMockTools(),
      toolRegistry: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      messages: [],
      readFileState: new Map(),
      mainLoopModel: "mock-model",
      bus,
      providers: createMockProviderRegistry(provider),
      agentRegistry: registry,
      backgroundRunner: new InProcessRunner(bus),
    } as any

    const result = await AgentTool.execute(
      { description: "Explore code", prompt: "Find files", subagent_type: "explore" },
      ctx,
    )
    expect(result.data.reason).toBe("completed")
    expect(result.data.agentType).toBe("explore")
  })

  it("returns error when no provider available", async () => {
    const ctx = {
      sessionId: "s1",
      directory: "/tmp",
      abortController: new AbortController(),
      tools: createMockTools(),
      toolRegistry: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      messages: [],
      readFileState: new Map(),
      bus,
      mainLoopModel: "nonexistent-model",
      providers: { resolve: () => undefined } as any,
      agentRegistry: registry,
      backgroundRunner: new InProcessRunner(bus),
    } as any

    const result = await AgentTool.execute(
      { description: "Test", prompt: "Test" },
      ctx,
    )
    expect(result.data.error).toContain("No provider")
  })
})
