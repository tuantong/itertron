import { describe, it, expect } from "vitest"
import { sideQuery } from "./sideQuery.js"
import type { Provider, StreamEvent } from "../providers/types.js"

function makeMockProvider(response: string): Provider {
  return {
    id: "mock",
    name: "Mock",
    models: ["mock-model"],
    async *stream() {
      yield { type: "text-delta", text: response } as StreamEvent
      yield { type: "done", stopReason: "end_turn" } as StreamEvent
    },
  }
}

describe("sideQuery", () => {
  it("returns text from a single-turn call", async () => {
    const provider = makeMockProvider('{"selected_memories": ["m1"]}')
    const result = await sideQuery({
      provider,
      model: "mock-model",
      system: "You are a test.",
      messages: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      maxTokens: 256,
    })
    expect(result).toBe('{"selected_memories": ["m1"]}')
  })

  it("returns empty string when provider yields no text", async () => {
    const provider: Provider = {
      id: "mock",
      name: "Mock",
      models: ["mock-model"],
      async *stream() {
        yield { type: "done", stopReason: "end_turn" } as StreamEvent
      },
    }
    const result = await sideQuery({
      provider,
      model: "mock-model",
      system: "test",
      messages: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
      maxTokens: 256,
    })
    expect(result).toBe("")
  })
})
