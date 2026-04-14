import type { HookRule } from "../state/AppState.js"
import type { HookPayload } from "./types.js"

/**
 * Tests whether a glob-style pattern matches a string.
 * Supports `*` (match any chars) and `?` (match one char).
 */
function globMatch(pattern: string, value: string): boolean {
  const regex = new RegExp(
    "^" +
      pattern
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*")
        .replace(/\?/g, ".") +
      "$",
    "i",
  )
  return regex.test(value)
}

/**
 * Evaluates an `if` condition string against a hook payload.
 *
 * Condition formats:
 * - `"ToolName(pattern)"` — true if toolName matches ToolName AND
 *   JSON.stringify(toolInput) contains pattern
 * - `"ToolName"` — true if toolName matches ToolName
 * - `undefined` or `""` — always true
 */
export function evaluateCondition(
  condition: string | undefined,
  payload: Partial<HookPayload>,
): boolean {
  if (!condition) return true

  const parenMatch = condition.match(/^(\w+)\((.+)\)$/)
  if (parenMatch) {
    const [, condToolName, pattern] = parenMatch
    if (payload.toolName?.toLowerCase() !== condToolName!.toLowerCase()) {
      return false
    }
    const inputStr = JSON.stringify(payload.toolInput ?? "")
    return inputStr.includes(pattern!)
  }

  // Simple tool name match
  if (payload.toolName) {
    return payload.toolName.toLowerCase() === condition.toLowerCase()
  }
  return false
}

/**
 * Determines whether a HookRule matches the given payload.
 */
export function matchesRule(rule: HookRule, payload: HookPayload): boolean {
  // 1. Matcher check
  if (rule.matcher) {
    if (!payload.toolName) return false
    if (!globMatch(rule.matcher, payload.toolName)) return false
  }

  // 2. If condition check
  if (!evaluateCondition(rule.if, payload)) return false

  return true
}
