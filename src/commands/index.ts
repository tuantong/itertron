import { helpCommand } from "./help.js"
import { clearCommand } from "./clear.js"
import { costCommand } from "./cost.js"
import { compactCommand } from "./compact.js"
import { statusCommand } from "./status.js"
import { planCommand } from "./plan.js"
import { memoryCommand } from "../memory/command.js"
import { contextCommand } from "./context.js"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Command {
  type: "local" | "prompt"
  name: string
  description: string
  /** Only present on type === "local" */
  execute?: (args: string, ctx: CommandContext) => Promise<string | void>
  /** Only present on type === "prompt" */
  getPrompt?: (args: string) => string
}

export interface CommandContext {
  config: import("../config.js").ItertronConfig
  bus: import("../bus.js").Bus
  db: import("../storage/db.js").Db
  tools: import("../tools/registry.js").ToolRegistry
  setModel?: (model: string) => void
  setMode?: (mode: string) => void
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

const COMMANDS: Command[] = [
  helpCommand,
  clearCommand,
  costCommand,
  compactCommand,
  statusCommand,
  planCommand,
  memoryCommand,
  contextCommand,
]

export function getCommands(): Command[] {
  return COMMANDS
}

export function findCommand(name: string): Command | undefined {
  return COMMANDS.find((cmd) => cmd.name === name)
}
