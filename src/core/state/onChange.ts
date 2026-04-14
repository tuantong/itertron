// src/core/state/onChange.ts
import type { AppState } from "./AppState.js"
import type { Store } from "./types.js"
import type { Bus, BusEvent } from "../../bus.js"

/**
 * Subscribes to the store and emits bus events when AppState fields change.
 * CLI attaches this at startup. Worker skips it (no subscriptions needed).
 */
export function attachOnChangeObservers(store: Store<AppState>, bus: Bus): () => void {
  let prev = store.getState()

  return store.subscribe(() => {
    const next = store.getState()

    // Loading state changed
    if (next.isLoading !== prev.isLoading) {
      bus.emit({
        type: "session.status",
        data: { isLoading: next.isLoading },
      } as BusEvent)
    }

    // Session changed
    if (next.sessionId !== prev.sessionId) {
      bus.emit({
        type: "session.updated",
        data: { sessionId: next.sessionId },
      } as BusEvent)
    }

    prev = next
  })
}
