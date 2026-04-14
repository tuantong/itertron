import type { Command } from "../commands/index.js"

export const memoryCommand: Command = {
  type: "prompt",
  name: "memory",
  description: "Show memory entries, optionally filtered: /memory [topic]",
  getPrompt(args: string): string {
    const focus = args.trim()
    if (focus) {
      return `Show my memory entries related to: ${focus}`
    }
    return "Show my memory entries."
  },
}
