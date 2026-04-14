import { matchRule } from "./rules.js"
import type { PermissionMode, PermissionResult, PermissionRule } from "./types.js"
import { READ_ONLY_TOOLS, WRITE_TOOLS } from "./types.js"

export interface PermissionContext {
  mode: PermissionMode
  allowRules: PermissionRule[]
  denyRules: PermissionRule[]
  askRules: PermissionRule[]
}

/**
 * Evaluate whether a tool call should be allowed, denied, or confirmed.
 *
 * Resolution order:
 *  1. Deny rules  (highest priority)
 *  2. Allow rules
 *  3. Ask rules
 *  4. Mode defaults
 */
export function checkPermission(
  toolName: string,
  ruleContent: string | undefined,
  ctx: PermissionContext,
): PermissionResult {
  // 1. Deny rules — highest priority
  for (const rule of ctx.denyRules) {
    if (matchRule(toolName, ruleContent, rule)) {
      return { behavior: "deny", message: `Tool "${toolName}" is denied by rule` }
    }
  }

  // 2. Allow rules
  for (const rule of ctx.allowRules) {
    if (matchRule(toolName, ruleContent, rule)) {
      return { behavior: "allow" }
    }
  }

  // 3. Ask rules
  for (const rule of ctx.askRules) {
    if (matchRule(toolName, ruleContent, rule)) {
      return { behavior: "ask", message: `Permission required to run "${toolName}"` }
    }
  }

  // 4. Mode defaults
  return modeDefault(toolName, ctx.mode)
}

function modeDefault(toolName: string, mode: PermissionMode): PermissionResult {
  switch (mode) {
    case "bypassPermissions":
      return { behavior: "allow" }

    case "plan":
      // Read-only tools are allowed; write tools are denied; others ask
      if (READ_ONLY_TOOLS.has(toolName)) return { behavior: "allow" }
      if (WRITE_TOOLS.has(toolName))
        return { behavior: "deny", message: `Tool "${toolName}" is not allowed in read-only mode` }
      return { behavior: "ask", message: `Permission required to run "${toolName}"` }

    case "acceptEdits":
      // Both reads and writes are allowed; anything else needs confirmation
      if (READ_ONLY_TOOLS.has(toolName) || WRITE_TOOLS.has(toolName)) return { behavior: "allow" }
      return { behavior: "ask", message: `Permission required to run "${toolName}"` }

    case "default":
    default:
      if (READ_ONLY_TOOLS.has(toolName)) return { behavior: "allow" }
      return { behavior: "ask", message: `Permission required to run "${toolName}"` }
  }
}

/**
 * Build a PermissionContext from a mode and a flat config permission map.
 *
 * configPermissions maps tool-name-or-pattern → behavior string, e.g.:
 *   { "*": "allow", "bash": "ask", "write": "deny" }
 *
 * Each key may also be a pattern like "bash git *" meaning toolName="bash"
 * and ruleContent="git *". Keys are split on the FIRST space to separate
 * tool name from optional content pattern.
 */
export function buildPermissionContext(
  mode: PermissionMode,
  configPermissions: Record<string, string> = {},
): PermissionContext {
  const allowRules: PermissionRule[] = []
  const denyRules: PermissionRule[] = []
  const askRules: PermissionRule[] = []

  for (const [key, behavior] of Object.entries(configPermissions)) {
    const spaceIdx = key.indexOf(" ")
    const toolName = spaceIdx === -1 ? key : key.slice(0, spaceIdx)
    const ruleContent = spaceIdx === -1 ? undefined : key.slice(spaceIdx + 1)
    const rule: PermissionRule = { toolName, ruleContent, source: "config" }

    if (behavior === "allow") allowRules.push(rule)
    else if (behavior === "deny") denyRules.push(rule)
    else if (behavior === "ask") askRules.push(rule)
  }

  return { mode, allowRules, denyRules, askRules }
}
