import type { KeybindingBlock, KeybindingContextName } from "./types.js"
import { KEYBINDING_CONTEXTS } from "./schema.js"

const VALID_CONTEXTS = new Set<string>(KEYBINDING_CONTEXTS)

export interface LoadResult {
  blocks: KeybindingBlock[]
  warnings: string[]
}

/**
 * Parse a JSON string into a list of KeybindingBlock objects.
 * The JSON must be either:
 *   - An array of block objects: [{ context, bindings }, ...]
 *   - An object with a `bindings` array: { bindings: [...] }
 *
 * Blocks with invalid/unknown contexts are skipped with a warning.
 * Individual binding entries with non-string, non-null values are skipped.
 */
export function loadKeybindingsFromJson(json: string): LoadResult {
  const warnings: string[] = []
  let parsed: unknown

  try {
    parsed = JSON.parse(json)
  } catch (err) {
    return {
      blocks: [],
      warnings: [`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`],
    }
  }

  // Accept either a top-level array or an object with a `bindings` array.
  let rawBlocks: unknown[]
  if (Array.isArray(parsed)) {
    rawBlocks = parsed
  } else if (
    parsed !== null &&
    typeof parsed === "object" &&
    "bindings" in (parsed as object) &&
    Array.isArray((parsed as Record<string, unknown>)["bindings"])
  ) {
    rawBlocks = (parsed as Record<string, unknown>)["bindings"] as unknown[]
  } else {
    return {
      blocks: [],
      warnings: ["Expected JSON to be an array or an object with a `bindings` array"],
    }
  }

  const blocks: KeybindingBlock[] = []

  for (let i = 0; i < rawBlocks.length; i++) {
    const raw = rawBlocks[i]
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      warnings.push(`Block at index ${i} is not an object — skipping`)
      continue
    }

    const block = raw as Record<string, unknown>

    // Validate context
    const context = block["context"]
    if (typeof context !== "string") {
      warnings.push(`Block at index ${i} has no string 'context' field — skipping`)
      continue
    }
    if (!VALID_CONTEXTS.has(context)) {
      warnings.push(`Block at index ${i} has unknown context '${context}' — skipping`)
      continue
    }

    // Validate bindings
    const rawBindings = block["bindings"]
    if (rawBindings === null || typeof rawBindings !== "object" || Array.isArray(rawBindings)) {
      warnings.push(`Block at index ${i} (context '${context}') has no object 'bindings' field — skipping`)
      continue
    }

    const bindings: Record<string, string | null> = {}
    for (const [key, value] of Object.entries(rawBindings as Record<string, unknown>)) {
      if (value === null) {
        bindings[key] = null
      } else if (typeof value === "string") {
        bindings[key] = value
      } else {
        warnings.push(`Binding '${key}' in context '${context}' has invalid value (expected string or null) — skipping entry`)
      }
    }

    blocks.push({ context: context as KeybindingContextName, bindings })
  }

  return { blocks, warnings }
}

/**
 * Merge default bindings with one or more override lists.
 * Resolution is last-write-wins — overrides appear after defaults in the array,
 * so the resolver will see them later and they shadow defaults.
 */
export function mergeBindings(
  defaults: KeybindingBlock[],
  ...overrides: KeybindingBlock[][]
): KeybindingBlock[] {
  return [defaults, ...overrides].flat()
}

/**
 * Load keybindings from a file path using the provided `readFile` function.
 * The `readFile` function should return the file contents as a string, or null
 * if the file does not exist or cannot be read.
 */
export function loadKeybindingsFromFile(
  readFile: (path: string) => string | null,
  path: string,
): LoadResult {
  let contents: string | null
  try {
    contents = readFile(path)
  } catch (err) {
    return {
      blocks: [],
      warnings: [`Failed to read file '${path}': ${err instanceof Error ? err.message : String(err)}`],
    }
  }

  if (contents === null) {
    // File does not exist — not an error, just return empty
    return { blocks: [], warnings: [] }
  }

  return loadKeybindingsFromJson(contents)
}
