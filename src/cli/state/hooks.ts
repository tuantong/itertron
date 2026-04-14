// src/cli/state/hooks.ts
import { useRef, useSyncExternalStore, useCallback } from "react"
import type { AppState } from "../../core/state/AppState.js"
import type { DeepImmutable } from "../../core/state/types.js"
import { useStoreContext } from "./context.js"

type ImmutableAppState = DeepImmutable<AppState>

/**
 * Subscribe to a slice of AppState. Only re-renders when the selected
 * value changes (by reference equality).
 */
export function useAppState<T>(selector: (state: ImmutableAppState) => T): T {
  const store = useStoreContext()
  const selectorRef = useRef(selector)
  selectorRef.current = selector

  const getSnapshot = useCallback(() => {
    return selectorRef.current(store.getState())
  }, [store])

  return useSyncExternalStore(store.subscribe, getSnapshot)
}

/**
 * Returns a stable setState function bound to the store.
 */
export function useSetAppState(): (updater: (prev: AppState) => AppState) => void {
  const store = useStoreContext()
  return useCallback(
    (updater: (prev: AppState) => AppState) => store.setState(updater),
    [store],
  )
}
