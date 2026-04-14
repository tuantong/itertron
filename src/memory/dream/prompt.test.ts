import { describe, it, expect } from "vitest"
import { buildConsolidationPrompt } from "./prompt.js"

describe("buildConsolidationPrompt", () => {
  it("includes all four phases", () => {
    const prompt = buildConsolidationPrompt({ sessionCount: 5, sessionIds: ["s1", "s2"] })
    expect(prompt).toContain("Phase 1")
    expect(prompt).toContain("Orient")
    expect(prompt).toContain("Phase 2")
    expect(prompt).toContain("Gather")
    expect(prompt).toContain("Phase 3")
    expect(prompt).toContain("Consolidate")
    expect(prompt).toContain("Phase 4")
    expect(prompt).toContain("Prune")
  })

  it("includes session count", () => {
    const prompt = buildConsolidationPrompt({ sessionCount: 7, sessionIds: ["s1"] })
    expect(prompt).toContain("7")
  })

  it("includes session IDs", () => {
    const prompt = buildConsolidationPrompt({ sessionCount: 2, sessionIds: ["abc-123", "def-456"] })
    expect(prompt).toContain("abc-123")
    expect(prompt).toContain("def-456")
  })
})
