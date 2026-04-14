import { describe, it, expect } from "vitest"
import { executeStopHooks } from "../../src/query/stopHooks.js"
import type { StopHook } from "../../src/query/stopHooks.js"
import type { StreamMessage } from "../../src/providers/types.js"

describe("executeStopHooks", () => {
  const messages: StreamMessage[] = [
    { role: "user", content: [{ type: "text", text: "hello" }] },
  ]
  const assistant: StreamMessage = {
    role: "assistant",
    content: [{ type: "text", text: "world" }],
  }

  it("returns allow when no hooks", async () => {
    const result = await executeStopHooks([], messages, assistant)
    expect(result.preventContinuation).toBe(false)
    expect(result.blockingErrors).toHaveLength(0)
  })

  it("returns preventContinuation when hook says so", async () => {
    const hook: StopHook = {
      name: "test-hook",
      execute: async () => ({ preventContinuation: true }),
    }
    const result = await executeStopHooks([hook], messages, assistant)
    expect(result.preventContinuation).toBe(true)
  })

  it("collects blocking errors from hooks", async () => {
    const errorMsg: StreamMessage = {
      role: "user",
      content: [{ type: "text", text: "Hook error: missing tests" }],
    }
    const hook: StopHook = {
      name: "test-hook",
      execute: async () => ({ blockingErrors: [errorMsg] }),
    }
    const result = await executeStopHooks([hook], messages, assistant)
    expect(result.blockingErrors).toHaveLength(1)
    expect(result.blockingErrors[0]).toBe(errorMsg)
  })

  it("continues if hook throws", async () => {
    const hook: StopHook = {
      name: "failing-hook",
      execute: async () => { throw new Error("hook crashed") },
    }
    const result = await executeStopHooks([hook], messages, assistant)
    expect(result.preventContinuation).toBe(false)
  })
})
