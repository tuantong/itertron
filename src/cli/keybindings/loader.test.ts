import { describe, it, expect } from "vitest"
import { loadKeybindingsFromJson, mergeBindings, loadKeybindingsFromFile } from "./loader.js"
import { DEFAULT_BINDINGS } from "./defaultBindings.js"
import { parseBindings } from "./parser.js"
import { resolveKey } from "./resolver.js"
import type { InkKey } from "./match.js"

/** Create a minimal InkKey with all booleans false by default */
function makeKey(overrides: Partial<InkKey> = {}): InkKey {
  return {
    ctrl: false, shift: false, meta: false, super: false,
    escape: false, return: false, tab: false, backspace: false,
    delete: false, upArrow: false, downArrow: false, leftArrow: false,
    rightArrow: false, pageUp: false, pageDown: false, home: false, end: false,
    ...overrides,
  }
}

// ── loadKeybindingsFromJson ────────────────────────────────────────────────

describe("loadKeybindingsFromJson — happy path", () => {
  it("parses an array of blocks", () => {
    const json = JSON.stringify([
      { context: "Global", bindings: { "ctrl+c": "app:interrupt" } },
    ])
    const { blocks, warnings } = loadKeybindingsFromJson(json)
    expect(warnings).toHaveLength(0)
    expect(blocks).toHaveLength(1)
    expect(blocks[0]!.context).toBe("Global")
    expect(blocks[0]!.bindings["ctrl+c"]).toBe("app:interrupt")
  })

  it("parses an object with a `bindings` array", () => {
    const json = JSON.stringify({
      bindings: [
        { context: "Chat", bindings: { "enter": "chat:submit" } },
      ],
    })
    const { blocks, warnings } = loadKeybindingsFromJson(json)
    expect(warnings).toHaveLength(0)
    expect(blocks).toHaveLength(1)
    expect(blocks[0]!.context).toBe("Chat")
  })

  it("allows null values (null unbind)", () => {
    const json = JSON.stringify([
      { context: "Global", bindings: { "ctrl+c": null } },
    ])
    const { blocks, warnings } = loadKeybindingsFromJson(json)
    expect(warnings).toHaveLength(0)
    expect(blocks[0]!.bindings["ctrl+c"]).toBeNull()
  })

  it("returns empty blocks for an empty array", () => {
    const { blocks, warnings } = loadKeybindingsFromJson("[]")
    expect(blocks).toHaveLength(0)
    expect(warnings).toHaveLength(0)
  })
})

describe("loadKeybindingsFromJson — invalid input", () => {
  it("returns warning for invalid JSON", () => {
    const { blocks, warnings } = loadKeybindingsFromJson("not json {{{")
    expect(blocks).toHaveLength(0)
    expect(warnings.length).toBeGreaterThan(0)
    expect(warnings[0]).toMatch(/Invalid JSON/i)
  })

  it("returns warning for JSON that is not array or object-with-bindings", () => {
    const { blocks, warnings } = loadKeybindingsFromJson('"just a string"')
    expect(blocks).toHaveLength(0)
    expect(warnings.length).toBeGreaterThan(0)
  })

  it("skips blocks with unknown context and emits a warning", () => {
    const json = JSON.stringify([
      { context: "NonExistentContext", bindings: { "ctrl+c": "foo" } },
      { context: "Global", bindings: { "ctrl+l": "app:redraw" } },
    ])
    const { blocks, warnings } = loadKeybindingsFromJson(json)
    expect(blocks).toHaveLength(1)
    expect(blocks[0]!.context).toBe("Global")
    expect(warnings.length).toBe(1)
    expect(warnings[0]).toMatch(/NonExistentContext/)
  })

  it("skips blocks missing a context field", () => {
    const json = JSON.stringify([
      { bindings: { "ctrl+c": "app:interrupt" } },
    ])
    const { blocks, warnings } = loadKeybindingsFromJson(json)
    expect(blocks).toHaveLength(0)
    expect(warnings.length).toBeGreaterThan(0)
  })

  it("skips blocks missing a bindings field", () => {
    const json = JSON.stringify([
      { context: "Global" },
    ])
    const { blocks, warnings } = loadKeybindingsFromJson(json)
    expect(blocks).toHaveLength(0)
    expect(warnings.length).toBeGreaterThan(0)
  })

  it("skips binding entries with invalid values (number)", () => {
    const json = JSON.stringify([
      { context: "Global", bindings: { "ctrl+c": 42, "ctrl+d": "app:exit" } },
    ])
    const { blocks, warnings } = loadKeybindingsFromJson(json)
    expect(blocks).toHaveLength(1)
    expect(blocks[0]!.bindings["ctrl+c"]).toBeUndefined()
    expect(blocks[0]!.bindings["ctrl+d"]).toBe("app:exit")
    expect(warnings.length).toBeGreaterThan(0)
  })
})

// ── mergeBindings ──────────────────────────────────────────────────────────

describe("mergeBindings", () => {
  it("concatenates defaults and overrides", () => {
    const defaults = DEFAULT_BINDINGS
    const overrides = [
      { context: "Global" as const, bindings: { "ctrl+c": "custom:action" } },
    ]
    const merged = mergeBindings(defaults, overrides)
    // merged should have all default blocks plus the override block at the end
    expect(merged.length).toBe(defaults.length + 1)
    expect(merged[merged.length - 1]!.bindings["ctrl+c"]).toBe("custom:action")
  })

  it("user override wins over default (last-write-wins in resolver)", () => {
    const defaults = parseBindings(DEFAULT_BINDINGS)
    const overrides = [
      { context: "Global" as const, bindings: { "ctrl+c": "custom:action" } },
    ]
    const merged = parseBindings(mergeBindings(DEFAULT_BINDINGS, overrides))
    const result = resolveKey("c", makeKey({ ctrl: true }), ["Global"], merged)
    // Override appears last, so it should win
    expect(result).toEqual({ type: "match", action: "custom:action" })
  })

  it("null unbind prevents action from resolving", () => {
    const overrides = [
      { context: "Global" as const, bindings: { "ctrl+c": null } },
    ]
    const merged = parseBindings(mergeBindings(DEFAULT_BINDINGS, overrides))
    const result = resolveKey("c", makeKey({ ctrl: true }), ["Global"], merged)
    expect(result).toEqual({ type: "unbound" })
  })

  it("merges multiple override arrays", () => {
    const over1 = [{ context: "Global" as const, bindings: { "ctrl+c": "first" } }]
    const over2 = [{ context: "Global" as const, bindings: { "ctrl+c": "second" } }]
    const merged = parseBindings(mergeBindings(DEFAULT_BINDINGS, over1, over2))
    const result = resolveKey("c", makeKey({ ctrl: true }), ["Global"], merged)
    // over2 is last, so "second" wins
    expect(result).toEqual({ type: "match", action: "second" })
  })

  it("works with empty overrides", () => {
    const merged = mergeBindings(DEFAULT_BINDINGS)
    expect(merged).toEqual(DEFAULT_BINDINGS)
  })
})

// ── loadKeybindingsFromFile ────────────────────────────────────────────────

describe("loadKeybindingsFromFile", () => {
  it("returns empty blocks when file does not exist (readFile returns null)", () => {
    const readFile = (_path: string) => null
    const { blocks, warnings } = loadKeybindingsFromFile(readFile, "/no/such/file.json")
    expect(blocks).toHaveLength(0)
    expect(warnings).toHaveLength(0)
  })

  it("parses valid JSON from file", () => {
    const content = JSON.stringify([
      { context: "Chat", bindings: { "ctrl+s": "chat:stash" } },
    ])
    const readFile = (_path: string) => content
    const { blocks, warnings } = loadKeybindingsFromFile(readFile, "/some/path.json")
    expect(warnings).toHaveLength(0)
    expect(blocks).toHaveLength(1)
    expect(blocks[0]!.context).toBe("Chat")
  })

  it("returns warning for invalid JSON from file", () => {
    const readFile = (_path: string) => "INVALID JSON"
    const { blocks, warnings } = loadKeybindingsFromFile(readFile, "/bad.json")
    expect(blocks).toHaveLength(0)
    expect(warnings.length).toBeGreaterThan(0)
  })

  it("returns warning when readFile throws", () => {
    const readFile = (_path: string): string | null => {
      throw new Error("permission denied")
    }
    const { blocks, warnings } = loadKeybindingsFromFile(readFile, "/locked.json")
    expect(blocks).toHaveLength(0)
    expect(warnings.length).toBeGreaterThan(0)
    expect(warnings[0]).toMatch(/permission denied/)
  })

  it("passes the correct path to readFile", () => {
    let receivedPath = ""
    const readFile = (path: string) => {
      receivedPath = path
      return "[]"
    }
    loadKeybindingsFromFile(readFile, "/expected/path.json")
    expect(receivedPath).toBe("/expected/path.json")
  })
})
