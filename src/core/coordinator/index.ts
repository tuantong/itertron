// src/core/coordinator/index.ts

// Types
export {
  createTeamFile,
  createTeamMember,
  createMailboxMessage,
  createSwarmPermissionRequest,
  TEAM_LEAD_NAME,
} from "./types.js"
export type {
  TeamFile,
  TeamMember,
  TeammateInfo,
  TeamContext,
  InboxState,
  MailboxMessage,
  MailboxDeps,
  SwarmPermissionRequest,
  PermissionResolution,
  CoordinatorConfig,
  WorkerToolSet,
  StructuredMessage,
} from "./types.js"

// Coordinator Mode
export {
  isCoordinatorEnabled,
  matchSessionMode,
  getCoordinatorSystemPrompt,
  getCoordinatorUserContext,
  getWorkerToolNames,
  INTERNAL_WORKER_TOOLS,
} from "./coordinatorMode.js"

// Team Manager
export {
  addMember,
  removeMember,
  findMember,
  findMemberByName,
  isTeamLead,
  getActiveMembers,
  getNonLeadMembers,
  sanitizeTeamName,
  formatAgentId,
} from "./teamManager.js"

// Mailbox
export {
  sendMailboxMessage,
  broadcastMessage,
  createPermissionRequestMessage,
  createPermissionResponseMessage,
  createShutdownRequestMessage,
  createShutdownApprovedMessage,
  createShutdownRejectedMessage,
} from "./mailbox.js"
export type {
  PermissionRequestMessage,
  PermissionResponseMessage,
  ShutdownRequestMessage,
  ShutdownApprovedMessage,
  ShutdownRejectedMessage,
} from "./mailbox.js"

// Permission Sync
export {
  resolvePermission,
  isTeamLeader,
  isSwarmWorker,
  generateRequestId,
} from "./permissionSync.js"
