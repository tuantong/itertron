import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { describe, it, expect, beforeAll } from "vitest"
import { createCoreServices } from "../../src/core.js"
import { queryLoop } from "../../src/query/loop.js"
import type { StreamEvent, Provider } from "../../src/providers/types.js"

// Ensure the itertron config directory exists so createCoreServices can open its DB
beforeAll(() => {
  const dir = path.join(os.homedir(), ".config", "itertron")
  fs.mkdirSync(dir, { recursive: true })
})

function mockProvider(): Provider {
  return {
    id: "mock", name: "Mock", models: ["mock"],
    async *stream(opts) {
      yield { type: "text-delta" as const, text: "Hello from Itertron!" }
      yield { type: "usage" as const, input: 100, output: 50 }
      yield { type: "done" as const, stopReason: "end_turn" }
    },
  }
}

describe("End-to-end integration", () => {
  it("createCoreServices returns valid services", async () => {
    const services = await createCoreServices({
      provider: {
        anthropic: { apiKey: "" },
        openai: { apiKey: "" },
        openrouter: { apiKey: "" },
        gemini: { apiKey: "" },
        local: { baseURL: "" },
      },
    })

    // tools registry should have tools registered
    expect(services.tools.definitions().length).toBeGreaterThan(0)

    // permissions should be defined
    expect(services.permissions).toBeDefined()
  })

  it("queryLoop with mock provider returns Terminal with reason 'completed'", async () => {
    const services = await createCoreServices({
      provider: {
        anthropic: { apiKey: "" },
        openai: { apiKey: "" },
        openrouter: { apiKey: "" },
        gemini: { apiKey: "" },
        local: { baseURL: "" },
      },
    })

    const provider = mockProvider()
    const emittedEvents: StreamEvent[] = []

    const terminal = await queryLoop({
      provider,
      model: "mock",
      systemPrompt: "You are a helpful assistant.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hello!" }] }],
      tools: services.tools,
      permissions: services.permissions,
      onEvent: (event) => emittedEvents.push(event),
    })

    // Should complete successfully
    expect(terminal.reason).toBe("completed")

    // At least one text-delta event should have been emitted
    const textDeltas = emittedEvents.filter((e) => e.type === "text-delta")
    expect(textDeltas.length).toBeGreaterThan(0)
  })
})
