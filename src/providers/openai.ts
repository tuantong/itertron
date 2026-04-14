import OpenAI from "openai"
import type { Provider, StreamEvent, StreamOptions, StreamMessage, ToolDef } from "./types.js"

const OPENAI_MODELS = ["gpt-*", "o1*", "o3*", "o4*"]

function toOpenAIMessages(
  system: string,
  messages: StreamMessage[]
): OpenAI.Chat.ChatCompletionMessageParam[] {
  const result: OpenAI.Chat.ChatCompletionMessageParam[] = []

  if (system) {
    result.push({ role: "system", content: system })
  }

  for (const msg of messages) {
    if (msg.role === "system") {
      // Skip — system is already prepended above
      continue
    }

    if (msg.role === "user" || msg.role === "assistant") {
      // Collect text content only for now
      const textParts = msg.content
        .filter((b) => b.type === "text")
        .map((b) => (b as { type: "text"; text: string }).text)
        .join("")

      if (msg.role === "assistant") {
        // Check for tool_use blocks and emit tool_calls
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
        // user role — also handle tool_result blocks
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

        // Check for image blocks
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

async function* streamOpenAIMessages(
  options: StreamOptions,
  apiKey: string,
): AsyncGenerator<StreamEvent> {
  const client = new OpenAI({ apiKey })

  const messages = toOpenAIMessages(options.system, options.messages)
  const tools = options.tools.length > 0 ? toOpenAITools(options.tools) : undefined

  const params: OpenAI.Chat.ChatCompletionCreateParamsStreaming = {
    model: options.model,
    messages,
    stream: true,
    stream_options: { include_usage: true },
    ...(options.maxTokens !== undefined ? { max_tokens: options.maxTokens } : {}),
    ...(tools ? { tools } : {}),
  }

  const stream = await client.chat.completions.create(params, { signal: options.signal })

  // Accumulate tool calls across chunks (OpenAI streams them in parts)
  const toolCallAccumulator: Map<
    number,
    { id: string; name: string; argsChunks: string[] }
  > = new Map()

  let finishReason = "stop"

  for await (const chunk of stream) {
    const choice = chunk.choices?.[0]

    if (choice) {
      const delta = choice.delta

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

    // Usage comes in the last chunk when stream_options.include_usage is true
    if (chunk.usage) {
      yield {
        type: "usage",
        input: chunk.usage.prompt_tokens,
        output: chunk.usage.completion_tokens,
      }
    }
  }

  // Emit accumulated tool calls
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

export function createOpenAIProvider(apiKey: string): Provider {
  return {
    id: "openai",
    name: "OpenAI",
    models: OPENAI_MODELS,
    stream: (options) => streamOpenAIMessages(options, apiKey),
  }
}
