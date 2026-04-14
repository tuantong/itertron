// src/cli/e2e.test.tsx
import { describe, it, expect } from "vitest"
import React from "react"
import { render } from "ink-testing-library"
import { createStore, createInitialAppState } from "../core/index.js"
import type { AppState } from "../core/index.js"
import { StoreProvider } from "./state/context.js"
import { createCliAppState, dispatchQueryEvent } from "./dispatch.js"
import { useAppState } from "./state/hooks.js"
import { Text } from "ink"

describe("CLI state integration", () => {
  it("full cycle: store → dispatch → hook → render", async () => {
    const store = createStore<AppState>(createCliAppState(createInitialAppState()))

    function StreamDisplay() {
      const text = useAppState((s) => (s as any).streamingText ?? "")
      return <Text>{text || "(empty)"}</Text>
    }

    const { lastFrame } = render(
      <StoreProvider store={store}>
        <StreamDisplay />
      </StoreProvider>,
    )

    expect(lastFrame()).toContain("(empty)")

    // Dispatch text-delta events
    dispatchQueryEvent(store, { type: "text-delta", text: "Hello" })
    dispatchQueryEvent(store, { type: "text-delta", text: " world" })

    await new Promise((r) => setTimeout(r, 50))
    expect(lastFrame()).toContain("Hello world")

    // Dispatch done — clears streaming text
    dispatchQueryEvent(store, { type: "done", stopReason: "end_turn" })
    await new Promise((r) => setTimeout(r, 50))
    expect(lastFrame()).toContain("(empty)")
  })

  it("usage events update cost in store", () => {
    const store = createStore<AppState>(createCliAppState(createInitialAppState()))

    dispatchQueryEvent(store, {
      type: "usage",
      input: 1000,
      output: 500,
      model: "claude-opus-4-6",
    })

    const state = store.getState()
    expect(state.costState.totalCostUSD).toBeGreaterThan(0)
    expect(state.costState.modelUsage["claude-opus-4-6"]?.inputTokens).toBe(1000)
    expect(state.costState.modelUsage["claude-opus-4-6"]?.outputTokens).toBe(500)
  })
})
