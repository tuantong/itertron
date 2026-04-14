import { describe, it, expect } from "vitest"
import {
  parseKeystroke,
  parseChord,
  parseBindings,
  keystrokeToString,
  chordToString,
} from "./parser.js"
import type { KeybindingBlock } from "./types.js"

describe("parseKeystroke", () => {
  it("parses a simple lowercase letter", () => {
    const ks = parseKeystroke("a")
    expect(ks.key).toBe("a")
    expect(ks.ctrl).toBe(false)
    expect(ks.alt).toBe(false)
    expect(ks.shift).toBe(false)
    expect(ks.meta).toBe(false)
    expect(ks.super).toBe(false)
  })

  it("parses ctrl modifier", () => {
    const ks = parseKeystroke("ctrl+c")
    expect(ks.key).toBe("c")
    expect(ks.ctrl).toBe(true)
    expect(ks.alt).toBe(false)
    expect(ks.shift).toBe(false)
  })

  it("parses alt modifier", () => {
    const ks = parseKeystroke("alt+x")
    expect(ks.key).toBe("x")
    expect(ks.alt).toBe(true)
    expect(ks.ctrl).toBe(false)
  })

  it("parses shift modifier", () => {
    const ks = parseKeystroke("shift+a")
    expect(ks.key).toBe("a")
    expect(ks.shift).toBe(true)
  })

  it("parses meta modifier", () => {
    const ks = parseKeystroke("meta+k")
    expect(ks.key).toBe("k")
    expect(ks.meta).toBe(true)
  })

  it("parses super modifier", () => {
    const ks = parseKeystroke("super+k")
    expect(ks.key).toBe("k")
    expect(ks.super).toBe(true)
  })

  it("parses cmd as alias for meta", () => {
    const ks = parseKeystroke("cmd+k")
    expect(ks.key).toBe("k")
    expect(ks.meta).toBe(true)
  })

  it("parses win as alias for super", () => {
    const ks = parseKeystroke("win+k")
    expect(ks.key).toBe("k")
    expect(ks.super).toBe(true)
  })

  it("parses opt as alias for alt", () => {
    const ks = parseKeystroke("opt+x")
    expect(ks.key).toBe("x")
    expect(ks.alt).toBe(true)
  })

  it("parses multiple modifiers", () => {
    const ks = parseKeystroke("ctrl+shift+z")
    expect(ks.key).toBe("z")
    expect(ks.ctrl).toBe(true)
    expect(ks.shift).toBe(true)
    expect(ks.alt).toBe(false)
  })

  it("parses special key: escape", () => {
    const ks = parseKeystroke("escape")
    expect(ks.key).toBe("escape")
  })

  it("parses special key: esc alias", () => {
    const ks = parseKeystroke("esc")
    expect(ks.key).toBe("escape")
  })

  it("parses special key: enter", () => {
    const ks = parseKeystroke("enter")
    expect(ks.key).toBe("enter")
  })

  it("parses special key: return alias", () => {
    const ks = parseKeystroke("return")
    expect(ks.key).toBe("enter")
  })

  it("parses special key: tab", () => {
    const ks = parseKeystroke("tab")
    expect(ks.key).toBe("tab")
  })

  it("parses special key: backspace", () => {
    const ks = parseKeystroke("backspace")
    expect(ks.key).toBe("backspace")
  })

  it("parses special key: delete", () => {
    const ks = parseKeystroke("delete")
    expect(ks.key).toBe("delete")
  })

  it("parses arrow keys", () => {
    expect(parseKeystroke("up").key).toBe("up")
    expect(parseKeystroke("down").key).toBe("down")
    expect(parseKeystroke("left").key).toBe("left")
    expect(parseKeystroke("right").key).toBe("right")
  })

  it("parses pageup/pagedown/home/end", () => {
    expect(parseKeystroke("pageup").key).toBe("pageup")
    expect(parseKeystroke("pagedown").key).toBe("pagedown")
    expect(parseKeystroke("home").key).toBe("home")
    expect(parseKeystroke("end").key).toBe("end")
  })

  it("normalizes key to lowercase", () => {
    const ks = parseKeystroke("A")
    expect(ks.key).toBe("a")
  })

  it("parses space key literal", () => {
    const ks = parseKeystroke("space")
    expect(ks.key).toBe(" ")
  })
})

describe("parseChord", () => {
  it("parses a single keystroke chord", () => {
    const chord = parseChord("ctrl+c")
    expect(chord).toHaveLength(1)
    expect(chord[0]!.ctrl).toBe(true)
    expect(chord[0]!.key).toBe("c")
  })

  it("parses a multi-keystroke chord", () => {
    const chord = parseChord("ctrl+k ctrl+b")
    expect(chord).toHaveLength(2)
    expect(chord[0]!.ctrl).toBe(true)
    expect(chord[0]!.key).toBe("k")
    expect(chord[1]!.ctrl).toBe(true)
    expect(chord[1]!.key).toBe("b")
  })

  it("parses space literal in chord", () => {
    const chord = parseChord("ctrl+space")
    expect(chord).toHaveLength(1)
    expect(chord[0]!.key).toBe(" ")
    expect(chord[0]!.ctrl).toBe(true)
  })
})

describe("parseBindings", () => {
  it("converts blocks to a flat list of ParsedBinding", () => {
    const blocks: KeybindingBlock[] = [
      {
        context: "Chat",
        bindings: {
          "ctrl+c": "chat:cancel",
          "ctrl+enter": "chat:submit",
        },
      },
    ]
    const bindings = parseBindings(blocks)
    expect(bindings).toHaveLength(2)
    expect(bindings[0]!.context).toBe("Chat")
    expect(bindings[0]!.action).toBe("chat:cancel")
    expect(bindings[0]!.chord[0]!.ctrl).toBe(true)
    expect(bindings[0]!.chord[0]!.key).toBe("c")
  })

  it("handles null actions (unbound)", () => {
    const blocks: KeybindingBlock[] = [
      {
        context: "Global",
        bindings: {
          "ctrl+c": null,
        },
      },
    ]
    const bindings = parseBindings(blocks)
    expect(bindings).toHaveLength(1)
    expect(bindings[0]!.action).toBeNull()
  })

  it("handles multiple blocks", () => {
    const blocks: KeybindingBlock[] = [
      { context: "Chat", bindings: { "ctrl+c": "chat:cancel" } },
      { context: "Global", bindings: { "ctrl+q": "app:exit" } },
    ]
    const bindings = parseBindings(blocks)
    expect(bindings).toHaveLength(2)
    expect(bindings[0]!.context).toBe("Chat")
    expect(bindings[1]!.context).toBe("Global")
  })

  it("handles empty blocks", () => {
    const bindings = parseBindings([])
    expect(bindings).toHaveLength(0)
  })
})

describe("keystrokeToString", () => {
  it("round-trips a simple key", () => {
    const ks = parseKeystroke("a")
    expect(keystrokeToString(ks)).toBe("a")
  })

  it("round-trips ctrl+c", () => {
    const ks = parseKeystroke("ctrl+c")
    expect(keystrokeToString(ks)).toBe("ctrl+c")
  })

  it("round-trips ctrl+shift+z", () => {
    const ks = parseKeystroke("ctrl+shift+z")
    expect(keystrokeToString(ks)).toBe("ctrl+shift+z")
  })

  it("includes meta in output", () => {
    const ks = parseKeystroke("meta+k")
    expect(keystrokeToString(ks)).toBe("meta+k")
  })

  it("includes alt in output", () => {
    const ks = parseKeystroke("alt+x")
    expect(keystrokeToString(ks)).toBe("alt+x")
  })

  it("includes super in output", () => {
    const ks = parseKeystroke("super+k")
    expect(keystrokeToString(ks)).toBe("super+k")
  })

  it("outputs space key as space", () => {
    const ks = parseKeystroke("space")
    expect(keystrokeToString(ks)).toBe("space")
  })
})

describe("chordToString", () => {
  it("round-trips a single keystroke", () => {
    const chord = parseChord("ctrl+c")
    expect(chordToString(chord)).toBe("ctrl+c")
  })

  it("round-trips a multi-keystroke chord", () => {
    const chord = parseChord("ctrl+k ctrl+b")
    expect(chordToString(chord)).toBe("ctrl+k ctrl+b")
  })
})
