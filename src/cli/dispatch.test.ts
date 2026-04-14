// src/cli/dispatch.test.ts
import { describe, it, expect } from "vitest"
import { createStore, createInitialAppState } from "../core/index.js"
import type { AppState, QueryEvent } from "../core/index.js"
import { dispatchQueryEvent } from "./dispatch.js"

function makeStore() {
  return createStore<AppState>(createInitialAppState())
}

describe("dispatchQueryEvent", () => {
  it("handles text-delta by appending to streamingText", () => {
    const store = makeStore()
    dispatchQueryEvent(store, { type: "text-delta", text: "Hello" })
    dispatchQueryEvent(store, { type: "text-delta", text: " world" })
    expect((store.getState() as any).streamingText).toBe("Hello world")
  })

  it("handles stream_request_start by setting isLoading", () => {
    const store = makeStore()
    dispatchQueryEvent(store, { type: "stream_request_start", turnCount: 1 })
    expect(store.getState().isLoading).toBe(true)
  })

  it("handles usage by updating costState", () => {
    const store = makeStore()
    dispatchQueryEvent(store, {
      type: "usage",
      input: 100,
      output: 50,
      cacheRead: 10,
      cacheWrite: 5,
      model: "claude-opus-4-6",
    })
    const cost = store.getState().costState
    expect(cost.modelUsage["claude-opus-4-6"]?.inputTokens).toBe(100)
    expect(cost.modelUsage["claude-opus-4-6"]?.outputTokens).toBe(50)
  })

  it("handles done by clearing streamingText but keeping isLoading", () => {
    const store = makeStore()
    store.setState((s) => ({ ...s, isLoading: true, streamingText: "partial" } as any))
    dispatchQueryEvent(store, { type: "done", stopReason: "end_turn" })
    expect(store.getState().isLoading).toBe(true)
    expect((store.getState() as any).streamingText).toBe("")
  })

  it("handles error by appending error message to messages", () => {
    const store = makeStore()
    dispatchQueryEvent(store, {
      type: "error",
      error: new Error("something broke"),
      recoverable: false,
    })
    expect(store.getState().isLoading).toBe(false)
    const msgs = store.getState().messages
    expect(msgs).toHaveLength(1)
    expect((msgs[0] as any).role).toBe("system")
    expect((msgs[0] as any).content[0].text).toBe("⚠ API Error: something broke")
  })

  it("shows friendly message for insufficient credits", () => {
    const store = makeStore()
    dispatchQueryEvent(store, {
      type: "error",
      error: new Error("Your credit balance is too low to access the Anthropic API"),
      recoverable: false,
    })
    const msgs = store.getState().messages
    expect((msgs[0] as any).content[0].text).toContain("credit balance is too low")
    expect((msgs[0] as any).content[0].text).toContain("console.anthropic.com")
  })

  it("shows friendly message for invalid API key", () => {
    const store = makeStore()
    dispatchQueryEvent(store, {
      type: "error",
      error: new Error("invalid x-api-key"),
      recoverable: false,
    })
    const msgs = store.getState().messages
    expect((msgs[0] as any).content[0].text).toContain("Invalid API key")
  })

  it("keeps isLoading true for recoverable errors", () => {
    const store = makeStore()
    store.setState((s) => ({ ...s, isLoading: true }))
    dispatchQueryEvent(store, {
      type: "error",
      error: new Error("transient"),
      recoverable: true,
    })
    expect(store.getState().isLoading).toBe(true)
    expect(store.getState().messages).toHaveLength(1)
  })

  it("handles thinking-delta by appending to thinkingText", () => {
    const store = makeStore()
    dispatchQueryEvent(store, { type: "thinking-delta", text: "Hmm" })
    dispatchQueryEvent(store, { type: "thinking-delta", text: "..." })
    expect((store.getState() as any).thinkingText).toBe("Hmm...")
  })

  it("handles tool-call event", () => {
    const store = makeStore()
    dispatchQueryEvent(store, { type: "tool-call", id: "t1", name: "Bash", args: { command: "ls" } })
    const tools = (store.getState() as any).activeToolCalls
    expect(tools).toHaveLength(1)
    expect(tools[0]).toEqual({ id: "t1", name: "Bash", args: { command: "ls" } })
  })

  it("handles tool_execution_end by clearing activeToolCalls", () => {
    const store = makeStore()
    dispatchQueryEvent(store, { type: "tool-call", id: "t1", name: "Bash", args: {} })
    dispatchQueryEvent(store, {
      type: "tool_execution_end",
      results: [{ toolUseId: "t1", content: "ok" }],
    })
    expect((store.getState() as any).activeToolCalls).toHaveLength(0)
  })
})
