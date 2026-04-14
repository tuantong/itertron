export class ToolExecutionError extends Error {
  constructor(
    public readonly toolName: string,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(`Tool "${toolName}" failed: ${message}`)
    this.name = "ToolExecutionError"
  }
}

export class PromptTooLongError extends Error {
  constructor(
    public readonly estimatedTokens: number,
    public readonly contextWindow: number,
  ) {
    super(
      `Prompt is too long: ~${estimatedTokens} tokens exceeds context window of ${contextWindow}`,
    )
    this.name = "PromptTooLongError"
  }
}

export class MaxOutputTokensError extends Error {
  constructor(message = "Response was cut off due to max_tokens limit") {
    super(message)
    this.name = "MaxOutputTokensError"
  }
}

/**
 * Coerce an unknown thrown value to an Error instance.
 */
export function toError(value: unknown): Error {
  if (value instanceof Error) return value
  if (typeof value === "string") return new Error(value)
  try {
    return new Error(JSON.stringify(value))
  } catch {
    return new Error(String(value))
  }
}
