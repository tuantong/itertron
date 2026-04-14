import type { ParsedKeystroke, ParsedBinding, KeybindingContextName, ResolveResult, ChordResolveResult } from "./types.js"
import { getKeyName, matchesBinding } from "./match.js"
import type { InkKey } from "./match.js"
import { chordToString, keystrokeToString } from "./parser.js"

/** Compare two ParsedKeystrokes for equality (alt and meta are equivalent). */
export function keystrokesEqual(a: ParsedKeystroke, b: ParsedKeystroke): boolean {
  if (a.key !== b.key) return false
  if (a.ctrl !== b.ctrl) return false
  if (a.shift !== b.shift) return false
  if (a.super !== b.super) return false
  // alt and meta are interchangeable
  const aAlt = a.alt || a.meta
  const bAlt = b.alt || b.meta
  if (aAlt !== bAlt) return false
  return true
}

/** Check if chord A is a prefix of chord B (A shorter than B, and A matches the start of B). */
function isStrictPrefix(prefix: ParsedKeystroke[], chord: ParsedKeystroke[]): boolean {
  if (prefix.length >= chord.length) return false
  for (let i = 0; i < prefix.length; i++) {
    if (!keystrokesEqual(prefix[i]!, chord[i]!)) return false
  }
  return true
}

/** Check if chord A exactly equals chord B. */
function chordsEqual(a: ParsedKeystroke[], b: ParsedKeystroke[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (!keystrokesEqual(a[i]!, b[i]!)) return false
  }
  return true
}

/**
 * Resolve a single-key press against a list of bindings, filtered by active contexts.
 * Only considers single-keystroke bindings (chord.length === 1).
 * Returns "match" if an action was found, "unbound" if explicitly unbound (null action),
 * or "none" if no binding matched.
 *
 * Last-write-wins: later bindings (higher index) shadow earlier ones.
 */
export function resolveKey(
  input: string,
  key: InkKey,
  activeContexts: KeybindingContextName[],
  bindings: ParsedBinding[],
): ResolveResult {
  const contextSet = new Set(activeContexts)
  let winner: string | null | undefined = undefined

  for (const binding of bindings) {
    if (!contextSet.has(binding.context)) continue
    if (binding.chord.length !== 1) continue
    if (!matchesBinding(input, key, binding)) continue
    // Last write wins
    winner = binding.action
  }

  if (winner === undefined) return { type: "none" }
  if (winner === null) return { type: "unbound" }
  return { type: "match", action: winner }
}

/**
 * Full chord-aware resolution. Accepts pending chord state and returns
 * ChordResolveResult indicating what happened.
 */
export function resolveKeyWithChordState(
  input: string,
  key: InkKey,
  activeContexts: KeybindingContextName[],
  bindings: ParsedBinding[],
  pending: ParsedKeystroke[] | null,
): ChordResolveResult {
  const contextSet = new Set(activeContexts)

  // Cancel chord on escape when pending
  const keyName = getKeyName(input, key)
  if (pending !== null && pending.length > 0 && keyName === "escape") {
    return { type: "chord_cancelled" }
  }

  // Build current keystroke from input + key
  if (keyName === null) {
    // Can't identify the key — if pending, cancel chord; otherwise none
    if (pending !== null && pending.length > 0) return { type: "chord_cancelled" }
    return { type: "none" }
  }

  const currentKeystroke: ParsedKeystroke = {
    key: keyName,
    ctrl: key.ctrl,
    shift: key.shift,
    alt: key.meta, // ink meta maps to alt
    meta: false,
    super: key.super,
  }

  // Build testChord
  const testChord: ParsedKeystroke[] = pending ? [...pending, currentKeystroke] : [currentKeystroke]

  // Filter to active-context bindings only
  const activeBindings = bindings.filter(b => contextSet.has(b.context))

  // Use a Map keyed by chord string to track last-write-wins for each chord.
  // This ensures null-overrides shadow defaults correctly.
  const chordWinnerMap = new Map<string, string | null>()
  for (const binding of activeBindings) {
    const key = chordToString(binding.chord)
    chordWinnerMap.set(key, binding.action)
  }

  // Check if testChord is a strict prefix of any chord that has a non-null winner.
  // We only want to enter chord-wait if there's something real to wait for.
  let hasLongerChords = false
  for (const [chordStr, action] of chordWinnerMap.entries()) {
    if (action === null) continue // null-unbound chords don't count
    // Parse the chord string back to compare keystrokes
    const chordKeystrokes = activeBindings.find(b => chordToString(b.chord) === chordStr)?.chord
    if (!chordKeystrokes) continue
    if (isStrictPrefix(testChord, chordKeystrokes)) {
      hasLongerChords = true
      break
    }
  }

  if (hasLongerChords) {
    return { type: "chord_started", pending: testChord }
  }

  // Check for exact chord match
  let exactWinner: string | null | undefined = undefined
  for (const binding of activeBindings) {
    if (chordsEqual(binding.chord, testChord)) {
      exactWinner = binding.action
    }
  }

  if (exactWinner !== undefined) {
    if (exactWinner === null) return { type: "unbound" }
    return { type: "match", action: exactWinner }
  }

  // If we were in a pending chord and got no match, cancel
  if (pending !== null && pending.length > 0) {
    return { type: "chord_cancelled" }
  }

  return { type: "none" }
}

/**
 * Get the display text (chord string) for an action in a given context.
 * Returns the chord string for the first matching binding, or null if not found.
 * Respects null-overrides (if overridden to null, returns null).
 */
export function getBindingDisplayText(
  action: string,
  context: KeybindingContextName,
  bindings: ParsedBinding[],
): string | null {
  // Find the last binding that matches this action+context (last-write-wins for same chord).
  // Actually: find the chord that is bound to this action in this context.
  // We need to find bindings for this context where action matches,
  // but we must also check if a later binding overrides that chord to something else or null.

  // Strategy: collect all chord->action mappings for this context (last-write-wins),
  // then find a chord that maps to the given action.
  const contextBindings = bindings.filter(b => b.context === context)
  const chordMap = new Map<string, string | null>()
  for (const binding of contextBindings) {
    chordMap.set(chordToString(binding.chord), binding.action)
  }

  for (const [chordStr, act] of chordMap.entries()) {
    if (act === action) return chordStr
  }
  return null
}
