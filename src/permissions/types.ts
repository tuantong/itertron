export type PermissionMode = "default" | "plan" | "bypassPermissions" | "acceptEdits"
export type PermissionBehavior = "allow" | "deny" | "ask"
export interface PermissionRule { toolName: string; ruleContent?: string; source?: string }
export type PermissionResult =
  | { behavior: "allow"; updatedInput?: unknown }
  | { behavior: "deny"; message: string }
  | { behavior: "ask"; message: string }

export const READ_ONLY_TOOLS = new Set([
  "Read", "Glob", "Grep", "WebFetch", "WebSearch", "ToolSearch",
  "TaskGet", "TaskList", "TaskOutput", "ListMcpResources", "ReadMcpResource",
  "AskUserQuestion", "Memory",
])
export const WRITE_TOOLS = new Set([
  "Bash", "Write", "Edit", "NotebookEdit", "Agent", "EnterWorktree", "ExitWorktree",
])
