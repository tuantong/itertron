// src/core/cost/modelCost.ts
import type { ModelPricing } from "./types.js"

/** Prices in USD per million tokens. */
export const MODEL_PRICING: Record<string, ModelPricing> = {
  "claude-opus-4-6":           { input: 15,    output: 75,   cacheRead: 1.5,   cacheWrite: 18.75 },
  "claude-sonnet-4-6":         { input: 3,     output: 15,   cacheRead: 0.3,   cacheWrite: 3.75  },
  "claude-haiku-4-5-20251001": { input: 0.8,   output: 4,    cacheRead: 0.08,  cacheWrite: 1     },
  "claude-haiku-4-5":          { input: 0.8,   output: 4,    cacheRead: 0.08,  cacheWrite: 1     },
  // OpenAI — GPT-5.4
  "gpt-5.4":                   { input: 2.5,   output: 15,   cacheRead: 0.25,  cacheWrite: 2.5   },
  "gpt-5.4-mini":              { input: 0.75,  output: 4.5,  cacheRead: 0.075, cacheWrite: 0.75  },
  "gpt-5.4-nano":              { input: 0.20,  output: 1.25, cacheRead: 0.02,  cacheWrite: 0.20  },
  // OpenAI — GPT-4.1
  "gpt-4.1":                   { input: 2,     output: 8,    cacheRead: 0.5,   cacheWrite: 2     },
  "gpt-4.1-mini":              { input: 0.4,   output: 1.6,  cacheRead: 0.1,   cacheWrite: 0.4   },
  "gpt-4.1-nano":              { input: 0.05,  output: 0.2,  cacheRead: 0.025, cacheWrite: 0.05  },
  // OpenAI — GPT-4o
  "gpt-4o":                    { input: 2.5,   output: 10,   cacheRead: 1.25,  cacheWrite: 2.5   },
  "gpt-4o-mini":               { input: 0.15,  output: 0.6,  cacheRead: 0.075, cacheWrite: 0.15  },
  // OpenAI — Reasoning
  "o3":                        { input: 2,     output: 8,    cacheRead: 0.5,   cacheWrite: 2     },
  "o4-mini":                   { input: 1.1,   output: 4.4,  cacheRead: 0.275, cacheWrite: 1.1   },
  "o3-mini":                   { input: 1.1,   output: 4.4,  cacheRead: 0.55,  cacheWrite: 1.1   },
}

/** Look up pricing for a model, falling back to zero. */
export function getModelPricing(model: string): ModelPricing {
  return MODEL_PRICING[model] ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
}
