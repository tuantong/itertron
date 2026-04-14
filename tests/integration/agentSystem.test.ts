import { describe, it, expect } from "vitest"
import { AgentRegistry } from "../../src/agents/registry.js"
import { InProcessRunner } from "../../src/agents/backgroundRunner.js"
import { TaskStore } from "../../src/tasks/store.js"
import { Bus } from "../../src/bus.js"
import { AgentTool } from "../../src/tools/agent.js"
import { TaskCreateTool } from "../../src/tools/taskCreate.js"
import { TaskUpdateTool } from "../../src/tools/taskUpdate.js"
import { TaskListTool } from "../../src/tools/taskList.js"
import type { Provider } from "../../src/providers/types.js"

describe("agent system integration", () => {
  it("all modules work together end-to-end", async () => {
    const bus = new Bus()
    const registry = new AgentRegistry()
    registry.registerBuiltins()
    const runner = new InProcessRunner(bus)
    const taskStore = new TaskStore()

    const provider: Provider = {
      id: "mock",
      name: "Mock",
      models: ["mock-model"],
      async *stream() {
        yield { type: "text-delta" as const, text: "Agent output here" }
        yield { type: "usage" as const, input: 50, output: 50 }
        yield { type: "done" as const, stopReason: "end_turn" }
      },
    }

    const mockTools = {
      get: () => undefined,
      definitions: () => [],
      deferredNames: () => [],
      execute: async () => ({ data: "ok" }),
    }

    const ctx = {
      sessionId: "s1",
      directory: "/tmp",
      abortController: new AbortController(),
      tools: mockTools,
      toolRegistry: mockTools,
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      messages: [],
      readFileState: new Map(),
      mainLoopModel: "mock-model",
      bus,
      providers: { resolve: () => provider },
      agentRegistry: registry,
      backgroundRunner: runner,
      taskStore,
    } as any

    // Create tasks
    const t1 = await TaskCreateTool.execute(
      { subject: "Explore codebase", description: "Find relevant files" },
      ctx,
    )
    expect(t1.data.taskId).toBe("1")

    const t2 = await TaskCreateTool.execute(
      { subject: "Implement feature", description: "Write the code" },
      ctx,
    )
    expect(t2.data.taskId).toBe("2")

    // Set up dependency
    await TaskUpdateTool.execute(
      { taskId: "2", addBlockedBy: ["1"] },
      ctx,
    )

    // Run agent
    const agentResult = await AgentTool.execute(
      { description: "Explore code", prompt: "Find files", subagent_type: "explore" },
      ctx,
    )
    expect(agentResult.data.output).toContain("Agent output")
    expect(agentResult.data.agentType).toBe("explore")

    // Complete task 1
    await TaskUpdateTool.execute({ taskId: "1", status: "completed" }, ctx)

    // List tasks
    const listResult = await TaskListTool.execute({}, ctx)
    expect(listResult.data.tasks).toHaveLength(2)

    // Verify dependency
    const task2 = taskStore.get("s1", "2")!
    expect(task2.blockedBy).toContain("1")
  })

  it("background agent emits bus events", async () => {
    const bus = new Bus()
    const registry = new AgentRegistry()
    registry.registerBuiltins()
    const runner = new InProcessRunner(bus)

    const provider: Provider = {
      id: "mock",
      name: "Mock",
      models: ["mock-model"],
      async *stream() {
        yield { type: "text-delta" as const, text: "bg output" }
        yield { type: "usage" as const, input: 10, output: 10 }
        yield { type: "done" as const, stopReason: "end_turn" }
      },
    }

    const events: string[] = []
    bus.on("agent.started", () => events.push("started"))
    bus.on("agent.completed", () => events.push("completed"))

    const mockTools = {
      get: () => undefined,
      definitions: () => [],
      deferredNames: () => [],
      execute: async () => ({ data: "ok" }),
    }

    const ctx = {
      sessionId: "s1",
      directory: "/tmp",
      abortController: new AbortController(),
      tools: mockTools,
      toolRegistry: mockTools,
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      messages: [],
      readFileState: new Map(),
      mainLoopModel: "mock-model",
      bus,
      providers: { resolve: () => provider },
      agentRegistry: registry,
      backgroundRunner: runner,
    } as any

    const result = await AgentTool.execute(
      { description: "BG task", prompt: "Do work", run_in_background: true },
      ctx,
    )
    expect(result.data.status).toBe("async_launched")
    expect(events).toContain("started")

    // Wait for completion
    await new Promise((r) => setTimeout(r, 200))
    expect(events).toContain("completed")
  })
})
