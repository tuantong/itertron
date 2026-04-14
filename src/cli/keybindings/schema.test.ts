import { describe, it, expect } from "vitest"
import { KEYBINDING_CONTEXTS, KEYBINDING_ACTIONS, KEYBINDING_CONTEXT_DESCRIPTIONS } from "./schema.js"

describe("keybinding schema", () => {
  it("has 18 contexts", () => {
    expect(KEYBINDING_CONTEXTS).toHaveLength(18)
  })

  it("has descriptions for every context", () => {
    for (const ctx of KEYBINDING_CONTEXTS) {
      expect(KEYBINDING_CONTEXT_DESCRIPTIONS[ctx]).toBeDefined()
    }
  })

  it("has 70+ actions", () => {
    expect(KEYBINDING_ACTIONS.length).toBeGreaterThanOrEqual(70)
  })

  it("actions follow namespace:action format", () => {
    for (const action of KEYBINDING_ACTIONS) {
      expect(action).toMatch(/^[a-zA-Z]+:[a-zA-Z]+$/)
    }
  })
})
