import { describe, it, expect } from "vitest"
import { snipHistory } from "./snipHistory.js"
import type { StreamMessage } from "../../providers/types.js"
import type { CompactionDeps } from "./types.js"

function msg(role: "user" | "assistant", text: string): StreamMessage {
  return { role, content: [{ type: "text", text }] }
}

const deps: CompactionDeps = {
  estimateTokens: (text: string) => text.length,
  getContextWindow: () => 100,
  summarize: async () => "summary",
}

describe("snipHistory", () => {
  it("returns messages unchanged when under budget", () => {
    const messages = [msg("user", "hi"), msg("assistant", "hello")]
    const result = snipHistory(messages, 100, deps)
    expect(result.messages).toEqual(messages)
    expect(result.snipped).toBe(false)
    expect(result.messagesRemoved).toBe(0)
  })

  it("drops oldest messages when over budget", () => {
    const messages = [
      msg("user", "a".repeat(50)),
      msg("assistant", "b".repeat(50)),
      msg("user", "c".repeat(30)),
    ]
    const result = snipHistory(messages, 100, deps)
    expect(result.snipped).toBe(true)
    expect(result.messagesRemoved).toBeGreaterThan(0)
    expect(result.messages.length).toBeLessThan(messages.length)
  })

  it("always preserves at least the last 2 messages", () => {
    const messages = [
      msg("user", "a".repeat(200)),
      msg("assistant", "b".repeat(200)),
    ]
    const result = snipHistory(messages, 10, deps)
    expect(result.messages).toHaveLength(2)
    expect(result.snipped).toBe(false)
  })

  it("preserves the first system-like user message when possible", () => {
    const messages = [
      msg("user", "[summary]"),
      msg("assistant", "a".repeat(20)),
      msg("user", "b".repeat(20)),
      msg("assistant", "c".repeat(20)),
      msg("user", "d".repeat(20)),
      msg("assistant", "e".repeat(20)),
    ]
    const result = snipHistory(messages, 80, deps)
    expect(result.snipped).toBe(true)
    expect(result.messages[result.messages.length - 1]).toEqual(messages[messages.length - 1])
    expect(result.messages[result.messages.length - 2]).toEqual(messages[messages.length - 2])
  })

  it("returns correct tokensFreed count", () => {
    const messages = [
      msg("user", "a".repeat(50)),
      msg("assistant", "b".repeat(50)),
      msg("user", "c".repeat(10)),
    ]
    const result = snipHistory(messages, 70, deps)
    expect(result.tokensFreed).toBeGreaterThan(0)
  })
})
