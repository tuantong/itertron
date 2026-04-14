/**
 * Safely parse JSON, returning null on any parse error.
 */
export function safeParseJSON<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T
  } catch {
    return null
  }
}
