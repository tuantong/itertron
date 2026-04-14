import { describe, it, expect } from "vitest"
import { queryLoop } from "../../src/query/loop.js"
import type { Provider, StreamEvent } from "../../src/providers/types.js"

function createMockProvider(responses: Array<{ text?: string; stopReason: string; toolCalls?: Array<{ id: string; name: string; args: Record<string, unknown> }> }>): Provider {
  let callCount = 0
  return {
    id: "mock",
    name: "Mock",
    models: ["mock-model"],
    async *stream(options) {
      const response = responses[callCount] ?? responses[responses.length - 1]
      callCount++
      if (response.text) {
        yield { type: "text-delta", text: response.text }
      }
      if (response.toolCalls) {
        for (const tc of response.toolCalls) {
          yield { type: "tool-call", id: tc.id, name: tc.name, args: tc.args }
        }
      }
      yield { type: "usage", input: 100, output: 100 }
      yield { type: "done", stopReason: response.stopReason }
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

describe("queryLoop error recovery", () => {
  it("recovers from max_tokens by adding recovery message and retrying", async () => {
    const provider = createMockProvider([
      { text: "partial output...", stopReason: "max_tokens" },
      { text: "continued output", stopReason: "end_turn" },
    ])

    const events: StreamEvent[] = []
    const result = await queryLoop({
      provider,
      model: "mock-model",
      systemPrompt: "test",
      messages: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      tools: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      onEvent: (e) => events.push(e),
    })

    expect(result.reason).toBe("completed")
    const textEvents = events.filter((e) => e.type === "text-delta")
    expect(textEvents.length).toBeGreaterThanOrEqual(2)
  })

  it("stops after MAX_OUTPUT_TOKENS_RECOVERY_LIMIT attempts", async () => {
    const provider = createMockProvider([
      { text: "partial 1", stopReason: "max_tokens" },
      { text: "partial 2", stopReason: "max_tokens" },
      { text: "partial 3", stopReason: "max_tokens" },
      { text: "partial 4", stopReason: "max_tokens" },
      { text: "partial 5", stopReason: "max_tokens" },
    ])

    const result = await queryLoop({
      provider,
      model: "mock-model",
      systemPrompt: "test",
      messages: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      tools: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      onEvent: () => {},
    })

    expect(result.reason).toBe("completed")
  })

  it("escalates max tokens from 8k to 64k on first max_tokens hit", async () => {
    const maxTokensSeen: number[] = []
    const provider: Provider = {
      id: "mock",
      name: "Mock",
      models: ["mock-model"],
      async *stream(options) {
        maxTokensSeen.push(options.maxTokens ?? 8192)
        if (maxTokensSeen.length === 1) {
          yield { type: "text-delta", text: "partial" }
          yield { type: "usage", input: 100, output: 100 }
          yield { type: "done", stopReason: "max_tokens" }
        } else {
          yield { type: "text-delta", text: "complete" }
          yield { type: "usage", input: 100, output: 100 }
          yield { type: "done", stopReason: "end_turn" }
        }
      },
    }

    await queryLoop({
      provider,
      model: "mock-model",
      systemPrompt: "test",
      messages: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      tools: createMockTools(),
      permissions: { mode: "bypassPermissions", allowRules: [], denyRules: [], askRules: [] },
      onEvent: () => {},
    })

    expect(maxTokensSeen[0]).toBe(8192)
    expect(maxTokensSeen[1]).toBe(64000)
  })
})
