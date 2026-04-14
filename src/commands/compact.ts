import type { Command } from "./index.js"

export const compactCommand: Command = {
  type: "prompt",
  name: "compact",
  description: "Compact the context and continue from where we left off",
  getPrompt(_args: string): string {
    return "[System: Context has been compacted. Continue from where we left off.]"
  },
}
