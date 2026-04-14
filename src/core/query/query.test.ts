import { describe, it, expect, expectTypeOf } from "vitest"
import type {
  QueryEvent,
  QueryDeps,
  CoreQueryParams,
  QueryTransition,
} from "./types.js"
import { z } from "zod/v4"
import type { Tool, ToolResult } from "../../tools/types.js"

describe("QueryEvent types", () => {
  it("discriminates on type field", () => {
    const event: QueryEvent = {
      type: "text-delta",
      text: "hello",
    }
    if (event.type === "text-delta") {
      expectTypeOf(event.text).toBeString()
    }
  })

  it("includes all CC-aligned event variants", () => {
    const events: QueryEvent[] = [
      { type: "stream_request_start", turnCount: 0 },
      { type: "stream_request_end" },
      { type: "text-delta", text: "hi" },
      { type: "thinking-delta", text: "hmm" },
      { type: "tool-call", id: "t1", name: "Bash", args: { command: "ls" } },
      { type: "tool_execution_start", tools: [{ id: "t1", name: "Bash" }] },
      { type: "tool_progress", toolId: "t1", progress: "running" },
      { type: "tool_execution_end", results: [{ toolUseId: "t1", content: "ok" }] },
      {
        type: "usage",
        input: 100,
        output: 50,
        cacheRead: 0,
        cacheWrite: 0,
        model: "claude-sonnet-4-6",
      },
      { type: "done", stopReason: "end_turn" },
      { type: "error", error: new Error("test"), recoverable: true },
      {
        type: "message",
        message: { role: "assistant", content: [{ type: "text", text: "hi" }] },
      },
    ]
    expect(events).toHaveLength(12)
  })
})

describe("QueryDeps", () => {
  it("defines the dependency injection surface", () => {
    const deps: QueryDeps = {
      callModel: async function* () {},
      microcompact: (msgs) => msgs,
      autocompact: async (msgs) => msgs,
      snipHistory: (msgs) => ({ messages: msgs, snipped: false, messagesRemoved: 0, tokensFreed: 0 }),
      uuid: () => "test-uuid",
    }
    expect(deps.uuid()).toBe("test-uuid")
  })
})

describe("QueryTransition", () => {
  it("covers all transition types", () => {
    const transitions: QueryTransition[] = [
      { type: "next_turn" },
      { type: "reactive_compact_retry" },
      { type: "max_output_tokens_escalate" },
      { type: "max_output_tokens_recovery" },
      { type: "stop_hook_blocking" },
      { type: "collapse_drain_retry" },
      { type: "token_budget_continuation" },
    ]
    expect(transitions).toHaveLength(7)
  })
})

import { query } from "./query.js"
import type { StreamEvent, StreamMessage, StreamOptions } from "../../providers/types.js"
import { ToolRegistry } from "../../tools/registry.js"
import type { PermissionContext } from "../../permissions/engine.js"

// ── Test Helpers ───────────────────────────────────────────────────────────

async function* makeStream(events: StreamEvent[]): AsyncGenerator<StreamEvent> {
  for (const event of events) yield event
}

function makeDeps(responses: StreamEvent[][]): QueryDeps {
  const queue = [...responses]
  return {
    callModel: (_opts: StreamOptions) => {
      const events = queue.shift() ?? [{ type: "done" as const, stopReason: "end_turn" }]
      return makeStream(events)
    },
    microcompact: (msgs) => msgs,
    autocompact: async (msgs) => msgs,
    snipHistory: (msgs) => ({ messages: msgs, snipped: false, messagesRemoved: 0, tokensFreed: 0 }),
    uuid: () => "test-uuid",
  }
}

const BYPASS_PERMISSIONS: PermissionContext = {
  mode: "bypassPermissions",
  allowRules: [],
  denyRules: [],
  askRules: [],
}

function makeParams(overrides: Partial<CoreQueryParams> & { deps: QueryDeps }): CoreQueryParams {
  return {
    model: "mock-model",
    systemPrompt: "You are helpful.",
    messages: [{ role: "user", content: [{ type: "text", text: "Hello" }] }],
    tools: new ToolRegistry(),
    permissions: BYPASS_PERMISSIONS,
    ...overrides,
  }
}

async function collectEvents(gen: AsyncGenerator<QueryEvent, any>): Promise<{
  events: QueryEvent[]
  terminal: any
}> {
  const events: QueryEvent[] = []
  let result = await gen.next()
  while (!result.done) {
    events.push(result.value)
    result = await gen.next()
  }
  return { events, terminal: result.value }
}

function makeTool(name: string, execute: (args: any) => Promise<ToolResult>): Tool {
  const schema = z.object({ value: z.string().optional() })
  return {
    name,
    inputSchema: schema,
    maxResultSizeChars: 100_000,
    call: (_input, _ctx) => execute(_input),
    description: () => `Test tool: ${name}`,
    prompt: () => "",
    checkPermissions: () => ({ behavior: "allow" as const }),
    isConcurrencySafe: () => true,
    isReadOnly: () => true,
    isDestructive: () => false,
    isOpenWorld: () => false,
    toAutoClassifierInput: (input) => JSON.stringify(input),
    executionTarget: () => "inline" as const,
    renderToolUseMessage: (input) => ({ text: `[${name}] ${JSON.stringify(input)}` }),
    renderToolResultMessage: () => ({ text: `[${name}] completed` }),
    renderToolUseProgressMessage: () => ({ text: `[${name}] in progress...` }),
    renderToolUseRejectedMessage: () => ({ text: `[${name}] rejected` }),
    renderToolUseErrorMessage: (_input, error) => ({ text: `[${name}] error: ${error.message}` }),
    getActivityDescription: () => name,
    getToolUseSummary: () => "completed",
  }
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe("query() generator", () => {
  describe("single text-only turn", () => {
    it("yields stream_request_start, text-delta, usage, done, stream_request_end, message", async () => {
      const deps = makeDeps([
        [
          { type: "text-delta", text: "Hello!" },
          { type: "usage", input: 50, output: 10 },
          { type: "done", stopReason: "end_turn" },
        ],
      ])

      const { events, terminal } = await collectEvents(
        query(makeParams({ deps })),
      )

      // stream_request_start is first
      expect(events[0]).toEqual({ type: "stream_request_start", turnCount: 0 })

      // text-delta is forwarded
      const textDeltas = events.filter((e) => e.type === "text-delta")
      expect(textDeltas).toEqual([{ type: "text-delta", text: "Hello!" }])

      // usage includes model
      const usages = events.filter((e) => e.type === "usage")
      expect(usages).toEqual([
        { type: "usage", input: 50, output: 10, model: "mock-model" },
      ])

      // done event
      const dones = events.filter((e) => e.type === "done")
      expect(dones).toEqual([{ type: "done", stopReason: "end_turn" }])

      // stream_request_end
      expect(events.find((e) => e.type === "stream_request_end")).toBeTruthy()

      // message event with assembled assistant message
      const msgs = events.filter((e) => e.type === "message")
      expect(msgs).toHaveLength(1)
      expect((msgs[0] as any).message.role).toBe("assistant")
      expect((msgs[0] as any).message.content).toEqual([
        { type: "text", text: "Hello!" },
      ])

      // terminal
      expect(terminal.reason).toBe("completed")
      expect(terminal.turnCount).toBe(0)
    })
  })
})

describe("query() generator — multi-turn", () => {
  it("executes tools and continues to next turn", async () => {
    const deps = makeDeps([
      // Turn 1: model calls a tool
      [
        { type: "tool-call", id: "t1", name: "echo", args: { value: "hello" } },
        { type: "usage", input: 100, output: 20 },
        { type: "done", stopReason: "tool_use" },
      ],
      // Turn 2: model responds with text
      [
        { type: "text-delta", text: "The tool said: echoed" },
        { type: "usage", input: 150, output: 30 },
        { type: "done", stopReason: "end_turn" },
      ],
    ])

    const registry = new ToolRegistry()
    const echoTool = makeTool("echo", async (args) => ({
      data: `echoed: ${args.value ?? "nothing"}`,
    }))
    registry.register(echoTool)

    const { events, terminal } = await collectEvents(
      query(makeParams({ deps, tools: registry })),
    )

    // Should have two stream_request_start events (one per turn)
    const starts = events.filter((e) => e.type === "stream_request_start")
    expect(starts).toHaveLength(2)
    expect(starts[0]).toEqual({ type: "stream_request_start", turnCount: 0 })
    expect(starts[1]).toEqual({ type: "stream_request_start", turnCount: 1 })

    // tool_execution_start and tool_execution_end
    const execStarts = events.filter((e) => e.type === "tool_execution_start")
    expect(execStarts).toHaveLength(1)
    expect((execStarts[0] as any).tools).toEqual([{ id: "t1", name: "echo" }])

    const execEnds = events.filter((e) => e.type === "tool_execution_end")
    expect(execEnds).toHaveLength(1)
    expect((execEnds[0] as any).results[0].toolUseId).toBe("t1")

    // Terminal
    expect(terminal.reason).toBe("completed")
    expect(terminal.turnCount).toBe(1)
  })

  it("respects maxTurns limit", async () => {
    // Every turn returns a tool call, forcing continuation
    const toolResponses: StreamEvent[][] = Array.from({ length: 5 }, () => [
      { type: "tool-call" as const, id: "t1", name: "echo", args: { value: "x" } },
      { type: "usage" as const, input: 10, output: 5 },
      { type: "done" as const, stopReason: "tool_use" },
    ])
    const deps = makeDeps(toolResponses)

    const registry = new ToolRegistry()
    registry.register(makeTool("echo", async () => ({ data: "ok" })))

    const { terminal } = await collectEvents(
      query(makeParams({ deps, tools: registry, maxTurns: 3 })),
    )

    expect(terminal.reason).toBe("max_turns")
    expect(terminal.turnCount).toBe(3)
  })
})

describe("query() generator — error recovery", () => {
  it("escalates max output tokens from 8k to 64k on max_tokens stop", async () => {
    const callModelArgs: StreamOptions[] = []
    const deps: QueryDeps = {
      callModel: (opts) => {
        callModelArgs.push(opts)
        if (callModelArgs.length === 1) {
          return makeStream([
            { type: "text-delta", text: "partial..." },
            { type: "usage", input: 50, output: 8192 },
            { type: "done", stopReason: "max_tokens" },
          ])
        }
        return makeStream([
          { type: "text-delta", text: "full response" },
          { type: "usage", input: 100, output: 200 },
          { type: "done", stopReason: "end_turn" },
        ])
      },
      microcompact: (msgs) => msgs,
      autocompact: async (msgs) => msgs,
      snipHistory: (msgs) => ({ messages: msgs, snipped: false, messagesRemoved: 0, tokensFreed: 0 }),
      uuid: () => "test-uuid",
    }

    const { events, terminal } = await collectEvents(
      query(makeParams({ deps })),
    )

    expect(callModelArgs).toHaveLength(2)
    expect(callModelArgs[1].maxTokens).toBe(64_000)
    expect(terminal.reason).toBe("completed")
  })

  it("uses multi-turn recovery after escalation fails", async () => {
    let callCount = 0
    const deps: QueryDeps = {
      callModel: (_opts) => {
        callCount++
        return makeStream([
          { type: "text-delta", text: `attempt ${callCount}` },
          { type: "usage", input: 50, output: 100 },
          { type: "done", stopReason: "max_tokens" },
        ])
      },
      microcompact: (msgs) => msgs,
      autocompact: async (msgs) => msgs,
      snipHistory: (msgs) => ({ messages: msgs, snipped: false, messagesRemoved: 0, tokensFreed: 0 }),
      uuid: () => "test-uuid",
    }

    const { terminal } = await collectEvents(
      query(makeParams({ deps })),
    )

    // 1 original + 1 escalation + 3 recovery = 5 calls
    expect(callCount).toBe(5)
    expect(terminal.reason).toBe("completed")
  })

  it("returns model_error on stream exception", async () => {
    const deps: QueryDeps = {
      callModel: async function* () {
        yield { type: "text-delta" as const, text: "start" }
        throw new Error("API connection lost")
      },
      microcompact: (msgs) => msgs,
      autocompact: async (msgs) => msgs,
      snipHistory: (msgs) => ({ messages: msgs, snipped: false, messagesRemoved: 0, tokensFreed: 0 }),
      uuid: () => "test-uuid",
    }

    const { events, terminal } = await collectEvents(
      query(makeParams({ deps })),
    )

    const errors = events.filter((e) => e.type === "error")
    expect(errors).toHaveLength(1)
    expect((errors[0] as any).error.message).toBe("API connection lost")
    expect((errors[0] as any).recoverable).toBe(false)

    expect(terminal.reason).toBe("model_error")
  })
})

describe("query() generator — compaction", () => {
  it("calls microcompact on every turn", async () => {
    let microcompactCalls = 0
    const deps: QueryDeps = {
      callModel: () =>
        makeStream([
          { type: "text-delta", text: "hi" },
          { type: "usage", input: 10, output: 5 },
          { type: "done", stopReason: "end_turn" },
        ]),
      microcompact: (msgs) => {
        microcompactCalls++
        return msgs
      },
      autocompact: async (msgs) => msgs,
      snipHistory: (msgs) => ({ messages: msgs, snipped: false, messagesRemoved: 0, tokensFreed: 0 }),
      uuid: () => "test-uuid",
    }

    await collectEvents(query(makeParams({ deps })))
    expect(microcompactCalls).toBe(1)
  })

  it("calls autocompact via deps when reactive compaction is needed", async () => {
    let autocompactCalled = false
    const bigText = "x".repeat(1_000_000)
    const bigMessages: StreamMessage[] = [
      { role: "user", content: [{ type: "text", text: bigText }] },
    ]

    const deps: QueryDeps = {
      callModel: () =>
        makeStream([
          { type: "text-delta", text: "ok" },
          { type: "usage", input: 10, output: 5 },
          { type: "done", stopReason: "end_turn" },
        ]),
      microcompact: (msgs) => msgs,
      autocompact: async (_msgs) => {
        autocompactCalled = true
        return [{ role: "user" as const, content: [{ type: "text" as const, text: "compacted" }] }]
      },
      snipHistory: (msgs) => ({ messages: msgs, snipped: false, messagesRemoved: 0, tokensFreed: 0 }),
      uuid: () => "test-uuid",
    }

    const { terminal } = await collectEvents(
      query(makeParams({ deps, messages: bigMessages })),
    )

    expect(autocompactCalled).toBe(true)
    expect(terminal.reason).toBe("completed")
  })

  it("returns blocking_limit when reactive compaction fails", async () => {
    const bigText = "x".repeat(1_000_000)
    const bigMessages: StreamMessage[] = [
      { role: "user", content: [{ type: "text", text: bigText }] },
    ]

    const deps: QueryDeps = {
      callModel: () => makeStream([{ type: "done", stopReason: "end_turn" }]),
      microcompact: (msgs) => msgs,
      autocompact: async () => {
        throw new Error("compaction failed")
      },
      snipHistory: (msgs) => ({ messages: msgs, snipped: false, messagesRemoved: 0, tokensFreed: 0 }),
      uuid: () => "test-uuid",
    }

    const { events, terminal } = await collectEvents(
      query(makeParams({ deps, messages: bigMessages })),
    )

    expect(terminal.reason).toBe("blocking_limit")
    const errors = events.filter((e) => e.type === "error")
    expect(errors).toHaveLength(1)
    expect((errors[0] as any).recoverable).toBe(false)
  })
})

describe("query() generator — stop hooks", () => {
  it("returns stop_hook_prevented when hook blocks", async () => {
    const deps = makeDeps([
      [
        { type: "text-delta", text: "response" },
        { type: "usage", input: 10, output: 5 },
        { type: "done", stopReason: "end_turn" },
      ],
    ])

    const blockingHook = {
      name: "test-blocker",
      execute: async () => ({ preventContinuation: true }),
    }

    const { terminal } = await collectEvents(
      query(makeParams({ deps, stopHooks: [blockingHook] })),
    )

    expect(terminal.reason).toBe("stop_hook_prevented")
  })

  it("continues with blocking errors from stop hook", async () => {
    const deps = makeDeps([
      [
        { type: "text-delta", text: "first" },
        { type: "usage", input: 10, output: 5 },
        { type: "done", stopReason: "end_turn" },
      ],
      [
        { type: "text-delta", text: "fixed" },
        { type: "usage", input: 20, output: 10 },
        { type: "done", stopReason: "end_turn" },
      ],
    ])

    let hookCallCount = 0
    const errorHook = {
      name: "test-error",
      execute: async () => {
        hookCallCount++
        if (hookCallCount === 1) {
          return {
            blockingErrors: [
              {
                role: "user" as const,
                content: [{ type: "text" as const, text: "Please fix the issue" }],
              },
            ],
          }
        }
        return {}
      },
    }

    const { events, terminal } = await collectEvents(
      query(makeParams({ deps, stopHooks: [errorHook] })),
    )

    const starts = events.filter((e) => e.type === "stream_request_start")
    expect(starts).toHaveLength(2)
    expect(terminal.reason).toBe("completed")
  })
})
