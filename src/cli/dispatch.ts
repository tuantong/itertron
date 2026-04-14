// src/cli/dispatch.ts
import type { Store } from "../core/state/types.js"
import type { AppState } from "../core/state/AppState.js"
import type { QueryEvent } from "../core/query/types.js"
import { getModelPricing } from "../core/cost/modelCost.js"

/**
 * CLI-only extensions to AppState.
 * These fields exist on the store at runtime but aren't in the core type.
 */
export interface CliAppState extends AppState {
  streamingText: string
  thinkingText: string
  activeToolCalls: Array<{ id: string; name: string; args: Record<string, unknown> }>
  statusMessage: string
}

export function createCliAppState(base: AppState): CliAppState {
  return {
    ...base,
    streamingText: "",
    thinkingText: "",
    activeToolCalls: [],
    statusMessage: "",
  }
}

/**
 * Produce a user-friendly error string from an API/stream error.
 */
function formatApiError(error: Error): string {
  const msg = error.message ?? ""
  const lower = msg.toLowerCase()

  if (lower.includes("credit balance is too low") || lower.includes("insufficient_credits")) {
    return "\u26a0 Your credit balance is too low. Add credits at console.anthropic.com/settings/billing"
  }
  if (lower.includes("invalid x-api-key") || lower.includes("invalid api key")) {
    return "\u26a0 Invalid API key. Check your ANTHROPIC_API_KEY environment variable.\n  Run: export ANTHROPIC_API_KEY=sk-ant-..."
  }
  if (lower.includes("overloaded") || lower.includes("529")) {
    return "\u26a0 The API is temporarily overloaded. Retrying automatically\u2026"
  }
  if (lower.includes("rate limit") || lower.includes("429")) {
    return "\u26a0 Rate limited. Waiting before retry\u2026"
  }
  if (lower.includes("authentication")) {
    return "\u26a0 Authentication failed. Check your API key configuration."
  }
  if (lower.includes("context") && lower.includes("limit")) {
    return "\u26a0 Context window limit reached. The conversation will be automatically compacted."
  }
  if (lower.includes("timeout") || lower.includes("timed out")) {
    return "\u26a0 Request timed out. Retrying\u2026"
  }
  if (lower.includes("503") || lower.includes("loading model") || lower.includes("service unavailable")) {
    const backend = process.platform === "darwin" ? "mlx-lm" : "llama-server"
    return `\u26a0 Local model server unavailable. Is ${backend} running?`
  }
  if (lower.includes("econnrefused") || lower.includes("connection refused") || lower.includes("fetch failed")) {
    const backend = process.platform === "darwin" ? "mlx-lm" : "llama-server"
    return `\u26a0 Cannot connect to local model server. Is ${backend} running?`
  }
  if (lower.includes("organization") && lower.includes("disabled")) {
    return "\u26a0 Your organization has been disabled. Contact support at support.anthropic.com"
  }
  if (lower.includes("token") && lower.includes("revoked")) {
    return "\u26a0 Your API token has been revoked. Generate a new key at console.anthropic.com/settings/keys"
  }

  return `\u26a0 API Error: ${msg}`
}

/**
 * Dispatch a QueryEvent into the AppState store.
 * This is the single point where query generator output mutates CLI state.
 */
export function dispatchQueryEvent(
  store: Store<AppState>,
  event: QueryEvent,
): void {
  switch (event.type) {
    case "stream_request_start":
      store.setState((s) => ({ ...s, isLoading: true }))
      break

    case "stream_request_end":
      break

    case "status":
      store.setState((s) => ({
        ...s,
        statusMessage: event.message,
      }))
      break

    case "text-delta":
      store.setState((s) => ({
        ...s,
        statusMessage: "",
        streamingText: ((s as any).streamingText ?? "") + event.text,
      }))
      break

    case "thinking-delta":
      store.setState((s) => ({
        ...s,
        thinkingText: ((s as any).thinkingText ?? "") + event.text,
      }))
      break

    case "tool-call":
      store.setState((s) => ({
        ...s,
        activeToolCalls: [
          ...((s as any).activeToolCalls ?? []),
          { id: event.id, name: event.name, args: event.args },
        ],
      }))
      break

    case "tool_execution_start":
      break

    case "tool_progress":
      break

    case "tool_execution_end":
      store.setState((s) => ({
        ...s,
        activeToolCalls: [],
      }))
      break

    case "usage": {
      const pricing = getModelPricing(event.model)
      const cost = pricing
        ? (event.input * pricing.input +
            event.output * pricing.output +
            (event.cacheRead ?? 0) * pricing.cacheRead +
            (event.cacheWrite ?? 0) * pricing.cacheWrite) /
          1_000_000
        : 0

      store.setState((s) => {
        const prev = s.costState
        const prevModel = prev.modelUsage[event.model] ?? {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadInputTokens: 0,
          cacheCreationInputTokens: 0,
          webSearchRequests: 0,
        }
        return {
          ...s,
          costState: {
            ...prev,
            totalCostUSD: prev.totalCostUSD + cost,
            modelUsage: {
              ...prev.modelUsage,
              [event.model]: {
                ...prevModel,
                inputTokens: prevModel.inputTokens + event.input,
                outputTokens: prevModel.outputTokens + event.output,
                cacheReadInputTokens:
                  prevModel.cacheReadInputTokens + (event.cacheRead ?? 0),
                cacheCreationInputTokens:
                  prevModel.cacheCreationInputTokens + (event.cacheWrite ?? 0),
                webSearchRequests: prevModel.webSearchRequests,
              },
            },
          },
        }
      })
      break
    }

    case "done":
      // Only clear streaming state — isLoading is managed by the query
      // loop boundary (App.tsx) since the generator may continue with
      // tool execution and additional API calls after each "done".
      store.setState((s) => ({
        ...s,
        streamingText: "",
        thinkingText: "",
      }))
      break

    case "error": {
      const errorText = formatApiError(event.error)
      store.setState((s) => ({
        ...s,
        messages: [
          ...s.messages,
          {
            role: "system" as const,
            content: [{ type: "text" as const, text: errorText }],
          },
        ],
        ...(event.recoverable
          ? {}
          : { isLoading: false, streamingText: "", thinkingText: "", statusMessage: "" }),
      }))
      break
    }

    case "message":
      store.setState((s) => ({
        ...s,
        messages: [...s.messages, event.message],
      }))
      break
  }
}
