import type { PermissionRule } from "./types.js"

/**
 * Shell-style glob matching supporting * (any sequence) and ? (any single char).
 * Matching is case-insensitive.
 */
export function matchWildcard(pattern: string, text: string): boolean {
  const p = pattern.toLowerCase()
  const t = text.toLowerCase()

  // dp[i][j] = true if p[0..i-1] matches t[0..j-1]
  const dp: boolean[][] = Array.from({ length: p.length + 1 }, () =>
    new Array(t.length + 1).fill(false),
  )
  dp[0][0] = true

  // A pattern of all '*' matches empty string
  for (let i = 1; i <= p.length; i++) {
    if (p[i - 1] === "*") {
      dp[i][0] = dp[i - 1][0]
    }
  }

  for (let i = 1; i <= p.length; i++) {
    for (let j = 1; j <= t.length; j++) {
      if (p[i - 1] === "*") {
        // '*' matches zero chars (dp[i-1][j]) or one more char (dp[i][j-1])
        dp[i][j] = dp[i - 1][j] || dp[i][j - 1]
      } else if (p[i - 1] === "?" || p[i - 1] === t[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1]
      }
    }
  }

  return dp[p.length][t.length]
}

/**
 * Returns true if the given (toolName, ruleContent) pair matches a PermissionRule.
 *
 * Matching logic:
 *  - rule.toolName === "*"  → matches any tool (wildcard tool)
 *  - Otherwise rule.toolName must match toolName (case-insensitive, supports wildcards)
 *  - If rule has no ruleContent (undefined / empty string) → matches any input
 *  - Otherwise rule.ruleContent is treated as a glob pattern matched against ruleContent arg
 */
export function matchRule(
  toolName: string,
  ruleContent: string | undefined,
  rule: PermissionRule,
): boolean {
  // Check tool name match
  const toolMatches =
    rule.toolName === "*" || matchWildcard(rule.toolName, toolName)

  if (!toolMatches) return false

  // If rule has no ruleContent constraint, it matches all inputs for this tool
  if (!rule.ruleContent) return true

  // rule has a content pattern — check against provided ruleContent
  if (!ruleContent) return false

  return matchWildcard(rule.ruleContent, ruleContent)
}
