// tests/query/types.test.ts
import { describe, it, expect } from "vitest"
import type { TerminalReason, ContinueReason, QueryState } from "../../src/query/types.js"

describe("query types", () => {
  it("TerminalReason includes stop_hook_prevented", () => {
    const reason: TerminalReason = "stop_hook_prevented"
    expect(reason).toBe("stop_hook_prevented")
  })

  it("ContinueReason includes max_output_tokens_escalate", () => {
    const reason: ContinueReason = "max_output_tokens_escalate"
    expect(reason).toBe("max_output_tokens_escalate")
  })

  it("ContinueReason includes stop_hook_blocking", () => {
    const reason: ContinueReason = "stop_hook_blocking"
    expect(reason).toBe("stop_hook_blocking")
  })

  it("ContinueReason includes token_budget_continuation", () => {
    const reason: ContinueReason = "token_budget_continuation"
    expect(reason).toBe("token_budget_continuation")
  })

  it("QueryState has maxOutputTokensOverride", () => {
    const state: QueryState = {
      messages: [],
      turnCount: 0,
      recoveryCount: 0,
      hasAttemptedReactiveCompact: false,
      autoCompactTracking: { compacted: false, turnCounter: 0, consecutiveFailures: 0 },
      maxOutputTokensOverride: undefined,
      stopHookActive: false,
      lastStopReason: undefined,
    }
    expect(state.maxOutputTokensOverride).toBeUndefined()
  })
})
