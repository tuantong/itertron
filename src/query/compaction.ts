import type { StreamMessage, ContentBlock, Provider } from "../providers/types.js"
import { getAutoCompactThreshold } from "../utils/tokens.js"
import { calculateTokenState } from "./tokenBudget.js"

const MAX_COMPACTION_FAILURES = 3
const MICROCOMPACT_THRESHOLD_BYTES = 10_000
const MICROCOMPACT_TRUNCATE_BYTES = 500

/**
 * Check whether we should trigger auto-compaction.
 * Respects a circuit breaker that stops trying after MAX_COMPACTION_FAILURES.
 */
export function shouldAutoCompact(
  messages: StreamMessage[],
  model: string,
  consecutiveFailures: number,
): boolean {
  if (consecutiveFailures >= MAX_COMPACTION_FAILURES) return false

  const { estimatedTokens } = calculateTokenState(messages, model)
  const threshold = getAutoCompactThreshold(model)
  return estimatedTokens >= threshold
}

/**
 * Summarize the conversation history using the LLM, then return:
 *   - a single system-style user message containing the summary
 *   - followed by the last 2 original messages (to preserve immediate context)
 */
export async function compactMessages(
  messages: StreamMessage[],
  provider: Provider,
  model: string,
): Promise<StreamMessage[]> {
  // Build a snapshot of the full conversation to summarize
  const conversationText = messages
    .map((m) => {
      const role = m.role.toUpperCase()
      const text = m.content
        .map((b) => {
          if (b.type === "text") return b.text
          if (b.type === "tool_use") return `[Tool call: ${b.name}(${JSON.stringify(b.input)})]`
          if (b.type === "tool_result") return `[Tool result: ${b.content}]`
          return ""
        })
        .join("\n")
      return `${role}: ${text}`
    })
    .join("\n\n")

  const summaryPrompt = `Please provide a concise but complete summary of the following conversation. Preserve all important facts, decisions, file changes, tool results, and context that would be needed to continue the work effectively. Be thorough — this summary will replace the full conversation history.\n\n<conversation>\n${conversationText}\n</conversation>`

  let summaryText = ""
  const summaryMessages: StreamMessage[] = [
    { role: "user", content: [{ type: "text", text: summaryPrompt }] },
  ]

  for await (const event of provider.stream({
    model,
    system: "You are a helpful assistant that summarizes conversations accurately and concisely.",
    messages: summaryMessages,
    tools: [],
    maxTokens: 4096,
  })) {
    if (event.type === "text-delta") {
      summaryText += event.text
    }
  }

  const summaryMessage: StreamMessage = {
    role: "user",
    content: [
      {
        type: "text",
        text: `[Conversation summary — context window was compacted]\n\n${summaryText}`,
      },
    ],
  }

  // Preserve the last 2 original messages for immediate context
  const tail = messages.slice(-2)

  return [summaryMessage, ...tail]
}

/**
 * Truncate large tool_result content blocks in-place (non-destructively returns new array).
 * Any tool_result content exceeding MICROCOMPACT_THRESHOLD_BYTES is trimmed to
 * MICROCOMPACT_TRUNCATE_BYTES + "...[truncated]".
 */
export function microcompact(messages: StreamMessage[]): StreamMessage[] {
  return messages.map((msg) => {
    const newContent: ContentBlock[] = msg.content.map((block) => {
      if (
        block.type === "tool_result" &&
        block.content.length > MICROCOMPACT_THRESHOLD_BYTES
      ) {
        return {
          ...block,
          content: block.content.slice(0, MICROCOMPACT_TRUNCATE_BYTES) + "...[truncated]",
        }
      }
      return block
    })

    if (newContent === msg.content) return msg
    return { ...msg, content: newContent }
  })
}
