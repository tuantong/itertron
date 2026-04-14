import type { Command, CommandContext } from "./index.js"

export const planCommand: Command = {
  type: "local",
  name: "plan",
  description: "Toggle read-only mode (think before acting)",
  async execute(_args: string, ctx: CommandContext): Promise<string> {
    ctx.setMode?.("plan")
    return "Read-only mode toggled."
  },
}
