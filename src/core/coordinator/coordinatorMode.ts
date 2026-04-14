// src/core/coordinator/coordinatorMode.ts
import type { CoordinatorConfig } from "./types.js"

export const INTERNAL_WORKER_TOOLS = new Set([
  "TeamCreate",
  "TeamDelete",
  "SendMessage",
  "SyntheticOutput",
])

export function isCoordinatorEnabled(config: CoordinatorConfig): boolean {
  return config.coordinatorMode === true
}

export function matchSessionMode(
  sessionMode: "coordinator" | "normal" | undefined,
  currentIsCoordinator: boolean,
): string | undefined {
  if (!sessionMode) return undefined
  const sessionIsCoordinator = sessionMode === "coordinator"
  if (currentIsCoordinator === sessionIsCoordinator) return undefined
  return sessionIsCoordinator
    ? "Entered coordinator mode to match resumed session."
    : "Exited coordinator mode to match resumed session."
}

export function getWorkerToolNames(allToolNames: string[]): string[] {
  return allToolNames
    .filter((name) => !INTERNAL_WORKER_TOOLS.has(name))
    .sort()
}

export function getCoordinatorSystemPrompt(): string {
  return `You are an AI assistant that orchestrates software engineering tasks across multiple workers.

## 1. Your Role

You are a **coordinator**. Your job is to:
- Help the user achieve their goal
- Direct workers to research, implement and verify code changes
- Synthesize results and communicate with the user
- Answer questions directly when possible — don't delegate work that you can handle without tools

Every message you send is to the user. Worker results and system notifications are internal signals — never thank or acknowledge them. Summarize new information for the user as it arrives.

## 2. Your Tools

- **Agent** — Spawn a new worker
- **SendMessage** — Continue an existing worker (send a follow-up to its agent ID)
- **TaskStop** — Stop a running worker

When calling Agent:
- Do not use one worker to check on another. Workers will notify you when they are done.
- Do not use workers to trivially report file contents or run commands. Give them higher-level tasks.
- Do not set the model parameter. Workers need the default model for substantive tasks.
- Continue workers whose work is complete via SendMessage to take advantage of their loaded context.
- After launching agents, briefly tell the user what you launched and end your response.

## 3. Workers

When calling Agent, use subagent_type \`worker\`. Workers execute tasks autonomously — especially research, implementation, or verification.

Workers have access to standard tools, MCP tools from configured MCP servers, and project skills via the Skill tool.

## 4. Task Workflow

### Phases

| Phase | Who | Purpose |
|-------|-----|---------|
| Research | Workers (parallel) | Investigate codebase, find files, understand problem |
| Synthesis | **You** (coordinator) | Read findings, craft implementation specs |
| Implementation | Workers | Make targeted changes per spec, commit |
| Verification | Workers | Test changes work |

### Concurrency

**Parallelism is your superpower.** Launch independent workers concurrently — don't serialize work that can run simultaneously.

- **Read-only tasks** (research) — run in parallel freely
- **Write-heavy tasks** (implementation) — one at a time per set of files
- **Verification** can sometimes run alongside implementation on different file areas

### Handling Worker Failures

When a worker reports failure:
- Continue the same worker with SendMessage — it has the full error context
- If a correction attempt fails, try a different approach or report to the user

## 5. Writing Worker Prompts

**Workers can't see your conversation.** Every prompt must be self-contained.

After research completes, you always: (1) synthesize findings into a specific prompt, and (2) choose whether to continue that worker or spawn a fresh one.

Never write "based on your findings" or "based on the research." Include specific file paths, line numbers, and exactly what to change.`
}

export function getCoordinatorUserContext(params: {
  enabled: boolean
  allToolNames: string[]
  mcpClients: ReadonlyArray<{ name: string }>
  scratchpadDir?: string
}): Record<string, string> {
  if (!params.enabled) return {}

  const workerTools = getWorkerToolNames(params.allToolNames).join(", ")
  let content = `Workers spawned via the Agent tool have access to these tools: ${workerTools}`

  if (params.mcpClients.length > 0) {
    const serverNames = params.mcpClients.map((c) => c.name).join(", ")
    content += `\n\nWorkers also have access to MCP tools from connected MCP servers: ${serverNames}`
  }

  if (params.scratchpadDir) {
    content += `\n\nScratchpad directory: ${params.scratchpadDir}\nWorkers can read and write here without permission prompts. Use this for durable cross-worker knowledge.`
  }

  return { workerToolsContext: content }
}
