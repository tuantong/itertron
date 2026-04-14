import type { StreamMessage } from "../providers/types.js"
import { estimateTokens, getContextWindow } from "../utils/tokens.js"

export const BLOCKING_LIMIT_BUFFER = 3_000
export const WARNING_BUFFER = 20_000

export interface TokenState {
  estimatedTokens: number
  contextWindow: number
  percentUsed: number
  isAtBlockingLimit: boolean
  isAboveWarning: boolean
}

/**
 * Serialize all messages to a rough text representation for token estimation.
 */
function serializeMessages(messages: StreamMessage[]): string {
  return messages
    .map((m) =>
      m.content
        .map((b) => {
          if (b.type === "text") return b.text
          if (b.type === "tool_use") return JSON.stringify(b.input)
          if (b.type === "tool_result") return b.content
          return ""
        })
        .join("\n"),
    )
    .join("\n")
}

export function calculateTokenState(messages: StreamMessage[], model: string): TokenState {
  const text = serializeMessages(messages)
  const estimatedTokens = estimateTokens(text)
  const contextWindow = getContextWindow(model)
  const percentUsed = (estimatedTokens / contextWindow) * 100
  const headroom = contextWindow - estimatedTokens
  const isAtBlockingLimit = headroom <= BLOCKING_LIMIT_BUFFER
  const isAboveWarning = headroom <= WARNING_BUFFER

  return { estimatedTokens, contextWindow, percentUsed, isAtBlockingLimit, isAboveWarning }
}

// ── Token Budget Continuation ───────────────────────────────────────────

const COMPLETION_THRESHOLD = 0.9
const DIMINISHING_THRESHOLD = 500

export interface BudgetTracker {
  continuationCount: number
  lastCheckpointTokens: number
  lastDeltaTokens: number
}

export function createBudgetTracker(): BudgetTracker {
  return {
    continuationCount: 0,
    lastCheckpointTokens: 0,
    lastDeltaTokens: 0,
  }
}

export interface TokenBudgetDecision {
  action: "continue" | "stop"
  reason?: "budget_exceeded" | "diminishing_returns"
}

export function checkTokenBudget(
  tracker: BudgetTracker,
  currentTokens: number,
  budget: number,
): TokenBudgetDecision {
  const ratio = currentTokens / budget

  if (ratio >= COMPLETION_THRESHOLD) {
    return { action: "stop", reason: "budget_exceeded" }
  }

  const delta = currentTokens - tracker.lastCheckpointTokens
  if (
    tracker.continuationCount >= 3 &&
    delta < DIMINISHING_THRESHOLD &&
    tracker.lastDeltaTokens < DIMINISHING_THRESHOLD
  ) {
    return { action: "stop", reason: "diminishing_returns" }
  }

  tracker.lastDeltaTokens = delta
  tracker.lastCheckpointTokens = currentTokens
  tracker.continuationCount++

  return { action: "continue" }
}
