import OpenAI from "openai"
import type { Provider, StreamEvent, StreamOptions, StreamMessage, ToolDef } from "./types.js"

const LOCAL_MODELS = ["local:*"]

function toOpenAIMessages(
  system: string,
  messages: StreamMessage[],
): OpenAI.Chat.ChatCompletionMessageParam[] {
  const result: OpenAI.Chat.ChatCompletionMessageParam[] = []

  if (system) {
    result.push({ role: "system", content: system })
  }

  for (const msg of messages) {
    if (msg.role === "system") continue

    if (msg.role === "user" || msg.role === "assistant") {
      const textParts = msg.content
        .filter((b) => b.type === "text")
        .map((b) => (b as { type: "text"; text: string }).text)
        .join("")

      if (msg.role === "assistant") {
        const toolUseBlocks = msg.content.filter((b) => b.type === "tool_use") as Array<{
          type: "tool_use"
          id: string
          name: string
          input: Record<string, unknown>
        }>

        if (toolUseBlocks.length > 0) {
          result.push({
            role: "assistant",
            content: textParts || null,
            tool_calls: toolUseBlocks.map((b) => ({
              id: b.id,
              type: "function" as const,
              function: { name: b.name, arguments: JSON.stringify(b.input) },
            })),
          })
        } else {
          result.push({ role: "assistant", content: textParts })
        }
      } else {
        const toolResultBlocks = msg.content.filter((b) => b.type === "tool_result") as Array<{
          type: "tool_result"
          tool_use_id: string
          content: string
          is_error?: boolean
        }>

        for (const tr of toolResultBlocks) {
          result.push({
            role: "tool",
            tool_call_id: tr.tool_use_id,
            content: tr.content,
          })
        }

        const imageBlocks = msg.content.filter((b) => b.type === "image") as Array<{
          type: "image"
          source: { type: "base64"; media_type: string; data: string }
        }>

        if (imageBlocks.length > 0) {
          const parts: OpenAI.Chat.ChatCompletionContentPart[] = []
          for (const img of imageBlocks) {
            parts.push({
              type: "image_url",
              image_url: { url: `data:${img.source.media_type};base64,${img.source.data}` },
            })
          }
          if (textParts) {
            parts.push({ type: "text", text: textParts })
          }
          result.push({ role: "user", content: parts })
        } else if (textParts) {
          result.push({ role: "user", content: textParts })
        }
      }
    }
  }

  return result
}

function toOpenAITools(tools: ToolDef[]): OpenAI.Chat.ChatCompletionTool[] {
  return tools.map((t) => ({
    type: "function" as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.input_schema,
    },
  }))
}

const MODEL_LOADING_MAX_RETRIES = 30  // Up to ~60s of waiting
const MODEL_LOADING_RETRY_DELAY_MS = 2000

function isModelLoadingError(error: unknown): boolean {
  if (error instanceof OpenAI.APIError && error.status === 503) return true
  const msg = error instanceof Error ? error.message : String(error)
  const lower = msg.toLowerCase()
  return lower.includes("503")
    || lower.includes("loading model")
    || lower.includes("service unavailable")
    || lower.includes("econnrefused")
    || lower.includes("connection refused")
    || lower.includes("fetch failed")
}

async function* streamLocalMessages(
  options: StreamOptions,
  baseURL: string,
): AsyncGenerator<StreamEvent> {
  const client = new OpenAI({
    apiKey: "local",           // Local server doesn't need a real key
    baseURL,
    timeout: 5 * 60_000,      // 5 min — local models can be slow on first token
  })

  const messages = toOpenAIMessages(options.system, options.messages)
  const tools = options.tools.length > 0 ? toOpenAITools(options.tools) : undefined

  // Strip "local:" prefix — server expects bare model names
  const model = options.model.startsWith("local:") ? options.model.slice(6) : options.model

  const params: OpenAI.Chat.ChatCompletionCreateParamsStreaming = {
    model,
    messages,
    stream: true,
    ...(options.maxTokens !== undefined ? { max_tokens: options.maxTokens } : {}),
    ...(tools ? { tools } : {}),
  }

  // Retry on 503 (model loading) with status updates
  let stream: Awaited<ReturnType<typeof client.chat.completions.create>>
  for (let attempt = 0; ; attempt++) {
    try {
      stream = await client.chat.completions.create(params, { signal: options.signal })
      if (attempt > 0) {
        // Clear the loading status
        yield { type: "status", message: "" }
      }
      break
    } catch (error) {
      if (isModelLoadingError(error) && attempt < MODEL_LOADING_MAX_RETRIES) {
        const backend = process.platform === "darwin" ? "mlx-lm" : "llama-server"
        yield { type: "status", message: `waiting for local model (${backend})` }
        await new Promise((resolve) => setTimeout(resolve, MODEL_LOADING_RETRY_DELAY_MS))
        continue
      }
      throw error
    }
  }

  const toolCallAccumulator: Map<
    number,
    { id: string; name: string; argsChunks: string[] }
  > = new Map()

  let finishReason = "stop"

  for await (const chunk of stream) {
    const choice = chunk.choices?.[0]

    if (choice) {
      const delta = choice.delta as typeof choice.delta & {
        reasoning?: string
        reasoning_content?: string
      }

      // Reasoning models emit thinking tokens in a non-standard field while
      // "content" stays empty: "reasoning" (e.g. qwen3.5 via mlx-lm) or
      // "reasoning_content" (SGLang, vLLM, llama-server).
      const reasoning = delta.reasoning ?? delta.reasoning_content
      if (reasoning) {
        yield { type: "thinking-delta", text: reasoning }
      }

      if (delta.content) {
        yield { type: "text-delta", text: delta.content }
      }

      if (delta.tool_calls) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index
          if (!toolCallAccumulator.has(idx)) {
            toolCallAccumulator.set(idx, { id: tc.id ?? "", name: tc.function?.name ?? "", argsChunks: [] })
          }
          const acc = toolCallAccumulator.get(idx)!
          if (tc.id) acc.id = tc.id
          if (tc.function?.name) acc.name = tc.function.name
          if (tc.function?.arguments) acc.argsChunks.push(tc.function.arguments)
        }
      }

      if (choice.finish_reason) {
        finishReason = choice.finish_reason
      }
    }

    if (chunk.usage) {
      yield {
        type: "usage",
        input: chunk.usage.prompt_tokens,
        output: chunk.usage.completion_tokens,
      }
    }
  }

  for (const [, acc] of toolCallAccumulator) {
    const argsStr = acc.argsChunks.join("")
    let args: Record<string, unknown> = {}
    try {
      args = argsStr ? JSON.parse(argsStr) : {}
    } catch {
      args = {}
    }
    yield { type: "tool-call", id: acc.id, name: acc.name, args }
  }

  yield { type: "done", stopReason: finishReason }
}

export function createLocalProvider(baseURL: string): Provider {
  return {
    id: "local",
    name: "Local",
    models: LOCAL_MODELS,
    stream: (options) => streamLocalMessages(options, baseURL),
  }
}
