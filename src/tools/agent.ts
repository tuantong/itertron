import { z } from "zod/v4"
import { randomUUID } from "crypto"
import { checkPermission } from "../permissions/engine.js"
import { buildPermissionContext } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"
import type { ToolRegistry } from "./registry.js"
import type { StreamMessage } from "../providers/types.js"
import { queryLoop } from "../query/loop.js"
import { createIsolatedWorkdir, cleanupIsolatedWorkdir } from "../agents/isolation.js"

const TIER_ALIASES: Record<string, "large" | "medium" | "small"> = {
  large: "large", big: "large", opus: "large",
  medium: "medium", sonnet: "medium",
  small: "small", haiku: "small",
}

// Map full model IDs from other vendors to tier aliases so agent dispatch
// works regardless of which vendor's model names the caller uses.
const MODEL_ID_TO_TIER: Record<string, "large" | "medium" | "small"> = {
  // Claude model IDs
  "claude-opus-4-6": "large",
  "claude-sonnet-4-6": "medium",
  "claude-haiku-4-5-20251001": "small",
  "claude-3-opus-20240229": "large",
  "claude-3-sonnet-20240229": "medium",
  "claude-3-haiku-20240307": "small",
  "claude-3-5-sonnet-20241022": "medium",
  "claude-3-5-haiku-20241022": "small",
  // OpenAI model IDs
  "gpt-4o": "large",
  "gpt-4.1": "large",
  "gpt-4o-mini": "small",
  "gpt-4.1-mini": "small",
  "gpt-4.1-nano": "small",
  "o3": "large",
  "o3-mini": "medium",
  "o4-mini": "medium",
}

function resolveModelAlias(raw: string | undefined, ctx: ToolContext): string | undefined {
  if (!raw) return ctx.mainLoopModel ?? ctx.modelConfig?.default ?? undefined
  // Check simple tier aliases first (e.g. "haiku", "sonnet", "opus")
  const tier = TIER_ALIASES[raw]
  if (tier && ctx.modelConfig) return ctx.modelConfig[tier]
  // Check full model IDs from any vendor and map to configured tier
  const idTier = MODEL_ID_TO_TIER[raw]
  if (idTier && ctx.modelConfig) return ctx.modelConfig[idTier]
  // Only allow models that are actually configured. This prevents hallucinated
  // model names (e.g. "gpt-4-0125-preview") from hitting the API — the LLM may
  // invent plausible-looking model IDs that pass provider wildcard matching but
  // don't actually exist.
  if (ctx.modelConfig) {
    const configured = new Set(Object.values(ctx.modelConfig))
    if (!configured.has(raw)) {
      console.warn(`[agent] Model "${raw}" not in configured models, falling back to default`)
      return ctx.mainLoopModel ?? ctx.modelConfig.default ?? undefined
    }
  }
  return raw
}

const inputSchema = z.object({
  description: z.string().describe("Short description of the task (3-5 words)"),
  prompt: z.string().describe("Full task instructions for the sub-agent"),
  subagent_type: z.string().optional().describe("Agent type name (default: general-purpose)"),
  model: z.string().optional().describe("Model override for this agent"),
  run_in_background: z.boolean().optional().describe("Launch async, return handle immediately"),
  isolation: z.enum(["worktree"]).optional().describe("Create isolated workdir for this agent"),
})

type Input = z.infer<typeof inputSchema>

export const AgentTool: Tool<Input> = {
  name: "Agent",
  description: "Launch a sub-agent to handle complex tasks autonomously.",
  inputSchema,
  maxResultSizeChars: 500_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult> {
    // 0. Require full registry (needed for queryLoop)
    const registry = ctx.toolRegistry as ToolRegistry | undefined
    if (!registry) {
      return { data: { error: "Agent tool requires toolRegistry in context" } }
    }

    // 1. Resolve agent type
    const agentDef = ctx.agentRegistry
      ? ctx.agentRegistry.resolve(args.subagent_type)
      : { name: "general-purpose", description: "Default", source: "builtin" as const }

    // 2. Resolve model — supports tier aliases (large/medium/small, opus/sonnet/haiku)
    const model = resolveModelAlias(args.model ?? agentDef.model, ctx)
    if (!model) {
      return { data: { error: "No model configured. Set LLM_VENDOR and ITERTRON_{VENDOR}_MODEL_{TIER} in .env" } }
    }

    // 3. Resolve provider
    const provider = ctx.providers?.resolve(model)
    if (!provider) {
      return { data: { error: `No provider found for model '${model}'. Check API keys and LLM_VENDOR in .env` } }
    }

    // 4. Build permission context
    const permissions = agentDef.permissionMode
      ? buildPermissionContext(agentDef.permissionMode)
      : ctx.permissions

    // 5. Handle isolation
    let isolatedWorkdir: Awaited<ReturnType<typeof createIsolatedWorkdir>> | undefined
    let workdir = ctx.directory

    if (args.isolation === "worktree") {
      const slug = `agent-${Date.now().toString(36)}`
      isolatedWorkdir = await createIsolatedWorkdir(ctx.directory, slug)
      workdir = isolatedWorkdir.path
    }

    // 6. Build system prompt
    const systemParts: string[] = []
    if (agentDef.systemPromptBody) {
      systemParts.push(agentDef.systemPromptBody)
    }
    systemParts.push(`You are a sub-agent (type: ${agentDef.name}). Task: ${args.description}`)
    systemParts.push("Follow the instructions below precisely.")
    const systemPrompt = systemParts.join("\n\n")

    const maxTurns = agentDef.maxTurns ?? 25
    const agentId = randomUUID().slice(0, 12)

    // 7. Background execution
    if (args.run_in_background || agentDef.background) {
      if (!ctx.backgroundRunner) {
        return { data: { error: "Background execution not available" } }
      }

      const handle = await ctx.backgroundRunner.start({
        agentId,
        prompt: args.prompt,
        systemPrompt,
        model,
        provider,
        tools: registry,
        permissions,
        toolContext: {
          sessionId: ctx.sessionId,
          directory: workdir,
          bus: ctx.bus,
          db: ctx.db,
          storage: ctx.storage,
          taskStore: ctx.taskStore,
          agentRegistry: ctx.agentRegistry,
          providers: ctx.providers,
          backgroundRunner: ctx.backgroundRunner,
          modelConfig: ctx.modelConfig,
        },
        maxTurns,
        workdir,
        bus: ctx.bus,
      })

      return {
        data: {
          status: "async_launched",
          agentId: handle.agentId,
          outputFile: handle.outputFile,
          agentType: agentDef.name,
          model,
        },
      }
    }

    // 8. Foreground execution
    const userMessage: StreamMessage = {
      role: "user",
      content: [{ type: "text", text: args.prompt }],
    }

    const collected: string[] = []

    try {
      const terminal = await queryLoop({
        provider,
        model,
        systemPrompt,
        messages: [userMessage],
        tools: registry,
        permissions,
        toolContext: {
          sessionId: ctx.sessionId,
          directory: workdir,
          abortController: ctx.abortController,
          bus: ctx.bus,
          db: ctx.db,
          storage: ctx.storage,
          readFileState: new Map(),
          taskStore: ctx.taskStore,
          agentRegistry: ctx.agentRegistry,
          providers: ctx.providers,
          backgroundRunner: ctx.backgroundRunner,
          modelConfig: ctx.modelConfig,
        },
        maxTurns,
        bus: ctx.bus,
        signal: ctx.abortController?.signal,
        onEvent(event) {
          if (event.type === "text-delta") {
            collected.push(event.text)
          }
        },
      })

      // Cleanup isolation
      let worktreeInfo: Record<string, string> | undefined
      if (isolatedWorkdir) {
        const hasChanges = collected.length > 0
        const cleanup = await cleanupIsolatedWorkdir(isolatedWorkdir, hasChanges)
        if (cleanup.kept) {
          worktreeInfo = {
            worktreePath: isolatedWorkdir.path,
            worktreeBranch: isolatedWorkdir.branch ?? "",
          }
        }
      }

      const output =
        collected.join("") ||
        `Sub-agent finished (reason: ${terminal.reason}, turns: ${terminal.turnCount})`

      return {
        data: {
          output,
          reason: terminal.reason,
          turnCount: terminal.turnCount,
          agentType: agentDef.name,
          model,
          ...worktreeInfo,
        },
      }
    } catch (error) {
      if (isolatedWorkdir) {
        await cleanupIsolatedWorkdir(isolatedWorkdir, false)
      }
      const message = error instanceof Error ? error.message : String(error)
      return { data: { error: message } }
    }
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("Agent", args.description, ctx)
  },

  isConcurrencySafe(): boolean { return false },
  isReadOnly(): boolean { return false },
  executionTarget(): "inline" { return "inline" },
}
