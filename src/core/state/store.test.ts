// src/core/state/store.test.ts
import { describe, it, expect, vi } from "vitest"
import { createStore } from "./store.js"

describe("Store", () => {
  it("returns initial state via getState()", () => {
    const store = createStore({ count: 0, name: "test" })
    const state = store.getState()
    expect(state.count).toBe(0)
    expect(state.name).toBe("test")
  })

  it("updates state via setState()", () => {
    const store = createStore({ count: 0 })
    store.setState((prev) => ({ ...prev, count: prev.count + 1 }))
    expect(store.getState().count).toBe(1)
  })

  it("notifies subscribers on setState()", () => {
    const store = createStore({ count: 0 })
    const listener = vi.fn()
    store.subscribe(listener)

    store.setState((prev) => ({ ...prev, count: 1 }))
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it("unsubscribe stops notifications", () => {
    const store = createStore({ count: 0 })
    const listener = vi.fn()
    const unsub = store.subscribe(listener)
    unsub()

    store.setState((prev) => ({ ...prev, count: 1 }))
    expect(listener).not.toHaveBeenCalled()
  })

  it("multiple subscribers all notified", () => {
    const store = createStore({ count: 0 })
    const a = vi.fn()
    const b = vi.fn()
    store.subscribe(a)
    store.subscribe(b)

    store.setState((prev) => ({ ...prev, count: 1 }))
    expect(a).toHaveBeenCalledTimes(1)
    expect(b).toHaveBeenCalledTimes(1)
  })

  it("getState() returns frozen snapshot (not mutated by later setState)", () => {
    const store = createStore({ count: 0 })
    const snap = store.getState()
    store.setState((prev) => ({ ...prev, count: 99 }))
    expect(snap.count).toBe(0)
  })
})
