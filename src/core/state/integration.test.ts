// src/core/state/integration.test.ts
import { describe, it, expect, vi } from "vitest"
import { createStore } from "./store.js"
import { createInitialAppState, type AppState } from "./AppState.js"
import { selectModel, selectTotalCost, selectIsLoading } from "./selectors.js"
import type { StateAccessor } from "./types.js"

describe("Store + AppState integration", () => {
  it("creates a store with initial AppState and selectors work", () => {
    const store = createStore(createInitialAppState({ cwd: "/tmp" }))

    expect(selectModel(store.getState())).toBe("claude-opus-4-6")
    expect(selectTotalCost(store.getState())).toBe(0)
    expect(selectIsLoading(store.getState())).toBe(false)
  })

  it("setState updates are visible through selectors", () => {
    const store = createStore(createInitialAppState())

    store.setState((prev) => ({ ...prev, isLoading: true }))
    expect(selectIsLoading(store.getState())).toBe(true)

    store.setState((prev) => ({
      ...prev,
      costState: { ...prev.costState, totalCostUSD: 1.5 },
    }))
    expect(selectTotalCost(store.getState())).toBe(1.5)
  })

  it("Store satisfies StateAccessor interface", () => {
    const store = createStore(createInitialAppState())

    // This function accepts a StateAccessor — verifies the store satisfies it
    function readModel(accessor: StateAccessor<AppState>): string {
      return accessor.getState().mainLoopModel
    }

    expect(readModel(store)).toBe("claude-opus-4-6")
  })

  it("subscriber is notified on state changes", () => {
    const store = createStore(createInitialAppState())
    const models: string[] = []

    store.subscribe(() => {
      models.push(selectModel(store.getState()))
    })

    store.setState((prev) => ({ ...prev, mainLoopModel: "claude-sonnet-4-6" }))
    store.setState((prev) => ({ ...prev, mainLoopModel: "gpt-4o" }))

    expect(models).toEqual(["claude-sonnet-4-6", "gpt-4o"])
  })
})
