// src/core/mcp/types.ts

// ── ConfigScope ──────────────────────────────────────────────────────────────

export type ConfigScope = "local" | "user" | "project" | "dynamic" | "enterprise"

// ── Transport Configs ────────────────────────────────────────────────────────

export interface McpStdioConfig {
  transport: "stdio"
  command: string
  args: string[]
  env: Record<string, string>
}

export interface McpSSEConfig {
  transport: "sse"
  url: string
  headers?: Record<string, string>
}

export interface McpHTTPConfig {
  transport: "http"
  url: string
  headers?: Record<string, string>
}

export interface McpWebSocketConfig {
  transport: "websocket"
  url: string
  headers?: Record<string, string>
}

export interface McpSdkConfig {
  transport: "sdk"
  modulePath: string
}

// ── McpServerConfig ──────────────────────────────────────────────────────────

export type McpServerConfig =
  | McpStdioConfig
  | McpSSEConfig
  | McpHTTPConfig
  | McpWebSocketConfig
  | McpSdkConfig

// ── ScopedMcpServerConfig ────────────────────────────────────────────────────

export type ScopedMcpServerConfig = McpServerConfig & { scope: ConfigScope }

// ── MCPServerStatus ──────────────────────────────────────────────────────────

export type MCPServerStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "error"
  | "needs-auth"
  | "disabled"

// ── JSONRPCMessage ───────────────────────────────────────────────────────────

export interface JSONRPCMessage {
  jsonrpc: "2.0"
  id?: string | number | null
  method?: string
  params?: unknown
  result?: unknown
  error?: {
    code: number
    message: string
    data?: unknown
  }
}

// ── ServerCapabilities ───────────────────────────────────────────────────────

export interface ServerCapabilities {
  tools?: boolean
  resources?: boolean
  prompts?: boolean
}

// ── MCPTransportDeps ─────────────────────────────────────────────────────────

export interface MCPTransportDeps {
  connect: () => Promise<void>
  disconnect: () => Promise<void>
  send: (message: JSONRPCMessage) => Promise<JSONRPCMessage>
  onClose: (handler: () => void) => void
  onError: (handler: (error: Error) => void) => void
}

// ── MCPToolInputSchema ───────────────────────────────────────────────────────

export interface MCPToolInputSchema {
  type: "object"
  properties?: Record<string, { type: string; description?: string; [key: string]: unknown }>
  required?: string[]
  [key: string]: unknown
}

// ── MCPToolSpec ──────────────────────────────────────────────────────────────

export interface MCPToolSpec {
  name: string
  description: string
  inputSchema?: MCPToolInputSchema
}

// ── MCPToolResultContent ─────────────────────────────────────────────────────

export interface MCPToolResultContent {
  type: "text" | "image" | "resource"
  text?: string
  data?: string
  mimeType?: string
}

// ── MCPToolResult ────────────────────────────────────────────────────────────

export interface MCPToolResult {
  content: MCPToolResultContent[]
  isError?: boolean
}

// ── MCPResource ──────────────────────────────────────────────────────────────

export interface MCPResource {
  uri: string
  name: string
  description?: string
  mimeType?: string
  server: string
}

// ── MCPServerConnection ──────────────────────────────────────────────────────

export interface MCPServerConnection {
  name: string
  status: MCPServerStatus
  toolCount: number
  config: McpServerConfig
  capabilities?: ServerCapabilities
  error?: string
}

// ── Factory: createMcpServerConfig ───────────────────────────────────────────

type CreateStdioInput = { transport: "stdio"; command: string; args?: string[]; env?: Record<string, string> }
type CreateSSEInput = { transport: "sse"; url: string; headers?: Record<string, string> }
type CreateHTTPInput = { transport: "http"; url: string; headers?: Record<string, string> }
type CreateWebSocketInput = { transport: "websocket"; url: string; headers?: Record<string, string> }
type CreateSdkInput = { transport: "sdk"; modulePath: string }

type CreateMcpServerConfigInput =
  | CreateStdioInput
  | CreateSSEInput
  | CreateHTTPInput
  | CreateWebSocketInput
  | CreateSdkInput

export function createMcpServerConfig(input: CreateStdioInput): McpStdioConfig
export function createMcpServerConfig(input: CreateSSEInput): McpSSEConfig
export function createMcpServerConfig(input: CreateHTTPInput): McpHTTPConfig
export function createMcpServerConfig(input: CreateWebSocketInput): McpWebSocketConfig
export function createMcpServerConfig(input: CreateSdkInput): McpSdkConfig
export function createMcpServerConfig(input: CreateMcpServerConfigInput): McpServerConfig {
  if (input.transport === "stdio") {
    return {
      transport: "stdio",
      command: input.command,
      args: input.args ?? [],
      env: input.env ?? {},
    }
  }
  if (input.transport === "sse") {
    return { transport: "sse", url: input.url, ...(input.headers ? { headers: input.headers } : {}) }
  }
  if (input.transport === "http") {
    return { transport: "http", url: input.url, ...(input.headers ? { headers: input.headers } : {}) }
  }
  if (input.transport === "websocket") {
    return { transport: "websocket", url: input.url, ...(input.headers ? { headers: input.headers } : {}) }
  }
  // sdk
  return { transport: "sdk", modulePath: input.modulePath }
}

// ── Factory: createMcpToolSpec ───────────────────────────────────────────────

export type CreateMcpToolSpecInput = Pick<MCPToolSpec, "name" | "description"> &
  Partial<Pick<MCPToolSpec, "inputSchema">>

export function createMcpToolSpec(input: CreateMcpToolSpecInput): MCPToolSpec {
  return {
    name: input.name,
    description: input.description,
    ...(input.inputSchema !== undefined ? { inputSchema: input.inputSchema } : {}),
  }
}

// ── Factory: createMcpResource ───────────────────────────────────────────────

export type CreateMcpResourceInput = Pick<MCPResource, "uri" | "name" | "server"> &
  Partial<Pick<MCPResource, "description" | "mimeType">>

export function createMcpResource(input: CreateMcpResourceInput): MCPResource {
  return {
    uri: input.uri,
    name: input.name,
    server: input.server,
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.mimeType !== undefined ? { mimeType: input.mimeType } : {}),
  }
}
