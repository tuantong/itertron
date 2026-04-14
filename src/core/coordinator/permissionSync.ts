// src/core/coordinator/permissionSync.ts
import type { SwarmPermissionRequest, PermissionResolution } from "./types.js"

export function generateRequestId(prefix: string, target: string): string {
  const rand = Math.random().toString(36).substring(2, 9)
  return `${prefix}-${target}-${Date.now()}-${rand}`
}

export function resolvePermission(
  request: SwarmPermissionRequest,
  resolution: PermissionResolution,
): SwarmPermissionRequest {
  return {
    ...request,
    status: resolution.decision === "approved" ? "approved" : "rejected",
    resolvedBy: resolution.resolvedBy,
    resolvedAt: Date.now(),
    feedback: resolution.feedback,
    updatedInput: resolution.updatedInput,
    permissionUpdates: resolution.permissionUpdates,
  }
}

export function isTeamLeader(ctx: {
  agentId: string | undefined
  teamName: string | undefined
}): boolean {
  if (!ctx.teamName) return false
  return !ctx.agentId || ctx.agentId === "team-lead"
}

export function isSwarmWorker(ctx: {
  agentId: string | undefined
  teamName: string | undefined
}): boolean {
  if (!ctx.teamName || !ctx.agentId) return false
  return !isTeamLeader(ctx)
}
