// src/core/features/compile.ts
//
// Compile-time feature gating.
//
// In production builds, esbuild replaces __FEATURE_<NAME>__ constants via `define`.
// Dead code behind `if (__FEATURE_X__)` is eliminated at build time.
//
// The feature() function provides a CC-compatible API shape. It reads from
// the constant map and falls back to false. For hot paths where tree-shaking
// matters, use the raw __FEATURE_X__ constants directly.

// ── Compile-time constants (injected by esbuild define) ────────────────────

declare const __FEATURE_MEMORY_ARCH__: boolean
declare const __FEATURE_AUTO_DREAM__: boolean
declare const __USER_TYPE__: string

// ── Constant map ───────────────────────────────────────────────────────────

const COMPILE_FEATURES: Record<string, boolean> = {
  MEMORY_ARCH: typeof __FEATURE_MEMORY_ARCH__ !== "undefined" ? __FEATURE_MEMORY_ARCH__ : false,
  AUTO_DREAM: typeof __FEATURE_AUTO_DREAM__ !== "undefined" ? __FEATURE_AUTO_DREAM__ : false,
}

/**
 * Check a compile-time feature flag by name.
 * CC-compatible API shape (mirrors `import { feature } from 'bun:bundle'`).
 *
 * Note: esbuild cannot inline function calls, so this won't tree-shake.
 * For dead-code elimination, use `if (__FEATURE_X__)` directly.
 */
export function feature(name: string): boolean {
  return COMPILE_FEATURES[name] ?? false
}

/**
 * The user type constant. Set at build time via esbuild define.
 * Values: "user" (default), "dev", "internal"
 */
export const USER_TYPE: string =
  typeof __USER_TYPE__ !== "undefined" ? __USER_TYPE__ : "user"

/**
 * List all registered compile-time feature names and their values.
 */
export function listCompileFeatures(): Record<string, boolean> {
  return { ...COMPILE_FEATURES }
}
