// src/cli/state/hooks.test.tsx
import { describe, it, expect } from "vitest"
import React, { useEffect } from "react"
import { render } from "ink-testing-library"
import { Text } from "ink"
import { createStore, createInitialAppState } from "../../core/index.js"
import type { AppState } from "../../core/index.js"
import { StoreProvider } from "./context.js"
import { useAppState, useSetAppState } from "./hooks.js"

function ModelDisplay() {
  const model = useAppState((s) => s.mainLoopModel)
  return <Text>{model}</Text>
}

function LoadingSetter() {
  const setState = useSetAppState()
  useEffect(() => {
    setState((prev) => ({ ...prev, isLoading: true }))
  }, [setState])
  return null
}

function LoadingDisplay() {
  const isLoading = useAppState((s) => s.isLoading)
  return <Text>{isLoading ? "loading" : "idle"}</Text>
}

describe("useAppState", () => {
  it("returns selected state from store", () => {
    const store = createStore<AppState>(createInitialAppState())
    const { lastFrame } = render(
      <StoreProvider store={store}>
        <ModelDisplay />
      </StoreProvider>,
    )
    expect(lastFrame()).toContain("claude-opus-4-6")
  })

  it("re-renders when selected state changes", async () => {
    const store = createStore<AppState>(createInitialAppState())
    const { lastFrame } = render(
      <StoreProvider store={store}>
        <LoadingDisplay />
      </StoreProvider>,
    )
    expect(lastFrame()).toContain("idle")

    store.setState((prev) => ({ ...prev, isLoading: true }))
    await new Promise((r) => setTimeout(r, 50))
    expect(lastFrame()).toContain("loading")
  })

  it("does NOT re-render when unrelated state changes", async () => {
    const store = createStore<AppState>(createInitialAppState())
    let renderCount = 0

    function CountingDisplay() {
      const model = useAppState((s) => s.mainLoopModel)
      renderCount++
      return <Text>{model}</Text>
    }

    render(
      <StoreProvider store={store}>
        <CountingDisplay />
      </StoreProvider>,
    )
    const initialCount = renderCount

    store.setState((prev) => ({ ...prev, isLoading: true }))
    await new Promise((r) => setTimeout(r, 50))

    expect(renderCount).toBe(initialCount)
  })
})

describe("useSetAppState", () => {
  it("updates store state", async () => {
    const store = createStore<AppState>(createInitialAppState())
    const { lastFrame } = render(
      <StoreProvider store={store}>
        <LoadingSetter />
        <LoadingDisplay />
      </StoreProvider>,
    )
    await new Promise((r) => setTimeout(r, 50))
    expect(lastFrame()).toContain("loading")
    expect(store.getState().isLoading).toBe(true)
  })
})
