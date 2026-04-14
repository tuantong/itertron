// src/core/state/store.ts
import type { Store } from "./types.js"

/**
 * Creates a minimal reactive store.
 * Follows the same pattern as CC's AppState store.
 *
 * - getState() returns the current state snapshot (structurally immutable via DeepImmutable)
 * - setState() applies an updater function and notifies all subscribers
 * - subscribe() registers a listener; returns an unsubscribe function
 */
export function createStore<T>(initialState: T): Store<T> {
  let state: T = initialState
  const listeners = new Set<() => void>()

  return {
    getState() {
      return state as any // DeepImmutable<T> — structural readonly, not runtime freeze
    },

    setState(updater: (prev: T) => T) {
      state = updater(state)
      for (const listener of listeners) {
        listener()
      }
    },

    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
