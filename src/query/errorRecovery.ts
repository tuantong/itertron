import type { StreamMessage } from "../providers/types.js"

export const MAX_OUTPUT_TOKENS_RECOVERY_LIMIT = 3
export const ESCALATED_MAX_TOKENS = 64_000
export const DEFAULT_MAX_OUTPUT_TOKENS = 8_192

export function isMaxOutputTokensStop(stopReason: string | undefined): boolean {
  return stopReason === "max_tokens"
}

export function isPromptTooLongStop(stopReason: string | undefined): boolean {
  return stopReason === "prompt_too_long"
}

export function shouldEscalateMaxTokens(currentOverride: number | undefined): boolean {
  return currentOverride === undefined
}

export function buildMaxTokensRecoveryMessage(): StreamMessage {
  return {
    role: "user",
    content: [
      {
        type: "text",
        text: "Output token limit hit. Please resume directly from where you left off — no apology, no recap, no repetition. Continue the exact output.",
      },
    ],
  }
}

export function buildPromptTooLongErrorMessage(): StreamMessage {
  return {
    role: "assistant",
    content: [
      {
        type: "text",
        text: "The conversation has exceeded the context window. Please use /compact to summarize the conversation, or start a new session.",
      },
    ],
  }
}
