import { describe, it, expect, beforeEach } from "vitest"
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

describe("InProcessRunner", () => {
  let runner: InProcessRunner
  let bus: Bus

  beforeEach(() => {
    bus = new Bus()
    runner = new InProcessRunner(bus)
  })

  it("starts a background agent and returns handle", async () => {
    const handle = await runner.start({
      agentId: "test-1",
      prompt: "Say hello",
      systemPrompt: "You are helpful.",
      model: "mock-model",
      provider: createMockProvider("Hello!"),
      tools: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      toolContext: { sessionId: "s1", directory: "/tmp" },
      bus,
    })
    expect(handle.agentId).toBe("test-1")
    expect(handle.outputFile).toContain("test-1")
  })

  it("tracks running agents", async () => {
    await runner.start({
      agentId: "test-2",
      prompt: "Do work",
      systemPrompt: "Work.",
      model: "mock-model",
      provider: createMockProvider("Working..."),
      tools: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      toolContext: { sessionId: "s1", directory: "/tmp" },
      bus,
    })
    const status = runner.getStatus("test-2")
    expect(status).toBeDefined()
    expect(["running", "completed"]).toContain(status!.status)
  })

  it("emits agent.started bus event", async () => {
    const events: any[] = []
    bus.on("agent.started", (e) => events.push(e))

    await runner.start({
      agentId: "test-3",
      prompt: "Hello",
      systemPrompt: "Be helpful.",
      model: "mock-model",
      provider: createMockProvider("Hi"),
      tools: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      toolContext: { sessionId: "s1", directory: "/tmp" },
      bus,
    })
    expect(events).toHaveLength(1)
    expect(events[0].data.agentId).toBe("test-3")
  })

  it("stop kills a running agent", async () => {
    const slowProvider: Provider = {
      id: "slow",
      name: "Slow",
      models: ["slow"],
      async *stream() {
        yield { type: "text-delta" as const, text: "start" }
        await new Promise((r) => setTimeout(r, 5000))
        yield { type: "done" as const, stopReason: "end_turn" }
      },
    }

    await runner.start({
      agentId: "test-4",
      prompt: "Slow task",
      systemPrompt: "Wait.",
      model: "slow",
      provider: slowProvider,
      tools: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      toolContext: { sessionId: "s1", directory: "/tmp" },
      bus,
    })

    await runner.stop("test-4")
    const status = runner.getStatus("test-4")
    expect(status!.status).toBe("killed")
  })

  it("listRunning returns all agents", async () => {
    await runner.start({
      agentId: "test-5",
      prompt: "A",
      systemPrompt: ".",
      model: "mock-model",
      provider: createMockProvider("ok"),
      tools: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      toolContext: { sessionId: "s1", directory: "/tmp" },
      bus,
    })
    const list = runner.listRunning()
    expect(list.length).toBeGreaterThanOrEqual(1)
  })
})
