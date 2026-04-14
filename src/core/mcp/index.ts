// src/core/mcp/index.ts
export {
  type ConfigScope,
  type McpStdioConfig,
  type McpSSEConfig,
  type McpHTTPConfig,
  type McpWebSocketConfig,
  type McpSdkConfig,
  type McpServerConfig,
  type ScopedMcpServerConfig,
  type MCPServerStatus,
  type MCPTransportDeps,
  type MCPToolSpec,
  type MCPToolInputSchema,
  type MCPToolResult,
  type MCPToolResultContent,
  type MCPResource,
  type MCPServerConnection,
  type ServerCapabilities,
  type JSONRPCMessage,
  createMcpServerConfig,
  createMcpToolSpec,
  createMcpResource,
} from "./types.js"

export { normalizeNameForMCP } from "./normalization.js"

export {
  mcpInfoFromString,
  buildMcpToolName,
  getMcpPrefix,
  getMcpDisplayName,
  isMcpToolName,
} from "./stringUtils.js"

export { expandEnvVars } from "./envExpansion.js"

export { MCPClient } from "./client.js"

export { MCPConnectionManager, type TransportFactory } from "./connectionManager.js"

export { createMcpToolFromSpec } from "./toolWrapper.js"
