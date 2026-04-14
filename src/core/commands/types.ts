// src/core/commands/types.ts

// ── Command Types (CC-aligned) ──────────────────────────────────────────────

export type CommandType = "prompt" | "local" | "local-jsx"

export type CommandSource = "builtin" | "plugin" | "mcp" | "skill"

// ── Command Context (DI) ────────────────────────────────────────────────────

/**
 * Injected dependencies for command execution.
 * Narrow interface — commands should not need the full app state.
 */
export interface CommandContext {
  /** Current working directory */
  cwd: string
  /** Current session ID */
  sessionId: string
  /** Read a value from app state */
  getState: <T>(selector: (state: unknown) => T) => T
  /** Mutate app state */
  setState: (updater: (draft: unknown) => void) => void
  /** Optional DB handle for persisting settings */
  db?: import("../../storage/db.js").Db
}

// ── Command Result ──────────────────────────────────────────────────────────

export interface CommandResult {
  /** Text output to display to the user (local commands) */
  output?: string
  /** Whether the command handled the input completely (no further processing) */
  handled: boolean
}

// ── Command Definition (CC-aligned) ─────────────────────────────────────────

export interface Command {
  type: CommandType
  name: string
  description: string
  source: CommandSource
  aliases: string[]
  argumentHint?: string
  isEnabled?: () => boolean
  isHidden: boolean
  /** For type === "local": execute the command, return text output */
  execute?: (args: string, ctx: CommandContext) => Promise<CommandResult>
  /** For type === "prompt": return text to inject as a system message */
  getPrompt?: (args: string) => string
  /** For type === "local-jsx": lazy-load the Ink component module (CLI-only) */
  load?: () => Promise<unknown>
}

// ── Factory ─────────────────────────────────────────────────────────────────

export type CreateCommandInput = Pick<Command, "name" | "description" | "type" | "source"> &
  Partial<Omit<Command, "name" | "description" | "type" | "source">>

export function createCommand(input: CreateCommandInput): Command {
  return {
    aliases: [],
    isHidden: false,
    ...input,
  }
}
