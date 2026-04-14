import { describe, it, expect } from "vitest"
import { resolveKey, resolveKeyWithChordState, getBindingDisplayText, keystrokesEqual } from "./resolver.js"
import { parseBindings, parseKeystroke } from "./parser.js"
import type { InkKey } from "./match.js"
import type { ParsedKeystroke } from "./types.js"

/** Create a minimal InkKey with all booleans false by default */
function makeKey(overrides: Partial<InkKey> = {}): InkKey {
  return {
    ctrl: false,
    shift: false,
    meta: false,
    super: false,
    escape: false,
    return: false,
    tab: false,
    backspace: false,
    delete: false,
    upArrow: false,
    downArrow: false,
    leftArrow: false,
    rightArrow: false,
    pageUp: false,
    pageDown: false,
    home: false,
    end: false,
    ...overrides,
  }
}

const testBindings = parseBindings([
  {
    context: "Global",
    bindings: {
      "ctrl+c": "app:interrupt",
      "ctrl+d": "app:exit",
    },
  },
  {
    context: "Chat",
    bindings: {
      "escape": "chat:cancel",
      "enter": "chat:submit",
      "ctrl+x ctrl+k": "chat:killAgents",
    },
  },
  {
    context: "Autocomplete",
    bindings: {
      "tab": "autocomplete:accept",
      "escape": "autocomplete:dismiss",
    },
  },
])

describe("keystrokesEqual", () => {
  it("considers alt and meta equivalent", () => {
    const a: ParsedKeystroke = { key: "k", ctrl: false, alt: true, shift: false, meta: false, super: false }
    const b: ParsedKeystroke = { key: "k", ctrl: false, alt: false, shift: false, meta: true, super: false }
    expect(keystrokesEqual(a, b)).toBe(true)
  })

  it("is true for identical keystrokes", () => {
    const a = parseKeystroke("ctrl+shift+a")
    expect(keystrokesEqual(a, a)).toBe(true)
  })

  it("is false for different keys", () => {
    const a = parseKeystroke("ctrl+a")
    const b = parseKeystroke("ctrl+b")
    expect(keystrokesEqual(a, b)).toBe(false)
  })

  it("is false for different modifiers", () => {
    const a = parseKeystroke("ctrl+a")
    const b = parseKeystroke("a")
    expect(keystrokesEqual(a, b)).toBe(false)
  })
})

describe("resolveKey", () => {
  it("returns match for ctrl+c in Global context", () => {
    const result = resolveKey("c", makeKey({ ctrl: true }), ["Global"], testBindings)
    expect(result).toEqual({ type: "match", action: "app:interrupt" })
  })

  it("returns none when no binding matches", () => {
    const result = resolveKey("z", makeKey(), ["Global"], testBindings)
    expect(result).toEqual({ type: "none" })
  })

  it("returns unbound for null-action binding", () => {
    const bindings = parseBindings([
      { context: "Global", bindings: { "ctrl+c": null } },
    ])
    const result = resolveKey("c", makeKey({ ctrl: true }), ["Global"], bindings)
    expect(result).toEqual({ type: "unbound" })
  })

  it("filters by active contexts — inactive context not matched", () => {
    // Chat context not in active contexts
    const result = resolveKey("", makeKey({ escape: true }), ["Global"], testBindings)
    expect(result).toEqual({ type: "none" })
  })

  it("matches from multiple active contexts", () => {
    const result = resolveKey("", makeKey({ escape: true }), ["Global", "Chat"], testBindings)
    expect(result).toEqual({ type: "match", action: "chat:cancel" })
  })

  it("last binding wins when same key bound in two active contexts", () => {
    const bindings = parseBindings([
      { context: "Global", bindings: { "escape": "global:dismiss" } },
      { context: "Chat", bindings: { "escape": "chat:cancel" } },
    ])
    const result = resolveKey("", makeKey({ escape: true }), ["Global", "Chat"], bindings)
    // Chat binding comes later in the array, so it wins
    expect(result).toEqual({ type: "match", action: "chat:cancel" })
  })

  it("later null-override unbinds an earlier binding", () => {
    const bindings = parseBindings([
      { context: "Global", bindings: { "ctrl+c": "app:interrupt" } },
      { context: "Global", bindings: { "ctrl+c": null } },
    ])
    const result = resolveKey("c", makeKey({ ctrl: true }), ["Global"], bindings)
    expect(result).toEqual({ type: "unbound" })
  })

  it("ignores multi-keystroke chord bindings", () => {
    // ctrl+x ctrl+k is a chord, should not match on single ctrl+x
    const result = resolveKey("x", makeKey({ ctrl: true }), ["Chat"], testBindings)
    expect(result).toEqual({ type: "none" })
  })
})

describe("resolveKeyWithChordState — no pending", () => {
  it("returns match for simple single-key binding", () => {
    const result = resolveKeyWithChordState("c", makeKey({ ctrl: true }), ["Global"], testBindings, null)
    expect(result).toEqual({ type: "match", action: "app:interrupt" })
  })

  it("returns none when no binding matches", () => {
    const result = resolveKeyWithChordState("z", makeKey(), ["Global"], testBindings, null)
    expect(result).toEqual({ type: "none" })
  })

  it("returns chord_started when key is a chord prefix", () => {
    // ctrl+x is a prefix of ctrl+x ctrl+k
    const result = resolveKeyWithChordState("x", makeKey({ ctrl: true }), ["Chat"], testBindings, null)
    expect(result.type).toBe("chord_started")
    if (result.type === "chord_started") {
      expect(result.pending).toHaveLength(1)
      expect(result.pending[0]!.key).toBe("x")
      expect(result.pending[0]!.ctrl).toBe(true)
    }
  })

  it("returns unbound for null-action binding", () => {
    const bindings = parseBindings([
      { context: "Global", bindings: { "ctrl+c": null } },
    ])
    const result = resolveKeyWithChordState("c", makeKey({ ctrl: true }), ["Global"], bindings, null)
    expect(result).toEqual({ type: "unbound" })
  })
})

describe("resolveKeyWithChordState — with pending chord", () => {
  it("completes chord and returns match", () => {
    const ctrlX = parseKeystroke("ctrl+x")
    const result = resolveKeyWithChordState("k", makeKey({ ctrl: true }), ["Chat"], testBindings, [ctrlX])
    expect(result).toEqual({ type: "match", action: "chat:killAgents" })
  })

  it("cancels chord on escape", () => {
    const ctrlX = parseKeystroke("ctrl+x")
    const result = resolveKeyWithChordState("", makeKey({ escape: true }), ["Chat"], testBindings, [ctrlX])
    expect(result).toEqual({ type: "chord_cancelled" })
  })

  it("cancels chord on wrong second key", () => {
    const ctrlX = parseKeystroke("ctrl+x")
    // ctrl+x ctrl+z is not bound
    const result = resolveKeyWithChordState("z", makeKey({ ctrl: true }), ["Chat"], testBindings, [ctrlX])
    expect(result).toEqual({ type: "chord_cancelled" })
  })

  it("null-override on chord prefix does not enter chord-wait", () => {
    // Override ctrl+x to null, so the prefix should not trigger chord_started
    const bindings = parseBindings([
      { context: "Chat", bindings: { "ctrl+x ctrl+k": "chat:killAgents" } },
      { context: "Chat", bindings: { "ctrl+x ctrl+k": null } },
    ])
    // With the chord null-overridden, ctrl+x should yield none (no live longer chords)
    const result = resolveKeyWithChordState("x", makeKey({ ctrl: true }), ["Chat"], bindings, null)
    // No live longer chord exists (the only longer chord was unbound), so none
    expect(result).toEqual({ type: "none" })
  })
})

describe("getBindingDisplayText", () => {
  it("returns chord string for a known action", () => {
    const result = getBindingDisplayText("app:interrupt", "Global", testBindings)
    expect(result).toBe("ctrl+c")
  })

  it("returns null if action not bound in context", () => {
    const result = getBindingDisplayText("app:interrupt", "Chat", testBindings)
    expect(result).toBeNull()
  })

  it("returns null when action was overridden away", () => {
    const bindings = parseBindings([
      { context: "Global", bindings: { "ctrl+c": "app:interrupt" } },
      { context: "Global", bindings: { "ctrl+c": "something:else" } },
    ])
    const result = getBindingDisplayText("app:interrupt", "Global", bindings)
    expect(result).toBeNull()
  })

  it("returns chord string for multi-keystroke chord", () => {
    const result = getBindingDisplayText("chat:killAgents", "Chat", testBindings)
    expect(result).toBe("ctrl+x ctrl+k")
  })
})
