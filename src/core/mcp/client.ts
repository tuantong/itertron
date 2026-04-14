// src/core/mcp/client.ts

import type {
  MCPTransportDeps,
  McpServerConfig,
  MCPToolSpec,
  MCPToolResult,
  MCPResource,
  MCPServerStatus,
  ServerCapabilities,
  JSONRPCMessage,
} from "./types.js"

export class MCPClient {
  readonly name: string
  readonly config: McpServerConfig
  private transport: MCPTransportDeps
  private _status: MCPServerStatus = "disconnected"
  private _capabilities: ServerCapabilities | undefined
  private _serverInfo: { name: string; version: string } | undefined
  private _requestId = 0

  constructor(name: string, config: McpServerConfig, transport: MCPTransportDeps) {
    this.name = name
    this.config = config
    this.transport = transport
  }

  get status(): MCPServerStatus {
    return this._status
  }

  get capabilities(): ServerCapabilities | undefined {
    return this._capabilities
  }

  get serverInfo(): { name: string; version: string } | undefined {
    return this._serverInfo
  }

  async initialize(): Promise<{ capabilities: ServerCapabilities; serverInfo?: { name: string; version: string } }> {
    try {
      await this.transport.connect()
      const response = await this.request("initialize", {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "MCPClient", version: "1.0.0" },
      })
      const capabilities: ServerCapabilities = response.capabilities ?? {}
      const serverInfo = response.serverInfo as { name: string; version: string } | undefined
      this._capabilities = capabilities
      this._serverInfo = serverInfo
      this._status = "connected"
      return { capabilities, serverInfo }
    } catch (err) {
      this._status = "error"
      throw err
    }
  }

  async listTools(): Promise<MCPToolSpec[]> {
    this.ensureConnected()
    const response = await this.request("tools/list", {})
    return (response.tools ?? []) as MCPToolSpec[]
  }

  async callTool(name: string, args: unknown): Promise<MCPToolResult> {
    this.ensureConnected()
    const response = await this.request("tools/call", { name, arguments: args })
    return response as MCPToolResult
  }

  async listResources(): Promise<MCPResource[]> {
    this.ensureConnected()
    const response = await this.request("resources/list", {})
    const resources = (response.resources ?? []) as Omit<MCPResource, "server">[]
    return resources.map((r) => ({ ...r, server: this.name }))
  }

  async readResource(uri: string): Promise<unknown> {
    this.ensureConnected()
    return this.request("resources/read", { uri })
  }

  async disconnect(): Promise<void> {
    await this.transport.disconnect()
    this._status = "disconnected"
  }

  private ensureConnected(): void {
    if (this._status !== "connected") {
      throw new Error(`MCPClient "${this.name}" is not connected (status: ${this._status})`)
    }
  }

  private async request(method: string, params: unknown): Promise<any> {
    const id = ++this._requestId
    const message: JSONRPCMessage = {
      jsonrpc: "2.0",
      id,
      method,
      params,
    }
    const response = await this.transport.send(message)
    if (response.error) {
      throw new Error(
        `MCP error ${response.error.code}: ${response.error.message}`
      )
    }
    return response.result
  }
}
