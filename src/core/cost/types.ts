// src/core/cost/types.ts

export interface ModelUsage {
  inputTokens: number
  outputTokens: number
  cacheReadInputTokens: number
  cacheCreationInputTokens: number
  webSearchRequests: number
}

export interface CostState {
  totalCostUSD: number
  totalAPIDuration: number
  totalToolDuration: number
  totalLinesAdded: number
  totalLinesRemoved: number
  modelUsage: Record<string, ModelUsage>
}

export interface StreamUsage {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens?: number
  cache_creation_input_tokens?: number
}

export interface ModelPricing {
  input: number    // per million tokens
  output: number   // per million tokens
  cacheRead: number
  cacheWrite: number
}
