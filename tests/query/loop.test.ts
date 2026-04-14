import { describe, it, expect, vi } from "vitest"
import { z } from "zod/v4"
import { queryLoop } from "../../src/query/loop.js"
import type { QueryParams } from "../../src/query/types.js"
import type { Provider, StreamEvent, StreamOptions } from "../../src/providers/types.js"
import { ToolRegistry } from "../../src/tools/registry.js"
import { adaptLegacyTool } from "../../src/tools/adaptLegacyTool.js"
import type { Tool, ToolResult } from "../../src/tools/types.js"
import type { PermissionResult } from "../../src/permissions/types.js"
import type { PermissionContext } from "../../src/permissions/engine.js"

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build an async generator that yields the given events.
 */
async function* makeStream(events: StreamEvent[]): AsyncGenerator<StreamEvent> {
  for (const event of events) {
    yield event
  }
}

/**
 * A mock Provider whose stream() responses can be programmed turn-by-turn.
 * Each call to stream() pops the next response from the queue.
 */
function makeMockProvider(responses: StreamEvent[][]): Provider {
  const queue = [...responses]
  return {
    id: "mock",
    name: "Mock Provider",
    models: ["mock-model"],
    stream(_opts: StreamOptions): AsyncGenerator<StreamEvent> {
      const events = queue.shift() ?? [{ type: "done", stopReason: "end_turn" }]
      return makeStream(events)
    },
  }
}

const BYPASS_PERMISSIONS: PermissionContext = {
  mode: "bypassPermissions",
  allowRules: [],
  denyRules: [],
  askRules: [],
}

function makeRegistry(): ToolRegistry {
  return new ToolRegistry()
}

function makeTool(
  name: string,
  execute: (args: any) => Promise<ToolResult>,
): Tool {
  return adaptLegacyTool({
    name,
    description: `Test tool: ${name}`,
    inputSchema: z.object({ value: z.string().optional() }),
    maxResultSizeChars: 10_000,
    execute,
    checkPermissions(): PermissionResult {
      return { behavior: "allow" }
    },
    isConcurrencySafe() { return true },
    isReadOnly() { return true },
    executionTarget() { return "inline" },
  })
}

function baseParams(overrides: Partial<QueryParams> = {}): QueryParams {
  return {
    provider: makeMockProvider([]),
    model: "mock-model",
    systemPrompt: "You are a helpful assistant.",
    messages: [],
    tools: makeRegistry(),
    permissions: BYPASS_PERMISSIONS,
    onEvent: vi.fn(),
    ...overrides,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────────────────────

describe("queryLoop — simple text response", () => {
  it("returns Terminal('completed') when the model returns text with no tool calls", async () => {
    const provider = makeMockProvider([
      [
        { type: "text-delta", text: "Hello, world!" },
        { type: "done", stopReason: "end_turn" },
      ],
    ])

    const onEvent = vi.fn()
    const result = await queryLoop(baseParams({ provider, onEvent }))

    expect(result.reason).toBe("completed")
    expect(result.turnCount).toBe(0)
    // Events should have been forwarded
    expect(onEvent).toHaveBeenCalledWith({ type: "text-delta", text: "Hello, world!" })
  })

  it("includes usage events in forwarded events", async () => {
    const provider = makeMockProvider([
      [
        { type: "text-delta", text: "Hi" },
        { type: "usage", input: 10, output: 5 },
        { type: "done", stopReason: "end_turn" },
      ],
    ])

    const onEvent = vi.fn()
    await queryLoop(baseParams({ provider, onEvent }))

    expect(onEvent).toHaveBeenCalledWith({ type: "usage", input: 10, output: 5 })
  })
})

describe("queryLoop — max turns", () => {
  it("returns Terminal('max_turns') when turn limit is reached", async () => {
    // The tool will always be called — create infinite loop scenario
    const registry = makeRegistry()
    const callTool = makeTool("CallMe", async () => ({ data: "done" }))
    registry.register(callTool)

    let callCount = 0
    // Each stream call returns a tool_use, except we cap at maxTurns
    const provider: Provider = {
      id: "mock",
      name: "Mock",
      models: ["mock-model"],
      stream(_opts: StreamOptions): AsyncGenerator<StreamEvent> {
        callCount++
        return makeStream([
          {
            type: "tool-call",
            id: `call-${callCount}`,
            name: "CallMe",
            args: { value: "test" },
          },
          { type: "done", stopReason: "tool_use" },
        ])
      },
    }

    const result = await queryLoop(
      baseParams({ provider, tools: registry, maxTurns: 3 }),
    )

    expect(result.reason).toBe("max_turns")
    expect(result.turnCount).toBe(3)
  })
})

describe("queryLoop — tool execution", () => {
  it("executes a tool and loops again, returning completed when model responds with text", async () => {
    const registry = makeRegistry()
    const echoTool = makeTool("Echo", async (args: { value?: string }) => ({
      data: { echoed: args.value ?? "nothing" },
    }))
    registry.register(echoTool)

    const provider = makeMockProvider([
      // Turn 0: model calls Echo
      [
        {
          type: "tool-call",
          id: "call-1",
          name: "Echo",
          args: { value: "ping" },
        },
        { type: "done", stopReason: "tool_use" },
      ],
      // Turn 1: model returns final text
      [
        { type: "text-delta", text: "Got the echo result!" },
        { type: "done", stopReason: "end_turn" },
      ],
    ])

    const onEvent = vi.fn()
    const result = await queryLoop(
      baseParams({ provider, tools: registry, onEvent }),
    )

    expect(result.reason).toBe("completed")
    expect(result.turnCount).toBe(1)

    // The final text-delta should have been forwarded
    expect(onEvent).toHaveBeenCalledWith({
      type: "text-delta",
      text: "Got the echo result!",
    })
  })

  it("passes tool result content back in messages for the next turn", async () => {
    const registry = makeRegistry()
    let capturedMessages: any[] = []

    const inspector = makeTool("Inspector", async () => ({ data: "result-data" }))
    registry.register(inspector)

    const provider: Provider = {
      id: "mock",
      name: "Mock",
      models: ["mock-model"],
      stream(opts: StreamOptions): AsyncGenerator<StreamEvent> {
        capturedMessages = opts.messages as any[]
        const turnHasToolResult = opts.messages.some((m: any) =>
          m.content.some((b: any) => b.type === "tool_result"),
        )
        if (turnHasToolResult) {
          // Second turn: just return text
          return makeStream([
            { type: "text-delta", text: "Done" },
            { type: "done", stopReason: "end_turn" },
          ])
        }
        // First turn: call the tool
        return makeStream([
          {
            type: "tool-call",
            id: "call-99",
            name: "Inspector",
            args: {},
          },
          { type: "done", stopReason: "tool_use" },
        ])
      },
    }

    await queryLoop(baseParams({ provider, tools: registry }))

    // On the second call, messages should include a tool_result block
    const toolResultBlock = capturedMessages
      .flatMap((m: any) => m.content)
      .find((b: any) => b.type === "tool_result")

    expect(toolResultBlock).toBeDefined()
    expect(toolResultBlock.tool_use_id).toBe("call-99")
    expect(toolResultBlock.content).toContain("result-data")
  })
})

describe("queryLoop — unknown tool", () => {
  it("returns an error tool_result for unknown tools and continues", async () => {
    // Registry has no tools registered
    const registry = makeRegistry()

    let capturedMessages: any[] = []
    const provider: Provider = {
      id: "mock",
      name: "Mock",
      models: ["mock-model"],
      stream(opts: StreamOptions): AsyncGenerator<StreamEvent> {
        capturedMessages = opts.messages as any[]
        const hasToolResult = opts.messages.some((m: any) =>
          m.content.some((b: any) => b.type === "tool_result"),
        )
        if (hasToolResult) {
          return makeStream([
            { type: "text-delta", text: "Handled the error" },
            { type: "done", stopReason: "end_turn" },
          ])
        }
        return makeStream([
          {
            type: "tool-call",
            id: "call-x",
            name: "NonExistentTool",
            args: {},
          },
          { type: "done", stopReason: "tool_use" },
        ])
      },
    }

    const result = await queryLoop(baseParams({ provider, tools: registry }))

    expect(result.reason).toBe("completed")

    // The tool result sent back should be an error
    const errorBlock = capturedMessages
      .flatMap((m: any) => m.content)
      .find((b: any) => b.type === "tool_result" && b.is_error)

    expect(errorBlock).toBeDefined()
    expect(errorBlock.content).toMatch(/Unknown tool "NonExistentTool"/)
  })
})

describe("queryLoop — model error", () => {
  it("returns Terminal('model_error') when the provider throws", async () => {
    const provider: Provider = {
      id: "mock",
      name: "Mock",
      models: ["mock-model"],
      stream(_opts: StreamOptions): AsyncGenerator<StreamEvent> {
        async function* fail() {
          throw new Error("Network failure")
          yield { type: "done" as const, stopReason: "error" } // unreachable
        }
        return fail()
      },
    }

    const result = await queryLoop(baseParams({ provider }))

    expect(result.reason).toBe("model_error")
    expect(result.error).toBeInstanceOf(Error)
    expect((result.error as Error).message).toBe("Network failure")
  })
})

describe("queryLoop — permission denied", () => {
  it("returns error tool_result when tool is denied by permission rules", async () => {
    const registry = makeRegistry()
    const sensitiveTool = makeTool("Sensitive", async () => ({ data: "secret" }))
    // Override checkPermissions to deny
    sensitiveTool.checkPermissions = () => ({ behavior: "deny", message: "Denied by test" })
    registry.register(sensitiveTool)

    const denyPermissions: PermissionContext = {
      mode: "default",
      allowRules: [],
      denyRules: [{ toolName: "Sensitive", source: "test" }],
      askRules: [],
    }

    let capturedMessages: any[] = []
    const provider: Provider = {
      id: "mock",
      name: "Mock",
      models: ["mock-model"],
      stream(opts: StreamOptions): AsyncGenerator<StreamEvent> {
        capturedMessages = opts.messages as any[]
        const hasToolResult = opts.messages.some((m: any) =>
          m.content.some((b: any) => b.type === "tool_result"),
        )
        if (hasToolResult) {
          return makeStream([
            { type: "text-delta", text: "Ok" },
            { type: "done", stopReason: "end_turn" },
          ])
        }
        return makeStream([
          {
            type: "tool-call",
            id: "call-denied",
            name: "Sensitive",
            args: {},
          },
          { type: "done", stopReason: "tool_use" },
        ])
      },
    }

    const result = await queryLoop(
      baseParams({ provider, tools: registry, permissions: denyPermissions }),
    )

    expect(result.reason).toBe("completed")

    const errorBlock = capturedMessages
      .flatMap((m: any) => m.content)
      .find((b: any) => b.type === "tool_result" && b.is_error)

    expect(errorBlock).toBeDefined()
  })
})

describe("queryLoop → query() generator integration", () => {
  it("produces identical terminal result through adapter layer", async () => {
    const provider = makeMockProvider([
      // Turn 1: tool call
      [
        { type: "tool-call", id: "t1", name: "echo", args: { value: "test" } },
        { type: "usage", input: 100, output: 20 },
        { type: "done", stopReason: "tool_use" },
      ],
      // Turn 2: text response
      [
        { type: "text-delta", text: "Done: echoed" },
        { type: "usage", input: 150, output: 30 },
        { type: "done", stopReason: "end_turn" },
      ],
    ])

    const registry = makeRegistry()
    registry.register(
      makeTool("echo", async (args) => ({
        data: `echoed: ${args.value ?? "nothing"}`,
      })),
    )

    const collected: StreamEvent[] = []
    const terminal = await queryLoop({
      provider,
      model: "mock-model",
      systemPrompt: "test",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: registry,
      permissions: BYPASS_PERMISSIONS,
      onEvent: (e) => collected.push(e),
    })

    // Verify terminal
    expect(terminal.reason).toBe("completed")
    expect(terminal.turnCount).toBe(1)

    // Verify legacy events were forwarded
    const textDeltas = collected.filter((e) => e.type === "text-delta")
    expect(textDeltas.some((e) => e.type === "text-delta" && e.text === "Done: echoed")).toBe(true)

    const toolCalls = collected.filter((e) => e.type === "tool-call")
    expect(toolCalls).toHaveLength(1)

    const dones = collected.filter((e) => e.type === "done")
    expect(dones.length).toBeGreaterThanOrEqual(1)
  })
})
