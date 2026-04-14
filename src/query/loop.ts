import type { QueryParams, Terminal } from "./types.js"
import type { StreamEvent } from "../providers/types.js"
import type { QueryDeps, QueryEvent } from "../core/query/types.js"
import { query } from "../core/query/query.js"
import { microcompact, compactMessages } from "./compaction.js"
import { snipHistory } from "../core/context/snipHistory.js"

/**
 * Legacy query loop adapter.
 * Builds QueryDeps from the provided Provider, then consumes the core
 * async generator, forwarding events to the onEvent callback.
 */
export async function queryLoop(params: QueryParams): Promise<Terminal> {
  const deps: QueryDeps = {
    callModel: (opts) => params.provider.stream(opts),
    microcompact,
    autocompact: (messages, model) =>
      compactMessages(messages, params.provider, model),
    snipHistory,
    uuid: () => crypto.randomUUID(),
  }

  const gen = query({
    deps,
    model: params.model,
    systemPrompt: params.systemPrompt,
    messages: params.messages,
    tools: params.tools,
    permissions: params.permissions,
    toolContext: params.toolContext,
    state: params.state,
    thinkingConfig: params.thinkingConfig,
    mainLoopModel: params.mainLoopModel,
    modelConfig: params.modelConfig,
    maxTurns: params.maxTurns,
    bus: params.bus,
    maxOutputTokensOverride: params.maxOutputTokensOverride,
    stopHooks: params.stopHooks,
    signal: params.signal,
  })

  let result = await gen.next()
  while (!result.done) {
    const event = result.value
    forwardToLegacy(event, params.onEvent)
    result = await gen.next()
  }

  return result.value
}

/**
 * Map QueryEvent → StreamEvent for legacy onEvent callbacks.
 * Events that have no StreamEvent equivalent are silently dropped.
 */
function forwardToLegacy(
  event: QueryEvent,
  onEvent: (event: StreamEvent) => void,
): void {
  switch (event.type) {
    case "text-delta":
      onEvent({ type: "text-delta", text: event.text })
      break
    case "thinking-delta":
      onEvent({ type: "thinking-delta", text: event.text })
      break
    case "tool-call":
      onEvent({ type: "tool-call", id: event.id, name: event.name, args: event.args })
      break
    case "usage":
      onEvent({
        type: "usage",
        input: event.input,
        output: event.output,
        cacheRead: event.cacheRead,
        cacheWrite: event.cacheWrite,
      })
      break
    case "status":
      onEvent({ type: "status", message: event.message })
      break
    case "done":
      onEvent({ type: "done", stopReason: event.stopReason })
      break
    case "error":
      if (!event.recoverable) {
        onEvent({
          type: "text-delta",
          text: `\n\n[${event.error.message}]\n`,
        })
      }
      break
    // stream_request_start, stream_request_end, message, tool_execution_start,
    // tool_execution_end, tool_progress: no legacy StreamEvent equivalent — skip
  }
}
