import type { StreamMessage } from "../../providers/types.js"
import type { CompactionDeps } from "./types.js"

const MIN_PRESERVED_MESSAGES = 2

export interface SnipResult {
  messages: StreamMessage[]
  snipped: boolean
  messagesRemoved: number
  tokensFreed: number
}

function estimateMessageTokens(
  msg: StreamMessage,
  estimateTokens: (text: string) => number,
): number {
  const text = msg.content
    .map((b) => {
      if (b.type === "text") return b.text
      if (b.type === "tool_use") return JSON.stringify(b.input)
      if (b.type === "tool_result") return b.content
      return ""
    })
    .join("\n")
  return estimateTokens(text)
}

export function snipHistory(
  messages: StreamMessage[],
  tokenBudget: number,
  deps: CompactionDeps,
): SnipResult {
  if (messages.length <= MIN_PRESERVED_MESSAGES) {
    return { messages, snipped: false, messagesRemoved: 0, tokensFreed: 0 }
  }

  const tokenCosts = messages.map((m) => estimateMessageTokens(m, deps.estimateTokens))
  const totalTokens = tokenCosts.reduce((sum, t) => sum + t, 0)

  if (totalTokens <= tokenBudget) {
    return { messages, snipped: false, messagesRemoved: 0, tokensFreed: 0 }
  }

  let keepFromIndex = messages.length - MIN_PRESERVED_MESSAGES
  let keptTokens = tokenCosts.slice(keepFromIndex).reduce((sum, t) => sum + t, 0)

  for (let i = keepFromIndex - 1; i >= 0; i--) {
    if (keptTokens + tokenCosts[i] <= tokenBudget) {
      keepFromIndex = i
      keptTokens += tokenCosts[i]
    } else {
      break
    }
  }

  const kept = messages.slice(keepFromIndex)
  const removedCount = messages.length - kept.length

  if (removedCount === 0) {
    return { messages, snipped: false, messagesRemoved: 0, tokensFreed: 0 }
  }

  return {
    messages: kept,
    snipped: true,
    messagesRemoved: removedCount,
    tokensFreed: totalTokens - keptTokens,
  }
}
