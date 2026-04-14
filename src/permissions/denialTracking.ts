export const DENIAL_LIMITS = {
  perTool: 3,
  perRule: 1,
  globalThreshold: 10,
} as const

export interface DenialTracker {
  denialCountByToolName: Map<string, number>
  denialCountByRule: Map<string, number>
  totalDenials: number
}

export function createDenialTracker(): DenialTracker {
  return {
    denialCountByToolName: new Map(),
    denialCountByRule: new Map(),
    totalDenials: 0,
  }
}

export function recordDenial(
  tracker: DenialTracker,
  toolName: string,
  rule?: string,
): void {
  const currentToolCount = tracker.denialCountByToolName.get(toolName) ?? 0
  tracker.denialCountByToolName.set(toolName, currentToolCount + 1)
  if (rule) {
    const currentRuleCount = tracker.denialCountByRule.get(rule) ?? 0
    tracker.denialCountByRule.set(rule, currentRuleCount + 1)
  }
  tracker.totalDenials++
}

export function shouldFallbackToPrompting(tracker: DenialTracker): boolean {
  for (const count of tracker.denialCountByToolName.values()) {
    if (count >= DENIAL_LIMITS.perTool) return true
  }
  for (const count of tracker.denialCountByRule.values()) {
    if (count >= DENIAL_LIMITS.perRule) return true
  }
  if (tracker.totalDenials >= DENIAL_LIMITS.globalThreshold) return true
  return false
}
