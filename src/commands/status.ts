import type { Command, CommandContext } from "./index.js"

export const statusCommand: Command = {
  type: "local",
  name: "status",
  description: "Show current model, mode, and tool counts",
  async execute(_args: string, ctx: CommandContext): Promise<string> {
    const eagerCount = ctx.config.tools.eager.length
    const deferredCount = ctx.config.tools.deferred.length
    const lines = [
      `Model:   ${ctx.config.model.default}`,
      `Tools:   ${eagerCount} eager, ${deferredCount} deferred`,
    ]
    return lines.join("\n")
  },
}
