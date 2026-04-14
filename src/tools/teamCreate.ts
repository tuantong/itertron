// src/tools/teamCreate.ts
import { z } from "zod/v4"
import { createTool } from "../core/tools/createTool.js"
import type { ToolUseContext } from "../core/tools/types.js"
import { createTeamFile, formatAgentId, TEAM_LEAD_NAME } from "../core/coordinator/index.js"

const inputSchema = z.object({
  team_name: z.string().describe("Name for the new team to create."),
  description: z.string().optional().describe("Team description/purpose."),
  agent_type: z.string().optional().describe("Type/role of the team lead."),
})

type Input = z.infer<typeof inputSchema>

export type TeamCreateOutput = {
  team_name?: string
  team_file_path?: string
  lead_agent_id?: string
  error?: string
}

export const TeamCreateTool = createTool<Input, TeamCreateOutput>({
  name: "TeamCreate",
  searchHint: "create a multi-agent swarm team",
  maxResultSizeChars: 100_000,
  shouldDefer: true,
  inputSchema,

  description: () => "Create a new team for coordinating multiple agents",

  prompt: () =>
    "Use TeamCreate to create a new swarm team. Provide a team_name and optional description. " +
    "Only one team can be active per session.",

  async validateInput(input: Input, _context: ToolUseContext) {
    if (!input.team_name || input.team_name.trim().length === 0) {
      return { valid: false, error: "team_name is required" }
    }
    return { valid: true }
  },

  async call(input: Input, context: ToolUseContext) {
    const appState = context.state.get()
    const existingTeam = appState.teamContext?.teamName

    if (existingTeam) {
      return {
        data: {
          error: `Already leading team "${existingTeam}". Use TeamDelete to end the current team first.`,
        },
      }
    }

    const teamName = input.team_name
    const leadAgentId = formatAgentId(TEAM_LEAD_NAME, teamName)

    const teamFile = createTeamFile({
      name: teamName,
      description: input.description,
      leadAgentId,
      leadSessionId: context.sessionId,
      cwd: context.directory,
      leadAgentType: input.agent_type,
    })

    // Update AppState with team context
    context.state.set((prev: any) => ({
      ...prev,
      teamContext: {
        teamName,
        teamFilePath: `~/.itertron/teams/${teamName}.json`,
        leadAgentId,
        teammates: {
          [leadAgentId]: {
            name: TEAM_LEAD_NAME,
            agentType: input.agent_type ?? TEAM_LEAD_NAME,
            cwd: context.directory,
            spawnedAt: Date.now(),
          },
        },
      },
    }))

    // Emit event
    context.bus.emit({
      type: "team.created",
      data: { teamName, leadAgentId, teamFile },
    })

    return {
      data: {
        team_name: teamName,
        team_file_path: `~/.itertron/teams/${teamName}.json`,
        lead_agent_id: leadAgentId,
      },
    }
  },
})
