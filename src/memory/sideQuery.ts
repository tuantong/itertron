import type { Provider, StreamMessage } from "../providers/types.js"

export interface SideQueryOptions {
  provider: Provider
  model: string
  system: string
  messages: StreamMessage[]
  maxTokens: number
  signal?: AbortSignal
}

/**
 * Lightweight single-turn LLM call. Collects all text deltas into a string.
 * No tool use, no conversation loop. Used by relevance filtering and extraction.
 */
export async function sideQuery(opts: SideQueryOptions): Promise<string> {
  const { provider, model, system, messages, maxTokens, signal } = opts

  const gen = provider.stream({
    model,
    system,
    messages,
    tools: [],
    maxTokens,
    signal,
  })

  let text = ""
  for await (const event of gen) {
    if (signal?.aborted) break
    if (event.type === "text-delta") {
      text += event.text
    }
  }

  return text
}
