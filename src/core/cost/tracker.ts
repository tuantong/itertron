// src/core/cost/tracker.ts
import type { CostState, ModelUsage, StreamUsage } from "./types.js"
import { getModelPricing } from "./modelCost.js"
import type { Db } from "../../storage/db.js"

function emptyModelUsage(): ModelUsage {
  return {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadInputTokens: 0,
    cacheCreationInputTokens: 0,
    webSearchRequests: 0,
  }
}

export class CostTracker {
  private state: CostState = {
    totalCostUSD: 0,
    totalAPIDuration: 0,
    totalToolDuration: 0,
    totalLinesAdded: 0,
    totalLinesRemoved: 0,
    modelUsage: {},
  }

  addUsage(model: string, usage: StreamUsage, durationMs: number): void {
    const pricing = getModelPricing(model)
    const mu = this.state.modelUsage[model] ?? emptyModelUsage()

    mu.inputTokens += usage.input_tokens
    mu.outputTokens += usage.output_tokens
    mu.cacheReadInputTokens += usage.cache_read_input_tokens ?? 0
    mu.cacheCreationInputTokens += usage.cache_creation_input_tokens ?? 0

    this.state.modelUsage[model] = mu
    this.state.totalAPIDuration += durationMs

    const cost =
      (usage.input_tokens / 1_000_000) * pricing.input +
      (usage.output_tokens / 1_000_000) * pricing.output +
      ((usage.cache_read_input_tokens ?? 0) / 1_000_000) * pricing.cacheRead +
      ((usage.cache_creation_input_tokens ?? 0) / 1_000_000) * pricing.cacheWrite

    this.state.totalCostUSD += cost
  }

  addToolDuration(durationMs: number): void {
    this.state.totalToolDuration += durationMs
  }

  addLinesChanged(added: number, removed: number): void {
    this.state.totalLinesAdded += added
    this.state.totalLinesRemoved += removed
  }

  getState(): CostState {
    return { ...this.state, modelUsage: { ...this.state.modelUsage } }
  }

  getTotalCost(): number {
    return this.state.totalCostUSD
  }

  formatCost(usd?: number): string {
    const v = usd ?? this.state.totalCostUSD
    if (v < 0.01) return `$${v.toFixed(4)}`
    return `$${v.toFixed(2)}`
  }

  async save(db: Db, sessionId: string): Promise<void> {
    for (const [model, usage] of Object.entries(this.state.modelUsage)) {
      await db.upsertSessionCost({
        sessionId,
        model,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        cacheReadTokens: usage.cacheReadInputTokens,
        cacheWriteTokens: usage.cacheCreationInputTokens,
        webSearchRequests: usage.webSearchRequests,
        totalCostUsd: this.state.totalCostUSD.toFixed(6),
        apiDurationMs: this.state.totalAPIDuration,
        toolDurationMs: this.state.totalToolDuration,
        linesAdded: this.state.totalLinesAdded,
        linesRemoved: this.state.totalLinesRemoved,
      })
    }
  }

  async restore(db: Db, sessionId: string): Promise<void> {
    const rows = await db.getSessionCosts(sessionId)
    if (rows.length === 0) return

    for (const row of rows) {
      this.state.modelUsage[row.model] = {
        inputTokens: row.inputTokens ?? 0,
        outputTokens: row.outputTokens ?? 0,
        cacheReadInputTokens: row.cacheReadTokens ?? 0,
        cacheCreationInputTokens: row.cacheWriteTokens ?? 0,
        webSearchRequests: row.webSearchRequests ?? 0,
      }
    }

    // Recalculate totals from restored data
    this.state.totalCostUSD = parseFloat(rows[0].totalCostUsd ?? "0")
    this.state.totalAPIDuration = rows[0].apiDurationMs ?? 0
    this.state.totalToolDuration = rows[0].toolDurationMs ?? 0
    this.state.totalLinesAdded = rows[0].linesAdded ?? 0
    this.state.totalLinesRemoved = rows[0].linesRemoved ?? 0
  }
}
