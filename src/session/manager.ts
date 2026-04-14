import { randomUUID } from "node:crypto"
import type { Db, SessionRow, MessageRow, PartRow } from "../storage/db.js"
import type { StreamMessage, ContentBlock } from "../providers/types.js"

export interface CreateSessionInput {
  title: string
  directory: string
  agent?: string
  parentId?: string
  model?: string
}

export class SessionManager {
  constructor(private db: Db) {}

  // ── Session CRUD ─────────────────────────────────────────────────────────

  async create(input: CreateSessionInput): Promise<SessionRow> {
    return this.db.createSession({
      id: randomUUID(),
      title: input.title,
      directory: input.directory,
      agent: input.agent ?? "main",
      parentId: input.parentId,
      model: input.model,
    })
  }

  async get(id: string): Promise<SessionRow | undefined> {
    const row = await this.db.getSession(id)
    return row ?? undefined
  }

  async list(): Promise<SessionRow[]> {
    return this.db.listSessions()
  }

  async delete(id: string): Promise<void> {
    return this.db.deleteSession(id)
  }

  // ── Message / Part helpers ───────────────────────────────────────────────

  async addMessage(sessionId: string, role: string): Promise<MessageRow> {
    return this.db.createMessage({
      id: randomUUID(),
      sessionId,
      role,
    })
  }

  async addPart(
    messageId: string,
    sessionId: string,
    type: string,
    content: unknown,
  ): Promise<PartRow> {
    return this.db.createPart({
      id: randomUUID(),
      messageId,
      sessionId,
      type,
      content,
    })
  }

  // ── History reconstruction ────────────────────────────────────────────────

  /**
   * Rebuild the full conversation history for a session as an array of
   * StreamMessage objects suitable for passing to a provider.
   *
   * Each DB message is mapped to a StreamMessage by collecting its parts
   * and converting them to ContentBlock values.
   */
  async getHistory(sessionId: string): Promise<StreamMessage[]> {
    const messages = await this.db.getSessionMessages(sessionId)
    const parts = await this.db.getSessionParts(sessionId)

    // Group parts by messageId for quick lookup
    const partsByMessage = new Map<string, PartRow[]>()
    for (const part of parts) {
      const list = partsByMessage.get(part.messageId) ?? []
      list.push(part)
      partsByMessage.set(part.messageId, list)
    }

    const history: StreamMessage[] = []

    for (const msg of messages) {
      const role = msg.role as "user" | "assistant" | "system"
      const msgParts = partsByMessage.get(msg.id) ?? []
      const content: ContentBlock[] = []

      for (const part of msgParts) {
        const block = partToContentBlock(part.type, part.content)
        if (block) {
          content.push(block)
        }
      }

      // Always include the message even if parts are empty (e.g. empty user turn)
      history.push({ role, content })
    }

    return history
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function partToContentBlock(type: string, content: unknown): ContentBlock | null {
  if (type === "text") {
    const text = typeof content === "string" ? content : String(content ?? "")
    return { type: "text", text }
  }

  if (type === "tool_use") {
    const c = content as Record<string, unknown>
    return {
      type: "tool_use",
      id: String(c["id"] ?? ""),
      name: String(c["name"] ?? ""),
      input: (c["input"] ?? {}) as Record<string, unknown>,
    }
  }

  if (type === "tool_result") {
    const c = content as Record<string, unknown>
    return {
      type: "tool_result",
      tool_use_id: String(c["tool_use_id"] ?? ""),
      content: String(c["content"] ?? ""),
      ...(c["is_error"] ? { is_error: true } : {}),
    }
  }

  // Unknown part type — skip
  return null
}
