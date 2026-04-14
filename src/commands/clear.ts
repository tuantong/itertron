import type { Command, CommandContext } from "./index.js"

export const clearCommand: Command = {
  type: "local",
  name: "clear",
  description: "Clear the conversation history",
  async execute(_args: string, _ctx: CommandContext): Promise<string> {
    return "Conversation cleared."
  },
}
