import type { Db, MemoryRow } from "../storage/db.js"

const HOLDER_STALE_MS = 60 * 60 * 1000 // 1 hour

export type MemoryManifestEntry = {
  id: string
  name: string
  type: string
  description: string
}

function isProcessRunning(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

export class MemoryDb {
  constructor(private db: Db) {}

  async list(): Promise<MemoryRow[]> {
    return this.db.listMemory()
  }

  async get(id: string): Promise<MemoryRow | null> {
    return this.db.getMemory(id)
  }

  async create(input: { id: string; name: string; type: string; description: string; content: string }): Promise<MemoryRow> {
    return this.db.createMemory(input)
  }

  async update(id: string, updates: Partial<{ content: string; description: string; name: string; type: string }>): Promise<void> {
    return this.db.updateMemory(id, updates)
  }

  async delete(id: string): Promise<void> {
    return this.db.deleteMemory(id)
  }

  async getMemoryManifest(): Promise<MemoryManifestEntry[]> {
    const rows = await this.db.listMemory()
    return rows.map((r) => ({ id: r.id, name: r.name, type: r.type, description: r.description }))
  }

  async readLastConsolidatedAt(): Promise<number> {
    const state = await this.db.getConsolidationState()
    return state?.lastConsolidatedAt ?? 0
  }

  async tryAcquireLock(): Promise<number | null> {
    const state = await this.db.getConsolidationState()
    const now = Date.now()

    if (state && state.holderPid !== null) {
      const age = now - (state.acquiredAt ?? 0)
      if (age < HOLDER_STALE_MS && isProcessRunning(state.holderPid)) {
        return null
      }
    }

    const priorTimestamp = state?.lastConsolidatedAt ?? 0
    await this.db.upsertConsolidationState({
      lastConsolidatedAt: now,
      holderPid: process.pid,
      acquiredAt: now,
    })

    const verify = await this.db.getConsolidationState()
    if (verify?.holderPid !== process.pid) return null

    return priorTimestamp
  }

  async rollbackLock(priorTimestamp: number): Promise<void> {
    await this.db.upsertConsolidationState({
      lastConsolidatedAt: priorTimestamp,
      holderPid: null,
      acquiredAt: null,
    })
  }

  async recordConsolidation(): Promise<void> {
    await this.db.upsertConsolidationState({
      lastConsolidatedAt: Date.now(),
      holderPid: process.pid,
      acquiredAt: Date.now(),
    })
  }

  async listSessionsSince(sinceMs: number, currentSessionId: string): Promise<string[]> {
    const sessions = await this.db.listSessions()
    return sessions
      .filter((s) => {
        if (s.id === currentSessionId) return false
        if (!s.updatedAt) return false
        return new Date(s.updatedAt).getTime() > sinceMs
      })
      .map((s) => s.id)
  }
}
