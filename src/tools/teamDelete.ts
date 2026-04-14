// src/tools/teamDelete.ts
import { z } from "zod/v4"
import { createTool } from "../core/tools/createTool.js"
import type { ToolUseContext } from "../core/tools/types.js"

const inputSchema = z.object({})

type Input = z.infer<typeof inputSchema>

export type TeamDeleteOutput = {
  success: boolean
  message: string
  team_name?: string
}

export const TeamDeleteTool = createTool<Input, TeamDeleteOutput>({
  name: "TeamDelete",
  searchHint: "disband a swarm team and clean up",
  maxResultSizeChars: 100_000,
  shouldDefer: true,

  description: () => "Clean up team and task directories when the swarm is complete",

  prompt: () =>
    "Use TeamDelete to disband the current team. This clears team context and inbox from state. " +
    "Active teammates should be shut down first via SendMessage shutdown_request.",

  inputSchema,

  async call(_input: Input, context: ToolUseContext) {
    const appState = context.state.get()
    const teamName = appState.teamContext?.teamName

    if (!teamName) {
      context.state.set((prev: any) => ({
        ...prev,
        teamContext: undefined,
        inbox: { messages: [] },
      }))
      return {
        data: {
          success: true,
          message: "No team name found, nothing to clean up",
        },
      }
    }

    // Emit event before clearing state
    context.bus.emit({
      type: "team.deleted",
      data: { teamName },
    })

    // Clear team context and inbox
    context.state.set((prev: any) => ({
      ...prev,
      teamContext: undefined,
      inbox: { messages: [] },
    }))

    return {
      data: {
        success: true,
        message: `Cleaned up team "${teamName}"`,
        team_name: teamName,
      },
    }
  },
})
