// src/core/cost/modelCost.ts
import type { ModelPricing } from "./types.js"

/** Prices in USD per million tokens. */
export const MODEL_PRICING: Record<string, ModelPricing> = {
  "claude-opus-4-6":           { input: 15,    output: 75,   cacheRead: 1.5,   cacheWrite: 18.75 },
  "claude-sonnet-4-6":         { input: 3,     output: 15,   cacheRead: 0.3,   cacheWrite: 3.75  },
  "claude-haiku-4-5-20251001": { input: 0.8,   output: 4,    cacheRead: 0.08,  cacheWrite: 1     },
  "claude-haiku-4-5":          { input: 0.8,   output: 4,    cacheRead: 0.08,  cacheWrite: 1     },
  // OpenAI
  "gpt-4o":                    { input: 2.5,   output: 10,   cacheRead: 1.25,  cacheWrite: 2.5   },
  "gpt-4o-mini":               { input: 0.15,  output: 0.6,  cacheRead: 0.075, cacheWrite: 0.15  },
}

/** Look up pricing for a model, falling back to zero. */
export function getModelPricing(model: string): ModelPricing {
  return MODEL_PRICING[model] ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
}
