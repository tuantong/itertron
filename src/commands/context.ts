import type { Command, CommandContext } from "./index.js"

export const contextCommand: Command = {
  type: "local",
  name: "context",
  description: "Show current context window usage",
  async execute(_args: string, _ctx: CommandContext): Promise<string> {
    return "Context usage: estimating..."
  },
}
