import type { AgentDefinition } from "./types.js"

export const BUILTIN_AGENTS: AgentDefinition[] = [
  {
    name: "general-purpose",
    description: "General-purpose agent for software engineering tasks with full tool access.",
    source: "builtin",
    maxTurns: 25,
  },
  {
    name: "plan",
    description: "Read-only planning agent for analysis and architecture. Cannot modify files or execute destructive commands.",
    source: "builtin",
    permissionMode: "plan",
    deniedTools: ["Edit", "Write", "NotebookEdit"],
    maxTurns: 10,
  },
  {
    name: "explore",
    description: "Fast agent optimized for codebase exploration. Read-only with limited tool set.",
    source: "builtin",
    permissionMode: "plan",
    allowedTools: ["Read", "Glob", "Grep", "Bash", "WebFetch", "WebSearch", "ToolSearch"],
    maxTurns: 15,
  },
]

export function getBuiltinAgent(name: string): AgentDefinition | undefined {
  return BUILTIN_AGENTS.find((a) => a.name === name)
}
