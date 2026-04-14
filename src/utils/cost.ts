// Prices in USD per million tokens (input / output)
interface ModelCost {
  inputPerMillion: number
  outputPerMillion: number
}

export const MODEL_COSTS: Record<string, ModelCost> = {
  "claude-opus-4-6":           { inputPerMillion: 15.0,  outputPerMillion: 75.0  },
  "claude-sonnet-4-6":         { inputPerMillion: 3.0,   outputPerMillion: 15.0  },
  "claude-haiku-4-5-20251001": { inputPerMillion: 0.8,   outputPerMillion: 4.0   },
  "claude-haiku-4-5":          { inputPerMillion: 0.8,   outputPerMillion: 4.0   },
  // OpenAI
  "gpt-4o":                    { inputPerMillion: 2.5,   outputPerMillion: 10.0  },
  "gpt-4o-mini":               { inputPerMillion: 0.15,  outputPerMillion: 0.6   },
}

export interface UsageTracker {
  totalInputTokens: number
  totalOutputTokens: number
  totalCostUSD: number
  totalAPIDurationMs: number
}

export function createUsageTracker(): UsageTracker {
  return {
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCostUSD: 0,
    totalAPIDurationMs: 0,
  }
}

export function addUsage(
  tracker: UsageTracker,
  model: string,
  inputTokens: number,
  outputTokens: number,
  durationMs: number,
): void {
  tracker.totalInputTokens += inputTokens
  tracker.totalOutputTokens += outputTokens
  tracker.totalAPIDurationMs += durationMs

  const costs = MODEL_COSTS[model]
  if (costs) {
    tracker.totalCostUSD +=
      (inputTokens / 1_000_000) * costs.inputPerMillion +
      (outputTokens / 1_000_000) * costs.outputPerMillion
  }
}

/** Format a USD cost to a readable string, e.g. "$0.0042" or "$1.23". */
export function formatCost(usd: number): string {
  if (usd < 0.01) {
    return `$${usd.toFixed(4)}`
  }
  return `$${usd.toFixed(2)}`
}
