export type StreamEvent =
  | { type: "text-delta"; text: string }
  | { type: "thinking-delta"; text: string }
  | { type: "tool-call"; id: string; name: string; args: Record<string, unknown> }
  | { type: "usage"; input: number; output: number; cacheRead?: number; cacheWrite?: number }
  | { type: "status"; message: string }
  | { type: "done"; stopReason: string }

export interface StreamOptions {
  model: string
  system: string
  messages: StreamMessage[]
  tools: ToolDef[]
  maxTokens?: number
  thinking?: { type: "enabled"; budgetTokens: number } | { type: "disabled" }
  signal?: AbortSignal
}

export interface StreamMessage {
  role: "user" | "assistant" | "system"
  content: ContentBlock[]
}

export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean }
  | { type: "thinking"; thinking: string }
  | { type: "redacted_thinking" }

export interface ToolDef {
  name: string
  description: string
  input_schema: Record<string, unknown>
}

export interface Provider {
  id: string
  name: string
  models: string[]
  stream(options: StreamOptions): AsyncGenerator<StreamEvent>
}
