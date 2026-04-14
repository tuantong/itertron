import type { ParsedKeystroke, ParsedBinding } from "./types.js"

export interface InkKey {
  ctrl: boolean; shift: boolean; meta: boolean; super: boolean
  escape: boolean; return: boolean; tab: boolean; backspace: boolean
  delete: boolean; upArrow: boolean; downArrow: boolean
  leftArrow: boolean; rightArrow: boolean
  pageUp: boolean; pageDown: boolean; home: boolean; end: boolean
  [key: string]: boolean
}

export function getKeyName(input: string, key: InkKey): string | null {
  if (key.escape) return "escape"
  if (key.return) return "enter"
  if (key.tab) return "tab"
  if (key.backspace) return "backspace"
  if (key.delete) return "delete"
  if (key.upArrow) return "up"
  if (key.downArrow) return "down"
  if (key.leftArrow) return "left"
  if (key.rightArrow) return "right"
  if (key.pageUp) return "pageup"
  if (key.pageDown) return "pagedown"
  if (key.home) return "home"
  if (key.end) return "end"
  if (input.length === 1) {
    // Ctrl+letter sends raw control chars (0x01-0x1a). Decode back to the letter.
    const code = input.charCodeAt(0)
    if (key.ctrl && code >= 1 && code <= 26) {
      return String.fromCharCode(code + 96) // 0x01 -> 'a', 0x16 -> 'v', etc.
    }
    return input.toLowerCase()
  }
  return null
}

function modifiersMatch(inkCtrl: boolean, inkShift: boolean, inkMeta: boolean, inkSuper: boolean, target: ParsedKeystroke): boolean {
  if (inkCtrl !== target.ctrl) return false
  if (inkShift !== target.shift) return false
  if (inkMeta !== (target.alt || target.meta)) return false
  if (inkSuper !== target.super) return false
  return true
}

export function matchesKeystroke(input: string, key: InkKey, target: ParsedKeystroke): boolean {
  const keyName = getKeyName(input, key)
  if (keyName !== target.key) return false
  if (key.escape) return modifiersMatch(key.ctrl, key.shift, false, key.super, target)
  return modifiersMatch(key.ctrl, key.shift, key.meta, key.super, target)
}

export function matchesBinding(input: string, key: InkKey, binding: ParsedBinding): boolean {
  if (binding.chord.length !== 1) return false
  const keystroke = binding.chord[0]
  if (!keystroke) return false
  return matchesKeystroke(input, key, keystroke)
}
