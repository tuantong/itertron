import { join } from "path"
import { mkdirSync } from "fs"
import { homedir } from "os"
import type { Bus } from "../bus.js"
import type { Provider } from "../providers/types.js"
import type { ToolRegistry } from "../tools/registry.js"
import type { ToolContext } from "../tools/types.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { AgentProgress, AgentStatus } from "./types.js"
import { OutputSidechain } from "./outputSidechain.js"
import { ProgressTracker } from "./progressTracker.js"
import { queryLoop } from "../query/loop.js"

export interface BackgroundRunner {
  start(opts: BackgroundAgentOptions): Promise<BackgroundAgentHandle>
  stop(agentId: string): Promise<void>
  getStatus(agentId: string): AgentStatus | undefined
  getOutput(agentId: string, offset?: number): Array<Record<string, unknown>>
  listRunning(): AgentStatus[]
}

export interface BackgroundAgentOptions {
  agentId: string
  prompt: string
  systemPrompt: string
  model: string
  provider: Provider
  tools: ToolRegistry
  permissions: PermissionContext
  toolContext: Partial<ToolContext>
  maxTurns?: number
  workdir?: string
  bus: Bus
}

export interface BackgroundAgentHandle {
  agentId: string
  outputFile: string
}

interface RunningAgent {
  abortController: AbortController
  sidechain: OutputSidechain
  progress: ProgressTracker
  status: AgentStatus
}

const OUTPUT_DIR = join(homedir(), ".config", "itertron", "agent-output")

export class InProcessRunner implements BackgroundRunner {
  private agents = new Map<string, RunningAgent>()

  constructor(private bus: Bus) {}

  async start(opts: BackgroundAgentOptions): Promise<BackgroundAgentHandle> {
    mkdirSync(OUTPUT_DIR, { recursive: true })

    const outputFile = join(OUTPUT_DIR, `${opts.agentId}.jsonl`)
    const sidechain = new OutputSidechain(outputFile)
    const progress = new ProgressTracker()
    const abortController = new AbortController()

    const status: AgentStatus = {
      agentId: opts.agentId,
      status: "running",
      startTime: Date.now(),
      progress: progress.snapshot(),
    }

    const running: RunningAgent = { abortController, sidechain, progress, status }
    this.agents.set(opts.agentId, running)

    this.bus.emit({
      type: "agent.started",
      data: { agentId: opts.agentId, agentType: "background", description: opts.prompt.slice(0, 80) },
    })

    const loopPromise = queryLoop({
      provider: opts.provider,
      model: opts.model,
      systemPrompt: opts.systemPrompt,
      messages: [{ role: "user", content: [{ type: "text", text: opts.prompt }] }],
      tools: opts.tools,
      permissions: opts.permissions,
      toolContext: {
        ...opts.toolContext,
        abortController,
      },
      maxTurns: opts.maxTurns ?? 25,
      onEvent: (event) => {
        if (event.type === "text-delta") {
          sidechain.append({ type: "text", text: event.text })
        } else if (event.type === "tool-call") {
          sidechain.append({ type: "tool_call", name: event.name, args: event.args })
          progress.recordToolUse(`${event.name}`)
        } else if (event.type === "usage") {
          progress.addTokens(event.input + event.output)
        } else if (event.type === "done") {
          progress.incrementTurn()
        }
        running.status.progress = progress.snapshot()
      },
    })

    loopPromise
      .then((terminal) => {
        running.status.status = "completed"
        running.status.endTime = Date.now()
        running.status.result = { reason: terminal.reason, turnCount: terminal.turnCount }
        running.status.progress = progress.snapshot()
        sidechain.append({ type: "done", reason: terminal.reason, turnCount: terminal.turnCount })

        this.bus.emit({
          type: "agent.completed",
          data: { agentId: opts.agentId, reason: terminal.reason, turnCount: terminal.turnCount },
        })
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error)
        if (running.status.status === "killed") return
        running.status.status = "failed"
        running.status.endTime = Date.now()
        running.status.error = message
        sidechain.append({ type: "error", error: message })

        this.bus.emit({
          type: "agent.failed",
          data: { agentId: opts.agentId, error: message },
        })
      })

    return { agentId: opts.agentId, outputFile }
  }

  async stop(agentId: string): Promise<void> {
    const agent = this.agents.get(agentId)
    if (!agent) return
    agent.abortController.abort()
    agent.status.status = "killed"
    agent.status.endTime = Date.now()
    agent.sidechain.append({ type: "killed" })
  }

  getStatus(agentId: string): AgentStatus | undefined {
    return this.agents.get(agentId)?.status
  }

  getOutput(agentId: string, offset?: number): Array<Record<string, unknown>> {
    const agent = this.agents.get(agentId)
    if (!agent) return []
    return offset ? agent.sidechain.readFrom(offset) : agent.sidechain.readAll()
  }

  listRunning(): AgentStatus[] {
    return Array.from(this.agents.values()).map((a) => a.status)
  }
}
