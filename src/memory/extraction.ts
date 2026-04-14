import type { StreamMessage, Provider } from "../providers/types.js"
import type { ItertronConfig } from "../config.js"
import type { ProviderRegistry } from "../providers/registry.js"
import type { Db } from "../storage/db.js"
import { MemoryDb } from "./db.js"
import { sideQuery } from "./sideQuery.js"

function isModelVisibleMessage(msg: StreamMessage): boolean {
  return msg.role === "user" || msg.role === "assistant"
}

function countModelVisibleMessagesSince(
  messages: StreamMessage[],
  sinceIndex: number | undefined,
): number {
  const start = sinceIndex !== undefined ? sinceIndex + 1 : 0
  let n = 0
  for (let i = start; i < messages.length; i++) {
    if (isModelVisibleMessage(messages[i])) n++
  }
  return n
}

function hasMemoryWritesSince(
  messages: StreamMessage[],
  sinceIndex: number | undefined,
): boolean {
  const start = sinceIndex !== undefined ? sinceIndex + 1 : 0
  for (let i = start; i < messages.length; i++) {
    const msg = messages[i]
    if (msg.role !== "assistant") continue
    for (const block of msg.content) {
      if (block.type !== "tool_use") continue
      if (block.name !== "Memory") continue
      const input = block.input as Record<string, unknown>
      const action = input.action
      if (action === "create" || action === "update" || action === "delete") {
        return true
      }
    }
  }
  return false
}

function buildExtractionPrompt(newMessageCount: number, existingManifest: string): string {
  return `You are reviewing the last ${newMessageCount} messages in this conversation for memory-worthy information.

Your job: identify any information worth persisting as a memory for future sessions. Use the Memory tool to create, update, or delete entries as needed.

Follow the type taxonomy:
- **user**: role, goals, preferences, knowledge
- **feedback**: corrections + confirmed approaches (include Why: and How to apply:)
- **project**: non-code context (deadlines, decisions, incidents — convert relative dates to absolute)
- **reference**: pointers to external systems

Do NOT save:
- Code patterns, architecture, file paths (derivable from code)
- Git history (use git log)
- Debugging solutions (the fix is in the code)
- Anything in CLAUDE.md
- Ephemeral task details

Be conservative — only save what is genuinely useful for future sessions.

Existing memories:
${existingManifest || "(none)"}

If you find nothing worth saving, respond with "No new memories to save." and do not call any tools.`
}

let extractor:
  | ((
      messages: StreamMessage[],
      lastAssistant: StreamMessage,
      config: ItertronConfig,
      providers: ProviderRegistry,
      db: Db,
    ) => Promise<void>)
  | null = null

export function initExtractMemories(): void {
  let lastProcessedIndex: number | undefined
  let inProgress = false
  let turnsSinceLastExtraction = 0

  async function runExtraction(
    messages: StreamMessage[],
    config: ItertronConfig,
    providers: ProviderRegistry,
    db: Db,
  ): Promise<void> {
    const memDb = new MemoryDb(db)
    const newMessageCount = countModelVisibleMessagesSince(messages, lastProcessedIndex)

    if (newMessageCount === 0) return

    if (hasMemoryWritesSince(messages, lastProcessedIndex)) {
      lastProcessedIndex = messages.length - 1
      return
    }

    turnsSinceLastExtraction++
    if (turnsSinceLastExtraction < 1) return
    turnsSinceLastExtraction = 0

    inProgress = true
    try {
      const manifest = await memDb.getMemoryManifest()
      const manifestText = manifest
        .map((e) => `[${e.id}] ${e.name} (${e.type}): ${e.description}`)
        .join("\n")

      const prompt = buildExtractionPrompt(newMessageCount, manifestText)

      const mediumModel = config.model.medium
      const provider = providers.resolve(mediumModel)
      if (!provider) return

      await sideQuery({
        provider,
        model: mediumModel,
        system: "You are a memory extraction agent. Use the Memory tool to save important information from conversations.",
        messages: [
          ...messages.slice(Math.max(0, (lastProcessedIndex ?? 0) - 1)),
          { role: "user", content: [{ type: "text", text: prompt }] },
        ],
        maxTokens: 1024,
      })

      lastProcessedIndex = messages.length - 1
    } catch {
      // Extraction is best-effort
    } finally {
      inProgress = false
    }
  }

  extractor = async (messages, _lastAssistant, config, providers, db) => {
    if (!config.autoMemoryEnabled) return
    if (inProgress) return
    await runExtraction(messages, config, providers, db)
  }
}

export async function executeExtractMemories(
  messages: StreamMessage[],
  lastAssistant: StreamMessage,
  config: ItertronConfig,
  providers: ProviderRegistry,
  db: Db,
): Promise<void> {
  await extractor?.(messages, lastAssistant, config, providers, db)
}
