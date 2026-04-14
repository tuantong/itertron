import type { BudgetTracker } from "./types.js"

export const BLOCKING_LIMIT_BUFFER = 3_000
export const WARNING_BUFFER = 20_000
export const AUTOCOMPACT_BUFFER = 13_000
export const DIMINISHING_DELTA_THRESHOLD = 500
export const DIMINISHING_CONSECUTIVE_THRESHOLD = 3

const MAX_RECENT_DELTAS = 10

export function createBudgetTracker(contextWindow: number): BudgetTracker {
  return {
    contextWindow,
    estimatedTokens: 0,
    isAtBlockingLimit: false,
    isAtWarningLimit: false,
    shouldAutoCompact: false,
    recentDeltas: [],
    consecutiveLowDeltas: 0,
    shouldStopForDiminishingReturns: false,
  }
}

export function updateBudgetTracker(
  prev: BudgetTracker,
  estimatedTokens: number,
): BudgetTracker {
  const headroom = prev.contextWindow - estimatedTokens
  const delta = estimatedTokens - prev.estimatedTokens
  const recentDeltas = [...prev.recentDeltas, delta].slice(-MAX_RECENT_DELTAS)
  const isLowDelta = delta < DIMINISHING_DELTA_THRESHOLD
  const consecutiveLowDeltas = isLowDelta ? prev.consecutiveLowDeltas + 1 : 0

  return {
    contextWindow: prev.contextWindow,
    estimatedTokens,
    isAtBlockingLimit: headroom <= BLOCKING_LIMIT_BUFFER,
    isAtWarningLimit: headroom <= WARNING_BUFFER,
    shouldAutoCompact: headroom <= AUTOCOMPACT_BUFFER,
    recentDeltas,
    consecutiveLowDeltas,
    shouldStopForDiminishingReturns: consecutiveLowDeltas >= DIMINISHING_CONSECUTIVE_THRESHOLD,
  }
}
