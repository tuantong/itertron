import { describe, it, expect } from "vitest"
import { DEFAULT_BINDINGS } from "./defaultBindings.js"
import { KEYBINDING_CONTEXTS } from "./schema.js"
import { parseBindings } from "./parser.js"

describe("DEFAULT_BINDINGS structure", () => {
  it("is non-empty", () => {
    expect(DEFAULT_BINDINGS.length).toBeGreaterThan(0)
  })

  it("covers all 18 contexts", () => {
    const coveredContexts = new Set(DEFAULT_BINDINGS.map(b => b.context))
    for (const ctx of KEYBINDING_CONTEXTS) {
      expect(coveredContexts.has(ctx)).toBe(true)
    }
  })

  it("all contexts are valid KeybindingContextName values", () => {
    const validContexts = new Set<string>(KEYBINDING_CONTEXTS)
    for (const block of DEFAULT_BINDINGS) {
      expect(validContexts.has(block.context)).toBe(true)
    }
  })

  it("each block has at least one binding", () => {
    for (const block of DEFAULT_BINDINGS) {
      expect(Object.keys(block.bindings).length).toBeGreaterThan(0)
    }
  })
})

describe("DEFAULT_BINDINGS required actions", () => {
  it("has ctrl+c bound to app:interrupt in Global", () => {
    const globalBlock = DEFAULT_BINDINGS.find(b => b.context === "Global")
    expect(globalBlock).toBeDefined()
    expect(globalBlock!.bindings["ctrl+c"]).toBe("app:interrupt")
  })

  it("has ctrl+d bound to app:exit in Global", () => {
    const globalBlock = DEFAULT_BINDINGS.find(b => b.context === "Global")
    expect(globalBlock).toBeDefined()
    expect(globalBlock!.bindings["ctrl+d"]).toBe("app:exit")
  })

  it("has ctrl+r bound to history:search in Global", () => {
    const globalBlock = DEFAULT_BINDINGS.find(b => b.context === "Global")
    expect(globalBlock).toBeDefined()
    expect(globalBlock!.bindings["ctrl+r"]).toBe("history:search")
  })

  it("has enter bound to chat:submit in Chat", () => {
    const chatBlock = DEFAULT_BINDINGS.find(b => b.context === "Chat")
    expect(chatBlock).toBeDefined()
    expect(chatBlock!.bindings["enter"]).toBe("chat:submit")
  })

  it("has escape bound to chat:cancel in Chat", () => {
    const chatBlock = DEFAULT_BINDINGS.find(b => b.context === "Chat")
    expect(chatBlock).toBeDefined()
    expect(chatBlock!.bindings["escape"]).toBe("chat:cancel")
  })

  it("has tab bound to autocomplete:accept in Autocomplete", () => {
    const block = DEFAULT_BINDINGS.find(b => b.context === "Autocomplete")
    expect(block).toBeDefined()
    expect(block!.bindings["tab"]).toBe("autocomplete:accept")
  })

  it("has escape bound to autocomplete:dismiss in Autocomplete", () => {
    const block = DEFAULT_BINDINGS.find(b => b.context === "Autocomplete")
    expect(block).toBeDefined()
    expect(block!.bindings["escape"]).toBe("autocomplete:dismiss")
  })
})

describe("DEFAULT_BINDINGS parseability", () => {
  it("parseBindings succeeds with no errors", () => {
    expect(() => parseBindings(DEFAULT_BINDINGS)).not.toThrow()
  })

  it("produces a non-empty list of ParsedBindings", () => {
    const parsed = parseBindings(DEFAULT_BINDINGS)
    expect(parsed.length).toBeGreaterThan(0)
  })

  it("has at least one chord binding (multi-keystroke)", () => {
    const parsed = parseBindings(DEFAULT_BINDINGS)
    const chords = parsed.filter(b => b.chord.length > 1)
    expect(chords.length).toBeGreaterThan(0)
  })

  it("chord binding ctrl+x ctrl+k exists in Chat", () => {
    const chatBlock = DEFAULT_BINDINGS.find(b => b.context === "Chat")
    expect(chatBlock).toBeDefined()
    expect(chatBlock!.bindings["ctrl+x ctrl+k"]).toBe("chat:killAgents")
  })
})
