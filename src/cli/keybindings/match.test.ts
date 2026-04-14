import { describe, it, expect } from "vitest"
import { getKeyName, matchesKeystroke, matchesBinding } from "./match.js"
import { parseKeystroke, parseBindings } from "./parser.js"
import type { InkKey } from "./match.js"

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

describe("getKeyName", () => {
  it("returns 'escape' for escape key", () => {
    expect(getKeyName("", makeKey({ escape: true }))).toBe("escape")
  })

  it("returns 'enter' for return key", () => {
    expect(getKeyName("", makeKey({ return: true }))).toBe("enter")
  })

  it("returns 'tab' for tab key", () => {
    expect(getKeyName("", makeKey({ tab: true }))).toBe("tab")
  })

  it("returns 'backspace' for backspace key", () => {
    expect(getKeyName("", makeKey({ backspace: true }))).toBe("backspace")
  })

  it("returns 'delete' for delete key", () => {
    expect(getKeyName("", makeKey({ delete: true }))).toBe("delete")
  })

  it("returns 'up' for upArrow", () => {
    expect(getKeyName("", makeKey({ upArrow: true }))).toBe("up")
  })

  it("returns 'down' for downArrow", () => {
    expect(getKeyName("", makeKey({ downArrow: true }))).toBe("down")
  })

  it("returns 'left' for leftArrow", () => {
    expect(getKeyName("", makeKey({ leftArrow: true }))).toBe("left")
  })

  it("returns 'right' for rightArrow", () => {
    expect(getKeyName("", makeKey({ rightArrow: true }))).toBe("right")
  })

  it("returns 'pageup' for pageUp", () => {
    expect(getKeyName("", makeKey({ pageUp: true }))).toBe("pageup")
  })

  it("returns 'pagedown' for pageDown", () => {
    expect(getKeyName("", makeKey({ pageDown: true }))).toBe("pagedown")
  })

  it("returns 'home' for home", () => {
    expect(getKeyName("", makeKey({ home: true }))).toBe("home")
  })

  it("returns 'end' for end", () => {
    expect(getKeyName("", makeKey({ end: true }))).toBe("end")
  })

  it("returns lowercase char for single-char input", () => {
    expect(getKeyName("A", makeKey())).toBe("a")
    expect(getKeyName("z", makeKey())).toBe("z")
  })

  it("returns null for empty input with no special keys", () => {
    expect(getKeyName("", makeKey())).toBeNull()
  })

  it("returns null for multi-char input with no special key", () => {
    expect(getKeyName("ab", makeKey())).toBeNull()
  })
})

describe("matchesKeystroke", () => {
  it("matches a simple letter key", () => {
    const target = parseKeystroke("a")
    expect(matchesKeystroke("a", makeKey(), target)).toBe(true)
  })

  it("does not match wrong letter", () => {
    const target = parseKeystroke("a")
    expect(matchesKeystroke("b", makeKey(), target)).toBe(false)
  })

  it("matches ctrl+c", () => {
    const target = parseKeystroke("ctrl+c")
    expect(matchesKeystroke("c", makeKey({ ctrl: true }), target)).toBe(true)
  })

  it("does not match ctrl+c without ctrl", () => {
    const target = parseKeystroke("ctrl+c")
    expect(matchesKeystroke("c", makeKey(), target)).toBe(false)
  })

  it("does not match ctrl+c with extra shift", () => {
    const target = parseKeystroke("ctrl+c")
    expect(matchesKeystroke("c", makeKey({ ctrl: true, shift: true }), target)).toBe(false)
  })

  it("matches ctrl+shift+z", () => {
    const target = parseKeystroke("ctrl+shift+z")
    expect(matchesKeystroke("z", makeKey({ ctrl: true, shift: true }), target)).toBe(true)
  })

  it("matches escape key", () => {
    const target = parseKeystroke("escape")
    expect(matchesKeystroke("", makeKey({ escape: true }), target)).toBe(true)
  })

  it("matches enter key", () => {
    const target = parseKeystroke("enter")
    expect(matchesKeystroke("", makeKey({ return: true }), target)).toBe(true)
  })

  it("matches meta+k (meta is mapped from ink meta)", () => {
    const target = parseKeystroke("meta+k")
    expect(matchesKeystroke("k", makeKey({ meta: true }), target)).toBe(true)
  })

  it("matches alt+x (alt is also mapped from ink meta)", () => {
    const target = parseKeystroke("alt+x")
    expect(matchesKeystroke("x", makeKey({ meta: true }), target)).toBe(true)
  })

  it("matches tab key", () => {
    const target = parseKeystroke("tab")
    expect(matchesKeystroke("", makeKey({ tab: true }), target)).toBe(true)
  })

  it("matches up arrow", () => {
    const target = parseKeystroke("up")
    expect(matchesKeystroke("", makeKey({ upArrow: true }), target)).toBe(true)
  })
})

describe("matchesBinding", () => {
  it("matches a single-keystroke binding", () => {
    const [binding] = parseBindings([
      { context: "Chat", bindings: { "ctrl+c": "chat:cancel" } },
    ])
    expect(binding).toBeDefined()
    expect(matchesBinding("c", makeKey({ ctrl: true }), binding!)).toBe(true)
  })

  it("does not match when key is wrong", () => {
    const [binding] = parseBindings([
      { context: "Chat", bindings: { "ctrl+c": "chat:cancel" } },
    ])
    expect(binding).toBeDefined()
    expect(matchesBinding("x", makeKey({ ctrl: true }), binding!)).toBe(false)
  })

  it("returns false for multi-keystroke chord bindings", () => {
    const [binding] = parseBindings([
      { context: "Chat", bindings: { "ctrl+k ctrl+b": "chat:cancel" } },
    ])
    expect(binding).toBeDefined()
    expect(matchesBinding("k", makeKey({ ctrl: true }), binding!)).toBe(false)
  })

  it("matches escape binding", () => {
    const [binding] = parseBindings([
      { context: "Global", bindings: { "escape": "app:interrupt" } },
    ])
    expect(binding).toBeDefined()
    expect(matchesBinding("", makeKey({ escape: true }), binding!)).toBe(true)
  })
})
