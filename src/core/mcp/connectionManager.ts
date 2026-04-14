// src/core/mcp/connectionManager.ts

import { MCPClient } from "./client.js"
import { createMcpToolFromSpec } from "./toolWrapper.js"
import type {
  McpServerConfig,
  MCPTransportDeps,
  ScopedMcpServerConfig,
  MCPToolSpec,
  MCPServerConnection,
} from "./types.js"
import type { Tool } from "../tools/types.js"

export type TransportFactory = (name: string, config: McpServerConfig) => MCPTransportDeps

export class MCPConnectionManager {
  private clients = new Map<string, MCPClient>()
  private toolCache = new Map<string, MCPToolSpec[]>()
  private transportFactory: TransportFactory

  constructor(transportFactory: TransportFactory) {
    this.transportFactory = transportFactory
  }

  async connectAll(servers: Record<string, ScopedMcpServerConfig>): Promise<void> {
    await Promise.all(
      Object.entries(servers).map(([name, config]) => this.connectOne(name, config))
    )
  }

  async disconnect(name: string): Promise<void> {
    const client = this.clients.get(name)
    if (client) {
      await client.disconnect()
      this.clients.delete(name)
      this.toolCache.delete(name)
    }
  }

  async disconnectAll(): Promise<void> {
    await Promise.all([...this.clients.keys()].map((name) => this.disconnect(name)))
  }

  async reconnect(name: string, config: ScopedMcpServerConfig): Promise<void> {
    await this.disconnect(name)
    await this.connectOne(name, config)
  }

  getClient(name: string): MCPClient | undefined {
    return this.clients.get(name)
  }

  listConnected(): MCPClient[] {
    return [...this.clients.values()].filter((c) => c.status === "connected")
  }

  async collectTools(): Promise<Tool[]> {
    const tools: Tool[] = []
    for (const client of this.listConnected()) {
      const specs = this.toolCache.get(client.name) ?? []
      for (const spec of specs) {
        tools.push(createMcpToolFromSpec(client.name, spec, client))
      }
    }
    return tools
  }

  getConnections(): MCPServerConnection[] {
    return [...this.clients.values()].map((client) => ({
      name: client.name,
      status: client.status,
      toolCount: this.toolCache.get(client.name)?.length ?? 0,
      config: client.config,
      capabilities: client.capabilities,
    }))
  }

  private async connectOne(name: string, config: ScopedMcpServerConfig): Promise<void> {
    try {
      const transport = this.transportFactory(name, config)
      const client = new MCPClient(name, config, transport)
      this.clients.set(name, client)
      await client.initialize()
      const tools = await client.listTools()
      this.toolCache.set(name, tools)
    } catch (err) {
      // Client remains in error state (already set by MCPClient.initialize on failure)
      // Do not throw — failed connections are reported via getConnections()
    }
  }
}
