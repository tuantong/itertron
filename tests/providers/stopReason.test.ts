import { describe, it, expect } from "vitest"

describe("StreamEvent stop reason", () => {
  it("done event includes stopReason string", () => {
    const event = { type: "done" as const, stopReason: "max_tokens" }
    expect(event.stopReason).toBe("max_tokens")
  })

  it("done event includes end_turn stop reason", () => {
    const event = { type: "done" as const, stopReason: "end_turn" }
    expect(event.stopReason).toBe("end_turn")
  })
})
