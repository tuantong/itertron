import Anthropic from "@anthropic-ai/sdk"
import type { Provider, StreamEvent, StreamOptions, StreamMessage, ContentBlock, ToolDef } from "./types.js"

const ANTHROPIC_MODELS = ["claude-opus-4-6", "claude-sonnet-4-6", "claude-haiku-4-5-20251001"]

function toAnthropicMessages(messages: StreamMessage[]): Anthropic.MessageParam[] {
  return messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content.map(toAnthropicContentBlock),
    }))
}

function toAnthropicContentBlock(block: ContentBlock): Anthropic.ContentBlockParam {
  if (block.type === "text") {
    return { type: "text", text: block.text }
  }
  if (block.type === "image") {
    return {
      type: "image",
      source: {
        type: "base64",
        media_type: block.source.media_type as "image/png" | "image/jpeg" | "image/gif" | "image/webp",
        data: block.source.data,
      },
    }
  }
  if (block.type === "tool_use") {
    return { type: "tool_use", id: block.id, name: block.name, input: block.input }
  }
  if (block.type === "tool_result") {
    return {
      type: "tool_result",
      tool_use_id: block.tool_use_id,
      content: block.content,
      is_error: block.is_error,
    }
  }
  throw new Error(`Unknown content block type: ${(block as ContentBlock).type}`)
}

function toAnthropicTools(tools: ToolDef[]): Anthropic.Tool[] {
  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.input_schema as Anthropic.Tool["input_schema"],
  }))
}

async function* streamAnthropicMessages(
  options: StreamOptions,
  apiKey: string,
): AsyncGenerator<StreamEvent> {
  const client = new Anthropic({ apiKey })

  const params: Anthropic.MessageStreamParams = {
    model: options.model,
    max_tokens: options.maxTokens ?? 8192,
    system: options.system,
    messages: toAnthropicMessages(options.messages),
    tools: toAnthropicTools(options.tools),
  }

  if (options.thinking?.type === "enabled") {
    params.thinking = { type: "enabled", budget_tokens: options.thinking.budgetTokens }
  }

  const stream = client.messages.stream(params, { signal: options.signal })

  // Track tool input accumulation per block index
  const toolAccumulator: Map<number, { id: string; name: string; jsonChunks: string[] }> = new Map()

  for await (const event of stream) {
    if (event.type === "message_start") {
      const usage = event.message.usage
      yield {
        type: "usage",
        input: usage.input_tokens,
        output: usage.output_tokens,
        cacheRead: (usage as { cache_read_input_tokens?: number }).cache_read_input_tokens,
        cacheWrite: (usage as { cache_creation_input_tokens?: number }).cache_creation_input_tokens,
      }
    } else if (event.type === "content_block_start") {
      const block = event.content_block
      if (block.type === "tool_use") {
        toolAccumulator.set(event.index, { id: block.id, name: block.name, jsonChunks: [] })
      }
    } else if (event.type === "content_block_delta") {
      const delta = event.delta
      if (delta.type === "text_delta") {
        yield { type: "text-delta", text: delta.text }
      } else if (delta.type === "thinking_delta") {
        yield { type: "thinking-delta", text: delta.thinking }
      } else if (delta.type === "input_json_delta") {
        const acc = toolAccumulator.get(event.index)
        if (acc) {
          acc.jsonChunks.push(delta.partial_json)
        }
      }
    } else if (event.type === "content_block_stop") {
      const acc = toolAccumulator.get(event.index)
      if (acc) {
        const json = acc.jsonChunks.join("")
        let args: Record<string, unknown> = {}
        try {
          args = json ? JSON.parse(json) : {}
        } catch {
          args = {}
        }
        yield { type: "tool-call", id: acc.id, name: acc.name, args }
        toolAccumulator.delete(event.index)
      }
    } else if (event.type === "message_delta") {
      const usage = event.usage
      yield {
        type: "usage",
        input: 0,
        output: usage.output_tokens,
      }
      yield { type: "done", stopReason: event.delta.stop_reason ?? "end_turn" }
    }
  }
}

export function createAnthropicProvider(apiKey: string): Provider {
  return {
    id: "anthropic",
    name: "Anthropic",
    models: ANTHROPIC_MODELS,
    stream: (options) => streamAnthropicMessages(options, apiKey),
  }
}
