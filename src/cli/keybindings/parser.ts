import type { ParsedKeystroke, Chord, ParsedBinding, KeybindingBlock } from "./types.js"

/** Modifier token aliases → canonical modifier name */
const MODIFIER_ALIASES: Record<string, string> = {
  ctrl: "ctrl",
  control: "ctrl",
  alt: "alt",
  opt: "alt",
  option: "alt",
  shift: "shift",
  meta: "meta",
  cmd: "meta",
  command: "meta",
  super: "super",
  win: "super",
  windows: "super",
}

/** Special key aliases → canonical key name */
const KEY_ALIASES: Record<string, string> = {
  esc: "escape",
  escape: "escape",
  return: "enter",
  enter: "enter",
  tab: "tab",
  backspace: "backspace",
  bs: "backspace",
  del: "delete",
  delete: "delete",
  up: "up",
  down: "down",
  left: "left",
  right: "right",
  pageup: "pageup",
  pgup: "pageup",
  pagedown: "pagedown",
  pgdn: "pagedown",
  pgdown: "pagedown",
  home: "home",
  end: "end",
  space: " ",
  insert: "insert",
  ins: "insert",
  f1: "f1", f2: "f2", f3: "f3", f4: "f4",
  f5: "f5", f6: "f6", f7: "f7", f8: "f8",
  f9: "f9", f10: "f10", f11: "f11", f12: "f12",
}

/**
 * Parse a single keystroke string like "ctrl+shift+a" into a ParsedKeystroke.
 * Tokens are split on "+", with the last token being the key.
 * Modifier order doesn't matter.
 */
export function parseKeystroke(input: string): ParsedKeystroke {
  const trimmed = input.trim()

  // Handle the literal "+" key: "ctrl++" means ctrl+plus
  // We split carefully: tokens separated by "+" but we need to handle trailing "+"
  let parts: string[]
  if (trimmed === "+") {
    parts = ["+"]
  } else {
    // Split on "+" but allow empty last token to signal a literal "+"
    parts = trimmed.split("+")
    // If the last part is empty, the string ended with "+" meaning the key is "+"
    if (parts.length > 1 && parts[parts.length - 1] === "") {
      parts.splice(parts.length - 1, 1)
      parts[parts.length - 1] = "+"
    }
  }

  let ctrl = false
  let alt = false
  let shift = false
  let meta = false
  let superMod = false
  let keyToken = ""

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!.toLowerCase()
    if (i < parts.length - 1 && MODIFIER_ALIASES[part] !== undefined) {
      const mod = MODIFIER_ALIASES[part]!
      if (mod === "ctrl") ctrl = true
      else if (mod === "alt") alt = true
      else if (mod === "shift") shift = true
      else if (mod === "meta") meta = true
      else if (mod === "super") superMod = true
    } else {
      // This is the key
      keyToken = parts[i]!.toLowerCase()
    }
  }

  // Resolve key aliases
  const resolvedKey = KEY_ALIASES[keyToken] ?? keyToken

  return {
    key: resolvedKey,
    ctrl,
    alt,
    shift,
    meta,
    super: superMod,
  }
}

/**
 * Parse a chord string — one or more keystrokes separated by spaces.
 * Example: "ctrl+k ctrl+b"
 */
export function parseChord(input: string): Chord {
  const tokens = splitChordTokens(input.trim())
  return tokens.map(parseKeystroke)
}

/**
 * Split chord input into individual keystroke tokens.
 * Keystrokes are separated by spaces, but "ctrl+space" should remain intact.
 * We tokenize by space, re-joining any token that ends with "+" (meaning the
 * space is actually part of a "ctrl+space" etc. won't occur because "ctrl+space"
 * stays as one token). Simple split by space works since modifiers and keys
 * don't themselves contain spaces — "space" is the literal word.
 */
function splitChordTokens(input: string): string[] {
  // Split on whitespace sequences
  return input.split(/\s+/).filter(Boolean)
}

/**
 * Parse an array of KeybindingBlock objects into a flat list of ParsedBinding.
 */
export function parseBindings(blocks: KeybindingBlock[]): ParsedBinding[] {
  const result: ParsedBinding[] = []
  for (const block of blocks) {
    for (const [chordStr, action] of Object.entries(block.bindings)) {
      result.push({
        chord: parseChord(chordStr),
        action,
        context: block.context,
      })
    }
  }
  return result
}

/**
 * Serialize a ParsedKeystroke back to a canonical string.
 * Modifier order: ctrl, alt, shift, meta, super.
 */
export function keystrokeToString(ks: ParsedKeystroke): string {
  const parts: string[] = []
  if (ks.ctrl) parts.push("ctrl")
  if (ks.alt) parts.push("alt")
  if (ks.shift) parts.push("shift")
  if (ks.meta) parts.push("meta")
  if (ks.super) parts.push("super")
  // Represent space as the word "space"
  parts.push(ks.key === " " ? "space" : ks.key)
  return parts.join("+")
}

/**
 * Serialize a Chord back to a canonical string.
 */
export function chordToString(chord: Chord): string {
  return chord.map(keystrokeToString).join(" ")
}
