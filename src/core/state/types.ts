// src/core/state/types.ts

/**
 * Recursively marks all properties as readonly.
 * Used to prevent mutation of state returned by getState().
 */
export type DeepImmutable<T> = T extends Map<infer K, infer V>
  ? ReadonlyMap<DeepImmutable<K>, DeepImmutable<V>>
  : T extends Set<infer V>
    ? ReadonlySet<DeepImmutable<V>>
    : T extends object
      ? { readonly [K in keyof T]: DeepImmutable<T[K]> }
      : T

/**
 * Runtime-agnostic state accessor.
 * Core code (query loop, tools, hooks) imports only this interface —
 * never the CLI Store or Worker RequestState directly.
 */
export interface StateAccessor<T> {
  getState(): DeepImmutable<T>
  setState(updater: (prev: T) => T): void
}

/**
 * Full reactive store interface (extends StateAccessor with subscribe).
 * CLI uses this; Worker uses a plain StateAccessor.
 */
export interface Store<T> extends StateAccessor<T> {
  subscribe(listener: () => void): () => void
}
