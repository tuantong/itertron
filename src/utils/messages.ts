export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean }

export interface StreamMessage {
  role: "user" | "assistant" | "system"
  content: ContentBlock[]
}

// ---------------------------------------------------------------------------
// Constructors
// ---------------------------------------------------------------------------

export interface ImageAttachment {
  base64: string
  mediaType: string
}

export function createUserMessage(text: string, images?: ImageAttachment[]): StreamMessage {
  const content: ContentBlock[] = []
  if (images) {
    for (const img of images) {
      content.push({
        type: "image",
        source: { type: "base64", media_type: img.mediaType, data: img.base64 },
      })
    }
  }
  content.push({ type: "text", text })
  return { role: "user", content }
}

export function createAssistantMessage(text: string): StreamMessage {
  return { role: "assistant", content: [{ type: "text", text }] }
}

export function createSystemMessage(text: string): StreamMessage {
  return { role: "system", content: [{ type: "text", text }] }
}

export function createToolResultMessage(
  toolUseId: string,
  content: string,
  isError = false,
): StreamMessage {
  const block: ContentBlock = {
    type: "tool_result",
    tool_use_id: toolUseId,
    content,
    ...(isError ? { is_error: true } : {}),
  }
  return { role: "user", content: [block] }
}

// ---------------------------------------------------------------------------
// Accessors
// ---------------------------------------------------------------------------

/** Return all text content joined with newlines. */
export function getTextContent(message: StreamMessage): string {
  return message.content
    .filter((b): b is { type: "text"; text: string } => b.type === "text")
    .map((b) => b.text)
    .join("\n")
}

/** Return all tool_use blocks from a message. */
export function getToolUseBlocks(
  message: StreamMessage,
): Array<{ type: "tool_use"; id: string; name: string; input: Record<string, unknown> }> {
  return message.content.filter(
    (b): b is { type: "tool_use"; id: string; name: string; input: Record<string, unknown> } =>
      b.type === "tool_use",
  )
}

/**
 * Derive a short, human-readable id from a longer id string.
 * Returns first 8 chars.
 */
export function deriveShortId(id: string): string {
  return id.slice(0, 8)
}
