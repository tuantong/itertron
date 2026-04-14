// src/core/mcp/types.test.ts
import { describe, it, expect } from "vitest"
import {
  createMcpServerConfig,
  createMcpToolSpec,
  createMcpResource,
} from "./types.js"
import type {
  ConfigScope,
  MCPServerStatus,
  McpStdioConfig,
  McpSSEConfig,
  McpHTTPConfig,
  McpWebSocketConfig,
  McpSdkConfig,
  McpServerConfig,
  ScopedMcpServerConfig,
  JSONRPCMessage,
  ServerCapabilities,
  MCPTransportDeps,
  MCPToolInputSchema,
  MCPToolSpec,
  MCPToolResultContent,
  MCPToolResult,
  MCPResource,
  MCPServerConnection,
} from "./types.js"

// ── createMcpServerConfig ────────────────────────────────────────────────────

describe("createMcpServerConfig", () => {
  it("creates stdio config with defaults", () => {
    const cfg = createMcpServerConfig({ transport: "stdio", command: "mcp-server" })
    expect(cfg.transport).toBe("stdio")
    expect((cfg as McpStdioConfig).command).toBe("mcp-server")
    expect((cfg as McpStdioConfig).args).toEqual([])
    expect((cfg as McpStdioConfig).env).toEqual({})
  })

  it("creates stdio config with args and env", () => {
    const cfg = createMcpServerConfig({
      transport: "stdio",
      command: "mcp-server",
      args: ["--verbose", "--port", "8080"],
      env: { API_KEY: "secret", DEBUG: "true" },
    })
    expect((cfg as McpStdioConfig).args).toEqual(["--verbose", "--port", "8080"])
    expect((cfg as McpStdioConfig).env).toEqual({ API_KEY: "secret", DEBUG: "true" })
  })

  it("creates SSE config", () => {
    const cfg = createMcpServerConfig({ transport: "sse", url: "http://localhost:3001/sse" })
    expect(cfg.transport).toBe("sse")
    expect((cfg as McpSSEConfig).url).toBe("http://localhost:3001/sse")
  })

  it("creates HTTP config with headers", () => {
    const cfg = createMcpServerConfig({
      transport: "http",
      url: "https://api.example.com/mcp",
      headers: { Authorization: "Bearer token123" },
    })
    expect(cfg.transport).toBe("http")
    expect((cfg as McpHTTPConfig).url).toBe("https://api.example.com/mcp")
    expect((cfg as McpHTTPConfig).headers).toEqual({ Authorization: "Bearer token123" })
  })

  it("creates WebSocket config", () => {
    const cfg = createMcpServerConfig({ transport: "websocket", url: "ws://localhost:3002" })
    expect(cfg.transport).toBe("websocket")
    expect((cfg as McpWebSocketConfig).url).toBe("ws://localhost:3002")
  })

  it("creates SDK config", () => {
    const cfg = createMcpServerConfig({ transport: "sdk", modulePath: "./my-mcp-server.js" })
    expect(cfg.transport).toBe("sdk")
    expect((cfg as McpSdkConfig).modulePath).toBe("./my-mcp-server.js")
  })
})

// ── createMcpToolSpec ────────────────────────────────────────────────────────

describe("createMcpToolSpec", () => {
  it("creates tool spec with required fields only", () => {
    const spec = createMcpToolSpec({ name: "list_files", description: "List files in a directory" })
    expect(spec.name).toBe("list_files")
    expect(spec.description).toBe("List files in a directory")
    expect(spec.inputSchema).toBeUndefined()
  })

  it("creates tool spec with inputSchema", () => {
    const schema: MCPToolInputSchema = {
      type: "object",
      properties: {
        path: { type: "string", description: "The directory path" },
      },
      required: ["path"],
    }
    const spec = createMcpToolSpec({
      name: "list_files",
      description: "List files in a directory",
      inputSchema: schema,
    })
    expect(spec.inputSchema).toEqual(schema)
    expect(spec.inputSchema?.required).toEqual(["path"])
  })
})

// ── createMcpResource ────────────────────────────────────────────────────────

describe("createMcpResource", () => {
  it("creates resource with required fields", () => {
    const res = createMcpResource({
      uri: "file:///path/to/file.txt",
      name: "file.txt",
      server: "my-mcp-server",
    })
    expect(res.uri).toBe("file:///path/to/file.txt")
    expect(res.name).toBe("file.txt")
    expect(res.server).toBe("my-mcp-server")
    expect(res.mimeType).toBeUndefined()
    expect(res.description).toBeUndefined()
  })

  it("creates resource with optional mimeType", () => {
    const res = createMcpResource({
      uri: "file:///path/to/image.png",
      name: "image.png",
      server: "my-mcp-server",
      mimeType: "image/png",
      description: "A PNG image",
    })
    expect(res.mimeType).toBe("image/png")
    expect(res.description).toBe("A PNG image")
  })
})

// ── MCPServerStatus type guard ───────────────────────────────────────────────

describe("MCPServerStatus", () => {
  it("union has 6 members", () => {
    const statuses: MCPServerStatus[] = [
      "disconnected",
      "connecting",
      "connected",
      "error",
      "needs-auth",
      "disabled",
    ]
    expect(statuses).toHaveLength(6)
  })
})

// ── ConfigScope type guard ───────────────────────────────────────────────────

describe("ConfigScope", () => {
  it("union has 5 members", () => {
    const scopes: ConfigScope[] = ["local", "user", "project", "dynamic", "enterprise"]
    expect(scopes).toHaveLength(5)
  })
})
