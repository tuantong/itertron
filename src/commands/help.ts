import type { Command, CommandContext } from "./index.js"
import { getCommands } from "./index.js"

export const helpCommand: Command = {
  type: "local",
  name: "help",
  description: "List all available commands",
  async execute(_args: string, _ctx: CommandContext): Promise<string> {
    const commands = getCommands()
    const lines = commands.map((cmd) => `  /${cmd.name.padEnd(12)} ${cmd.description}`)
    return `Available commands:\n${lines.join("\n")}`
  },
}
