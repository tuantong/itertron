import type { Command, CommandContext } from "./index.js"

export const costCommand: Command = {
  type: "local",
  name: "cost",
  description: "Show token usage and cost for this session",
  async execute(_args: string, _ctx: CommandContext): Promise<string> {
    return "Cost tracking: $0.00 (0 input, 0 output tokens)"
  },
}
