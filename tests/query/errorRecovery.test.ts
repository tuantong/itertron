import { describe, it, expect } from "vitest"
import {
  isMaxOutputTokensStop,
  shouldEscalateMaxTokens,
  buildMaxTokensRecoveryMessage,
  MAX_OUTPUT_TOKENS_RECOVERY_LIMIT,
  ESCALATED_MAX_TOKENS,
} from "../../src/query/errorRecovery.js"

describe("errorRecovery", () => {
  describe("isMaxOutputTokensStop", () => {
    it("returns true for max_tokens stop reason", () => {
      expect(isMaxOutputTokensStop("max_tokens")).toBe(true)
    })
    it("returns false for end_turn", () => {
      expect(isMaxOutputTokensStop("end_turn")).toBe(false)
    })
    it("returns false for undefined", () => {
      expect(isMaxOutputTokensStop(undefined)).toBe(false)
    })
  })

  describe("shouldEscalateMaxTokens", () => {
    it("returns true when no override set yet", () => {
      expect(shouldEscalateMaxTokens(undefined)).toBe(true)
    })
    it("returns false when already escalated", () => {
      expect(shouldEscalateMaxTokens(64000)).toBe(false)
    })
  })

  describe("buildMaxTokensRecoveryMessage", () => {
    it("returns a user message with resume instruction", () => {
      const msg = buildMaxTokensRecoveryMessage()
      expect(msg.role).toBe("user")
      expect(msg.content[0].type).toBe("text")
      expect((msg.content[0] as { type: "text"; text: string }).text).toContain("resume")
    })
  })

  describe("constants", () => {
    it("MAX_OUTPUT_TOKENS_RECOVERY_LIMIT is 3", () => {
      expect(MAX_OUTPUT_TOKENS_RECOVERY_LIMIT).toBe(3)
    })
    it("ESCALATED_MAX_TOKENS is 64000", () => {
      expect(ESCALATED_MAX_TOKENS).toBe(64000)
    })
  })
})
