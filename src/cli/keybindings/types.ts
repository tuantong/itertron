/** A single parsed keystroke with modifier flags. */
export interface ParsedKeystroke {
  key: string
  ctrl: boolean
  alt: boolean
  shift: boolean
  meta: boolean
  super: boolean
}

/** A chord is an ordered sequence of keystrokes. */
export type Chord = ParsedKeystroke[]

/** A parsed binding maps a chord to an action in a context. */
export interface ParsedBinding {
  chord: Chord
  action: string | null
  context: KeybindingContextName
}

/** Raw keybinding block from JSON config. */
export interface KeybindingBlock {
  context: KeybindingContextName
  bindings: Record<string, string | null>
}

export type KeybindingContextName =
  | "Global" | "Chat" | "Autocomplete" | "Confirmation"
  | "Help" | "Transcript" | "HistorySearch" | "Task"
  | "ThemePicker" | "Settings" | "Tabs" | "Attachments"
  | "Footer" | "MessageSelector" | "DiffDialog" | "ModelPicker"
  | "Select" | "Plugin"

export type ResolveResult =
  | { type: "match"; action: string }
  | { type: "none" }
  | { type: "unbound" }

export type ChordResolveResult =
  | { type: "match"; action: string }
  | { type: "none" }
  | { type: "unbound" }
  | { type: "chord_started"; pending: ParsedKeystroke[] }
  | { type: "chord_cancelled" }
