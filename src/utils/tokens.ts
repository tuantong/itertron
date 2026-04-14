/** Quick heuristic: ~4 chars per token */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

const CONTEXT_WINDOWS: Record<string, number> = {
  "claude-opus-4-6":              200_000,
  "claude-sonnet-4-6":            200_000,
  "claude-haiku-4-5-20251001":    200_000,
  "claude-haiku-4-5":             200_000,
  "claude-3-7-sonnet-20250219":   200_000,
  "claude-3-5-sonnet-20241022":   200_000,
  "claude-3-5-haiku-20241022":    200_000,
  "claude-3-opus-20240229":       200_000,
  "gpt-4o":                       128_000,
  "gpt-4o-mini":                  128_000,
  "gpt-4-turbo":                  128_000,
  "o1":                           200_000,
  "o3-mini":                      200_000,
}

const DEFAULT_CONTEXT_WINDOW = 128_000

/** Return the known context window for a model, defaulting to 128k. */
export function getContextWindow(model: string): number {
  return CONTEXT_WINDOWS[model] ?? DEFAULT_CONTEXT_WINDOW
}

/**
 * Threshold at which auto-compaction should trigger.
 * Leaves 13k tokens of headroom for the response.
 */
export function getAutoCompactThreshold(model: string): number {
  return getContextWindow(model) - 13_000
}
