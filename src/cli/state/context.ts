// src/cli/state/context.ts
import React, { createContext, useContext } from "react"
import type { Store } from "../../core/state/types.js"
import type { AppState } from "../../core/state/AppState.js"

const StoreContext = createContext<Store<AppState> | null>(null)

export function useStoreContext(): Store<AppState> {
  const store = useContext(StoreContext)
  if (!store) {
    throw new Error("useStoreContext must be used within a StoreProvider")
  }
  return store
}

export function StoreProvider({
  store,
  children,
}: {
  store: Store<AppState>
  children: React.ReactNode
}) {
  return React.createElement(StoreContext.Provider, { value: store }, children)
}
