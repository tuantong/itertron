// src/core/coordinator/teamManager.ts
import type { TeamFile, TeamMember } from "./types.js"
import { TEAM_LEAD_NAME } from "./types.js"

export function addMember(team: TeamFile, member: TeamMember): TeamFile {
  return { ...team, members: [...team.members, member] }
}

export function removeMember(team: TeamFile, agentId: string): TeamFile {
  return { ...team, members: team.members.filter((m) => m.agentId !== agentId) }
}

export function findMember(team: TeamFile, agentId: string): TeamMember | undefined {
  return team.members.find((m) => m.agentId === agentId)
}

export function findMemberByName(team: TeamFile, name: string): TeamMember | undefined {
  const lower = name.toLowerCase()
  return team.members.find((m) => m.name.toLowerCase() === lower)
}

export function isTeamLead(agentId: string, leadAgentId: string): boolean {
  return agentId === leadAgentId
}

export function getActiveMembers(team: TeamFile): TeamMember[] {
  return team.members.filter((m) => m.isActive !== false)
}

export function getNonLeadMembers(team: TeamFile): TeamMember[] {
  return team.members.filter((m) => m.name !== TEAM_LEAD_NAME)
}

export function sanitizeTeamName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
}

export function formatAgentId(name: string, teamName: string): string {
  return `${name}@${teamName}`
}
