// src/cli/state/context.test.ts
import { describe, it, expect } from "vitest"
import React from "react"
import { render } from "ink-testing-library"
import { Text } from "ink"
import { createStore, createInitialAppState } from "../../core/index.js"
import type { AppState } from "../../core/index.js"
import { StoreProvider, useStoreContext } from "./context.js"

function TestConsumer() {
  const store = useStoreContext()
  const state = store.getState()
  return <Text>{state.mainLoopModel}</Text>
}

describe("StoreProvider", () => {
  it("provides store to descendants via context", () => {
    const store = createStore<AppState>(createInitialAppState())
    const { lastFrame } = render(
      <StoreProvider store={store}>
        <TestConsumer />
      </StoreProvider>,
    )
    expect(lastFrame()).toContain("claude-opus-4-6")
  })

  it("throws when useStoreContext is called outside provider", () => {
    // Ink catches React errors in its error boundary and renders them in the
    // frame rather than propagating. We verify the error message is shown.
    const { lastFrame } = render(<TestConsumer />)
    expect(lastFrame()).toContain("useStoreContext must be used within a StoreProvider")
  })
})
