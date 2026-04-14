import type { MemoryRow } from "../storage/db.js"
import {
  TYPES_SECTION,
  WHAT_NOT_TO_SAVE_SECTION,
  WHEN_TO_ACCESS_SECTION,
  TRUSTING_RECALL_SECTION,
  MEMORY_TYPES,
} from "./types.js"

export const MAX_MEMORY_LINES = 200
export const MAX_MEMORY_BYTES = 25_000

export type TruncationResult = {
  content: string
  lineCount: number
  byteCount: number
  wasLineTruncated: boolean
  wasByteTruncated: boolean
}

export function truncateMemoryContent(raw: string): TruncationResult {
  const trimmed = raw.trim()
  const contentLines = trimmed.split("\n")
  const lineCount = contentLines.length
  const byteCount = trimmed.length

  const wasLineTruncated = lineCount > MAX_MEMORY_LINES
  const wasByteTruncated = byteCount > MAX_MEMORY_BYTES

  if (!wasLineTruncated && !wasByteTruncated) {
    return { content: trimmed, lineCount, byteCount, wasLineTruncated, wasByteTruncated }
  }

  let truncated = wasLineTruncated
    ? contentLines.slice(0, MAX_MEMORY_LINES).join("\n")
    : trimmed

  if (truncated.length > MAX_MEMORY_BYTES) {
    const cutAt = truncated.lastIndexOf("\n", MAX_MEMORY_BYTES)
    truncated = truncated.slice(0, cutAt > 0 ? cutAt : MAX_MEMORY_BYTES)
  }

  const reason =
    wasByteTruncated && !wasLineTruncated
      ? `${byteCount} bytes (limit: ${MAX_MEMORY_BYTES})`
      : wasLineTruncated && !wasByteTruncated
        ? `${lineCount} lines (limit: ${MAX_MEMORY_LINES})`
        : `${lineCount} lines and ${byteCount} bytes`

  return {
    content: truncated + `\n\n> WARNING: Memory content is ${reason}. Only part was loaded. Keep entries concise.`,
    lineCount,
    byteCount,
    wasLineTruncated,
    wasByteTruncated,
  }
}

export function buildMemoryLines(): string[] {
  const lines: string[] = [
    "# auto memory",
    "",
    "You have a persistent memory system backed by a database.",
    "",
    "You should build up this memory system over time so that future conversations can have a complete picture of who the user is, how they'd like to collaborate with you, what behaviors to avoid or repeat, and the context behind the work the user gives you.",
    "",
    "If the user explicitly asks you to remember something, save it immediately as whichever type fits best. If they ask you to forget something, find and remove the relevant entry.",
    "",
    ...TYPES_SECTION,
    ...WHAT_NOT_TO_SAVE_SECTION,
    "",
    "## How to save memories",
    "",
    "Use the Memory tool to create, update, or delete memories:",
    "",
    `- **create**: requires name, type (one of: ${MEMORY_TYPES.join(", ")}), description, content`,
    "- **update**: requires id, plus any fields to change",
    "- **delete**: requires id",
    "",
    "- For feedback/project types, structure content as: rule/fact, then **Why:** and **How to apply:** lines",
    "- Keep descriptions specific — they are used for relevance matching in future conversations",
    "- Check existing memories before creating (avoid duplicates). Use the Memory tool with action 'list' first.",
    "- Organize semantically by topic, not chronologically",
    "- Update or remove memories that turn out to be wrong or outdated",
    "",
    ...WHEN_TO_ACCESS_SECTION,
    "",
    ...TRUSTING_RECALL_SECTION,
    "",
    "## Memory and other forms of persistence",
    "Memory is one of several persistence mechanisms available to you as you assist the user in a given conversation. The distinction is often that memory can be recalled in future conversations and should not be used for persisting information that is only useful within the scope of the current conversation.",
    "- When to use or update a plan instead of memory: If you are about to start a non-trivial implementation task and would like to reach alignment with the user on your approach you should use a Plan rather than saving this information to memory. Similarly, if you already have a plan within the conversation and you have changed your approach persist that change by updating the plan rather than saving a memory.",
    "- When to use or update tasks instead of memory: When you need to break your work in current conversation into discrete steps or keep track of your progress use tasks instead of saving to memory. Tasks are great for persisting information about the work that needs to be done in the current conversation, but memory should be reserved for information that will be useful in future conversations.",
    "",
  ]

  return lines
}

export function formatMemoryEntries(entries: MemoryRow[]): string {
  if (entries.length === 0) {
    return "Your memory is currently empty. When you save new memories, they will appear here."
  }

  const lines: string[] = []

  for (const entry of entries) {
    lines.push(`### ${entry.name} (id: ${entry.id})`)
    lines.push(`Type: ${entry.type} | Updated: ${entry.updatedAt ?? "unknown"}`)
    if (entry.description) {
      lines.push(entry.description)
    }
    lines.push("")
    if (entry.content) {
      lines.push(entry.content)
    }
    lines.push("")
  }

  return lines.join("\n").trim()
}

export function buildMemoryPrompt(entries: MemoryRow[]): string {
  const lines = buildMemoryLines()

  lines.push("## Current memories", "")

  const formatted = formatMemoryEntries(entries)
  const truncated = truncateMemoryContent(formatted)
  lines.push(truncated.content)

  return lines.join("\n")
}
