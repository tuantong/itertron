import type { StreamMessage } from "../../providers/types.js"
import type { ItertronConfig } from "../../config.js"
import type { ProviderRegistry } from "../../providers/registry.js"
import type { Db } from "../../storage/db.js"
import { MemoryDb } from "../db.js"
import { sideQuery } from "../sideQuery.js"
import { isAutoDreamEnabled, getDreamConfig } from "./config.js"
import { buildConsolidationPrompt } from "./prompt.js"

const SESSION_SCAN_INTERVAL_MS = 10 * 60 * 1000 // 10 minutes

let runner:
  | ((
      messages: StreamMessage[],
      lastAssistant: StreamMessage,
      config: ItertronConfig,
      providers: ProviderRegistry,
      db: Db,
      currentSessionId: string,
    ) => Promise<void>)
  | null = null

export function initAutoDream(): void {
  let lastSessionScanAt = 0

  runner = async function runAutoDream(
    _messages,
    _lastAssistant,
    config,
    providers,
    db,
    currentSessionId,
  ) {
    // Gate 0: Feature gate
    if (!config.autoMemoryEnabled) return
    if (!isAutoDreamEnabled(config)) return

    const memDb = new MemoryDb(db)
    const dreamConfig = getDreamConfig(config)

    // Gate 1: Time gate
    let lastAt: number
    try {
      lastAt = await memDb.readLastConsolidatedAt()
    } catch {
      return
    }
    const hoursSince = (Date.now() - lastAt) / 3_600_000
    if (hoursSince < dreamConfig.minHours) return

    // Gate 2: Session scan (throttled)
    const sinceScanMs = Date.now() - lastSessionScanAt
    if (sinceScanMs < SESSION_SCAN_INTERVAL_MS) return
    lastSessionScanAt = Date.now()

    let sessionIds: string[]
    try {
      sessionIds = await memDb.listSessionsSince(lastAt, currentSessionId)
    } catch {
      return
    }
    if (sessionIds.length < dreamConfig.minSessions) return

    // Gate 3: Lock
    let priorMtime: number | null
    try {
      priorMtime = await memDb.tryAcquireLock()
    } catch {
      return
    }
    if (priorMtime === null) return

    // All gates passed — run dream
    try {
      const mediumModel = config.model.medium
      const provider = providers.resolve(mediumModel)
      if (!provider) {
        await memDb.rollbackLock(priorMtime)
        return
      }

      const prompt = buildConsolidationPrompt({
        sessionCount: sessionIds.length,
        sessionIds,
      })

      await sideQuery({
        provider,
        model: mediumModel,
        system: "You are a memory consolidation agent. Use the Memory tool to organize and improve stored memories.",
        messages: [
          { role: "user", content: [{ type: "text", text: prompt }] },
        ],
        maxTokens: 2048,
      })

      // Success — lock stays at new timestamp
    } catch {
      // Failure — rollback lock so time gate passes again
      await memDb.rollbackLock(priorMtime)
    }
  }
}

export async function executeAutoDream(
  messages: StreamMessage[],
  lastAssistant: StreamMessage,
  config: ItertronConfig,
  providers: ProviderRegistry,
  db: Db,
  currentSessionId: string,
): Promise<void> {
  await runner?.(messages, lastAssistant, config, providers, db, currentSessionId)
}

export async function recordConsolidation(db: Db): Promise<void> {
  const memDb = new MemoryDb(db)
  await memDb.recordConsolidation()
}
