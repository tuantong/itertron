// src/core/mcp/connectionManager.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest"
import { MCPConnectionManager } from "./connectionManager.js"
import type { TransportFactory } from "./connectionManager.js"
import type { ScopedMcpServerConfig, MCPTransportDeps } from "./types.js"

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeTransport(): MCPTransportDeps {
  return {
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn().mockResolvedValue(undefined),
    send: vi
      .fn()
      .mockResolvedValueOnce({ jsonrpc: "2.0", result: { capabilities: { tools: {} } } }) // initialize
      .mockResolvedValueOnce({
        jsonrpc: "2.0",
        result: {
          tools: [
            { name: "read", description: "Read", inputSchema: { type: "object", properties: {} } },
          ],
        },
      }), // tools/list
    onClose: vi.fn(),
    onError: vi.fn(),
  }
}

function makeTransportFactory(): TransportFactory {
  return vi.fn().mockImplementation(() => makeTransport())
}

const serverConfigs: Record<string, ScopedMcpServerConfig> = {
  "file-server": { transport: "stdio", command: "npx", args: ["file-server"], env: {}, scope: "user" },
  "api-server": { transport: "http", url: "http://localhost:3000", scope: "project" },
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe("MCPConnectionManager", () => {
  // 1. connectAll connects to all configured servers
  it("connectAll connects to all configured servers", async () => {
    const factory = makeTransportFactory()
    const manager = new MCPConnectionManager(factory)

    await manager.connectAll(serverConfigs)

    expect(factory).toHaveBeenCalledTimes(2)
    expect(factory).toHaveBeenCalledWith("file-server", serverConfigs["file-server"])
    expect(factory).toHaveBeenCalledWith("api-server", serverConfigs["api-server"])

    const connections = manager.getConnections()
    expect(connections).toHaveLength(2)
    expect(connections.every((c) => c.status === "connected")).toBe(true)
  })

  // 2. getClient returns client by name
  it("getClient returns client by name", async () => {
    const manager = new MCPConnectionManager(makeTransportFactory())
    await manager.connectAll(serverConfigs)

    const client = manager.getClient("file-server")
    expect(client).toBeDefined()
    expect(client!.name).toBe("file-server")
  })

  // 3. getClient returns undefined for unknown server
  it("getClient returns undefined for unknown server", async () => {
    const manager = new MCPConnectionManager(makeTransportFactory())
    await manager.connectAll(serverConfigs)

    expect(manager.getClient("nonexistent")).toBeUndefined()
  })

  // 4. disconnect removes a specific client
  it("disconnect removes a specific client", async () => {
    const manager = new MCPConnectionManager(makeTransportFactory())
    await manager.connectAll(serverConfigs)

    await manager.disconnect("file-server")

    expect(manager.getClient("file-server")).toBeUndefined()
    expect(manager.getClient("api-server")).toBeDefined()
    expect(manager.getConnections()).toHaveLength(1)
  })

  // 5. disconnectAll removes all clients
  it("disconnectAll removes all clients", async () => {
    const manager = new MCPConnectionManager(makeTransportFactory())
    await manager.connectAll(serverConfigs)

    await manager.disconnectAll()

    expect(manager.getConnections()).toHaveLength(0)
    expect(manager.listConnected()).toHaveLength(0)
  })

  // 6. reconnect disconnects then reconnects
  it("reconnect disconnects then reconnects", async () => {
    const factory = makeTransportFactory()
    const manager = new MCPConnectionManager(factory)
    await manager.connectAll({ "file-server": serverConfigs["file-server"] })

    const callsBefore = (factory as ReturnType<typeof vi.fn>).mock.calls.length
    await manager.reconnect("file-server", serverConfigs["file-server"])

    // Should have called factory again for reconnect
    expect((factory as ReturnType<typeof vi.fn>).mock.calls.length).toBe(callsBefore + 1)
    const client = manager.getClient("file-server")
    expect(client).toBeDefined()
    expect(client!.status).toBe("connected")
  })

  // 7. collectTools returns wrapped tools from all connected clients
  it("collectTools returns wrapped tools from all connected clients", async () => {
    const manager = new MCPConnectionManager(makeTransportFactory())
    await manager.connectAll(serverConfigs)

    const tools = await manager.collectTools()
    // Each server has 1 tool ("read"), so 2 total
    expect(tools).toHaveLength(2)
    expect(tools.every((t) => typeof t.name === "string")).toBe(true)
  })

  // 8. getConnections returns connection info for all clients
  it("getConnections returns connection info for all clients", async () => {
    const manager = new MCPConnectionManager(makeTransportFactory())
    await manager.connectAll(serverConfigs)

    const connections = manager.getConnections()
    expect(connections).toHaveLength(2)

    const fileConn = connections.find((c) => c.name === "file-server")
    expect(fileConn).toBeDefined()
    expect(fileConn!.status).toBe("connected")
    expect(fileConn!.toolCount).toBe(1)
    expect(fileConn!.config).toEqual(serverConfigs["file-server"])
  })

  // 9. handles connection failure gracefully (client in error state, no throw)
  it("handles connection failure gracefully", async () => {
    const failingTransport: MCPTransportDeps = {
      connect: vi.fn().mockRejectedValue(new Error("Connection refused")),
      disconnect: vi.fn().mockResolvedValue(undefined),
      send: vi.fn(),
      onClose: vi.fn(),
      onError: vi.fn(),
    }
    const factory: TransportFactory = vi.fn().mockReturnValue(failingTransport)
    const manager = new MCPConnectionManager(factory)

    // Should not throw
    await expect(
      manager.connectAll({ "file-server": serverConfigs["file-server"] })
    ).resolves.toBeUndefined()

    const connections = manager.getConnections()
    expect(connections).toHaveLength(1)
    expect(connections[0].status).toBe("error")
  })
})
