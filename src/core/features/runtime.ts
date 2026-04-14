// src/core/features/runtime.ts
//
// Runtime feature flags — resolved from config.features (settings.json + JSONC).
// CC equivalent: getFeatureValue_CACHED_MAY_BE_STALE()
//
// The cache is the config object itself — loaded once at startup, may be stale
// relative to file changes during the session. This matches CC's design:
// stale data is acceptable for feature gates, speed over freshness.

import type { ItertronConfig } from "../config/types.js"

let _config: ItertronConfig | null = null

/**
 * Initialize the runtime feature system with a resolved config.
 * Called once during core services setup.
 */
export function initFeatureFlags(config: ItertronConfig): void {
  _config = config
}

/**
 * Read a runtime feature flag. Returns the flag value or the default.
 *
 * CC-compatible API shape (mirrors getFeatureValue_CACHED_MAY_BE_STALE).
 * The name reflects the design: cached config, may be stale during session.
 */
export function getFeatureFlag<T extends boolean | string | number | null>(
  name: string,
  defaultValue: T,
): T {
  if (!_config) return defaultValue
  const val = _config.features[name]
  if (val === undefined) return defaultValue
  return val as unknown as T
}

/**
 * Check if a runtime feature flag is enabled (boolean shorthand).
 */
export function isFeatureEnabled(name: string): boolean {
  return getFeatureFlag(name, false)
}

/**
 * List all runtime feature flags and their current values.
 */
export function listRuntimeFeatures(): Record<string, boolean> {
  if (!_config) return {}
  return { ..._config.features }
}
