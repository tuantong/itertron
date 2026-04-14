import type { KeybindingBlock } from "./types.js"

/**
 * Default keybindings for all 18 contexts, matching Claude Code behavior.
 * These are the built-in bindings that user config can override.
 */
export const DEFAULT_BINDINGS: KeybindingBlock[] = [
  // ────────────────────────────────────────────
  // Global — active everywhere
  // ────────────────────────────────────────────
  {
    context: "Global",
    bindings: {
      "ctrl+c": "app:interrupt",
      "ctrl+d": "app:exit",
      "ctrl+l": "app:redraw",
      "ctrl+t": "app:toggleTodos",
      "ctrl+o": "app:toggleTranscript",
      "ctrl+r": "history:search",
    },
  },

  // ────────────────────────────────────────────
  // Chat — when the chat input is focused
  // ────────────────────────────────────────────
  {
    context: "Chat",
    bindings: {
      "escape": "chat:cancel",
      "ctrl+x ctrl+k": "chat:killAgents",
      "shift+tab": "chat:cycleMode",
      "enter": "chat:submit",
      "ctrl+j": "chat:newline",
      "up": "history:previous",
      "down": "history:next",
      "ctrl+s": "chat:stash",
      "ctrl+e": "chat:externalEditor",
      "ctrl+z": "chat:undo",
      "ctrl+m": "chat:messageActions",
      "alt+enter": "chat:newline",
      "meta+enter": "chat:newline",
    },
  },

  // ────────────────────────────────────────────
  // Autocomplete — when autocomplete menu is visible
  // ────────────────────────────────────────────
  {
    context: "Autocomplete",
    bindings: {
      "tab": "autocomplete:accept",
      "escape": "autocomplete:dismiss",
      "up": "autocomplete:previous",
      "down": "autocomplete:next",
      "enter": "autocomplete:accept",
    },
  },

  // ────────────────────────────────────────────
  // Confirmation — permission / confirm dialogs
  // ────────────────────────────────────────────
  {
    context: "Confirmation",
    bindings: {
      "y": "confirm:yes",
      "n": "confirm:no",
      "enter": "confirm:yes",
      "escape": "confirm:no",
      "up": "confirm:previous",
      "down": "confirm:next",
      "tab": "confirm:nextField",
      "shift+tab": "confirm:previousField",
      "ctrl+a": "confirm:cycleMode",
      "space": "confirm:toggle",
      "ctrl+e": "confirm:toggleExplanation",
    },
  },

  // ────────────────────────────────────────────
  // Help overlay
  // ────────────────────────────────────────────
  {
    context: "Help",
    bindings: {
      "escape": "help:dismiss",
      "q": "help:dismiss",
      "enter": "help:dismiss",
    },
  },

  // ────────────────────────────────────────────
  // Transcript viewer
  // ────────────────────────────────────────────
  {
    context: "Transcript",
    bindings: {
      "ctrl+a": "transcript:toggleShowAll",
      "escape": "transcript:exit",
      "q": "transcript:exit",
    },
  },

  // ────────────────────────────────────────────
  // History search (ctrl+r mode)
  // ────────────────────────────────────────────
  {
    context: "HistorySearch",
    bindings: {
      "escape": "historySearch:cancel",
      "enter": "historySearch:accept",
      "ctrl+j": "historySearch:execute",
      "down": "historySearch:next",
    },
  },

  // ────────────────────────────────────────────
  // Task / agent running in foreground
  // ────────────────────────────────────────────
  {
    context: "Task",
    bindings: {
      "escape": "task:background",
    },
  },

  // ────────────────────────────────────────────
  // Theme picker
  // ────────────────────────────────────────────
  {
    context: "ThemePicker",
    bindings: {
      "escape": "select:cancel",
      "enter": "select:accept",
      "up": "select:previous",
      "down": "select:next",
      "ctrl+p": "theme:toggleSyntaxHighlighting",
    },
  },

  // ────────────────────────────────────────────
  // Settings menu
  // ────────────────────────────────────────────
  {
    context: "Settings",
    bindings: {
      "escape": "settings:close",
      "ctrl+f": "settings:search",
      "ctrl+r": "settings:retry",
    },
  },

  // ────────────────────────────────────────────
  // Tab navigation
  // ────────────────────────────────────────────
  {
    context: "Tabs",
    bindings: {
      "tab": "tabs:next",
      "shift+tab": "tabs:previous",
    },
  },

  // ────────────────────────────────────────────
  // Attachments viewer
  // ────────────────────────────────────────────
  {
    context: "Attachments",
    bindings: {
      "right": "attachments:next",
      "left": "attachments:previous",
      "delete": "attachments:remove",
      "backspace": "attachments:remove",
      "escape": "attachments:exit",
    },
  },

  // ────────────────────────────────────────────
  // Footer indicators
  // ────────────────────────────────────────────
  {
    context: "Footer",
    bindings: {
      "up": "footer:up",
      "down": "footer:down",
      "tab": "footer:next",
      "shift+tab": "footer:previous",
      "enter": "footer:openSelected",
      "delete": "footer:clearSelection",
      "backspace": "footer:clearSelection",
      "escape": "footer:close",
    },
  },

  // ────────────────────────────────────────────
  // Message selector (rewind / fork)
  // ────────────────────────────────────────────
  {
    context: "MessageSelector",
    bindings: {
      "up": "messageSelector:up",
      "down": "messageSelector:down",
      "ctrl+home": "messageSelector:top",
      "ctrl+end": "messageSelector:bottom",
      "enter": "messageSelector:select",
      "escape": "select:cancel",
    },
  },

  // ────────────────────────────────────────────
  // Diff dialog
  // ────────────────────────────────────────────
  {
    context: "DiffDialog",
    bindings: {
      "escape": "diff:dismiss",
      "left": "diff:previousSource",
      "right": "diff:nextSource",
      "backspace": "diff:back",
      "enter": "diff:viewDetails",
      "ctrl+left": "diff:previousFile",
      "ctrl+right": "diff:nextFile",
    },
  },

  // ────────────────────────────────────────────
  // Model picker
  // ────────────────────────────────────────────
  {
    context: "ModelPicker",
    bindings: {
      "escape": "select:cancel",
      "enter": "select:accept",
      "up": "select:previous",
      "down": "select:next",
      "left": "modelPicker:decreaseEffort",
      "right": "modelPicker:increaseEffort",
    },
  },

  // ────────────────────────────────────────────
  // Generic select / list component
  // ────────────────────────────────────────────
  {
    context: "Select",
    bindings: {
      "escape": "select:cancel",
      "enter": "select:accept",
      "up": "select:previous",
      "down": "select:next",
    },
  },

  // ────────────────────────────────────────────
  // Plugin dialog
  // ────────────────────────────────────────────
  {
    context: "Plugin",
    bindings: {
      "space": "plugin:toggle",
      "ctrl+i": "plugin:install",
      "escape": "select:cancel",
      "enter": "select:accept",
      "up": "select:previous",
      "down": "select:next",
    },
  },
]
