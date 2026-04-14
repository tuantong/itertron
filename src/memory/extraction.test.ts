import { describe, it, expect, beforeEach } from "vitest"
import { initExtractMemories, executeExtractMemories } from "./extraction.js"
import type { StreamMessage } from "../providers/types.js"
import type { StreamEvent } from "../providers/types.js"

function makeMessages(count: number): StreamMessage[] {
  const msgs: StreamMessage[] = []
  for (let i = 0; i < count; i++) {
    const role = i % 2 === 0 ? "user" : "assistant"
    msgs.push({
      role,
      content: [{ type: "text", text: `message ${i}` }],
    })
  }
  return msgs
}

function makeMockProvider(): any {
  return {
    id: "mock",
    name: "Mock",
    models: ["mock-medium"],
    async *stream() {
      yield { type: "text-delta", text: "No memories to save." } as StreamEvent
      yield { type: "done", stopReason: "end_turn" } as StreamEvent
    },
  }
}

describe("extraction", () => {
  beforeEach(() => {
    initExtractMemories()
  })

  it("executeExtractMemories is a no-op before init", async () => {
    const result = await executeExtractMemories(
      makeMessages(4),
      makeMessages(4)[3],
      { autoMemoryEnabled: true } as any,
      { resolve: () => makeMockProvider() } as any,
      undefined as any,
    )
    // Should not throw
  })
})
