// src/core/mcp/client.test.ts
import { describe, it, expect, vi } from "vitest"
import { MCPClient } from "./client.js"
import type {
  MCPTransportDeps,
  McpServerConfig,
  MCPToolSpec,
  MCPToolResult,
  MCPResource,
  ServerCapabilities,
} from "./types.js"

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeConfig(): McpServerConfig {
  return { transport: "stdio", command: "test-server", args: [], env: {} }
}

function makeTransport(overrides?: Partial<MCPTransportDeps>): MCPTransportDeps {
  return {
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn().mockResolvedValue(undefined),
    send: vi.fn().mockResolvedValue({ jsonrpc: "2.0", result: {} }),
    onClose: vi.fn(),
    onError: vi.fn(),
    ...overrides,
  }
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe("MCPClient", () => {
  // 1. starts in disconnected state
  it("starts in disconnected state", () => {
    const transport = makeTransport()
    const client = new MCPClient("test-server", makeConfig(), transport)

    expect(client.status).toBe("disconnected")
    expect(client.capabilities).toBeUndefined()
    expect(client.serverInfo).toBeUndefined()
  })

  // 2. initialize: connects transport, sends initialize, returns capabilities, status becomes "connected"
  it("initialize: connects transport, sends initialize, returns capabilities, status becomes connected", async () => {
    const capabilities: ServerCapabilities = { tools: true, resources: true }
    const serverInfo = { name: "my-server", version: "1.0.0" }

    const transport = makeTransport({
      send: vi.fn().mockResolvedValue({
        jsonrpc: "2.0",
        id: 1,
        result: { capabilities, serverInfo },
      }),
    })

    const client = new MCPClient("test-server", makeConfig(), transport)
    const result = await client.initialize()

    expect(transport.connect).toHaveBeenCalledOnce()
    expect(transport.send).toHaveBeenCalledWith(
      expect.objectContaining({ method: "initialize" })
    )
    expect(result.capabilities).toEqual(capabilities)
    expect(result.serverInfo).toEqual(serverInfo)
    expect(client.status).toBe("connected")
    expect(client.capabilities).toEqual(capabilities)
    expect(client.serverInfo).toEqual(serverInfo)
  })

  // 3. initialize: sets status to error on transport failure
  it("initialize: sets status to error on transport failure", async () => {
    const transport = makeTransport({
      connect: vi.fn().mockRejectedValue(new Error("Connection refused")),
    })

    const client = new MCPClient("test-server", makeConfig(), transport)

    await expect(client.initialize()).rejects.toThrow("Connection refused")
    expect(client.status).toBe("error")
  })

  // 4. listTools: sends tools/list, returns specs
  it("listTools: sends tools/list and returns specs", async () => {
    const tools: MCPToolSpec[] = [
      { name: "echo", description: "Echoes input" },
      { name: "add", description: "Adds numbers", inputSchema: { type: "object", properties: { a: { type: "number" }, b: { type: "number" } } } },
    ]

    const transport = makeTransport({
      send: vi.fn()
        .mockResolvedValueOnce({ jsonrpc: "2.0", id: 1, result: { capabilities: {}, serverInfo: undefined } })
        .mockResolvedValueOnce({ jsonrpc: "2.0", id: 2, result: { tools } }),
    })

    const client = new MCPClient("test-server", makeConfig(), transport)
    await client.initialize()
    const result = await client.listTools()

    expect(transport.send).toHaveBeenCalledWith(
      expect.objectContaining({ method: "tools/list" })
    )
    expect(result).toEqual(tools)
  })

  // 5. callTool: sends tools/call with correct params, returns result
  it("callTool: sends tools/call with correct params and returns result", async () => {
    const toolResult: MCPToolResult = {
      content: [{ type: "text", text: "hello" }],
      isError: false,
    }

    const transport = makeTransport({
      send: vi.fn()
        .mockResolvedValueOnce({ jsonrpc: "2.0", id: 1, result: { capabilities: {} } })
        .mockResolvedValueOnce({ jsonrpc: "2.0", id: 2, result: toolResult }),
    })

    const client = new MCPClient("test-server", makeConfig(), transport)
    await client.initialize()
    const result = await client.callTool("echo", { message: "hello" })

    expect(transport.send).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "tools/call",
        params: { name: "echo", arguments: { message: "hello" } },
      })
    )
    expect(result).toEqual(toolResult)
  })

  // 6. callTool: throws when not connected
  it("callTool: throws when not connected", async () => {
    const transport = makeTransport()
    const client = new MCPClient("test-server", makeConfig(), transport)

    await expect(client.callTool("echo", {})).rejects.toThrow()
  })

  // 7. listResources: sends resources/list, adds server field
  it("listResources: sends resources/list and adds server field", async () => {
    const rawResources = [
      { uri: "file:///foo.txt", name: "foo.txt" },
      { uri: "file:///bar.txt", name: "bar.txt", mimeType: "text/plain" },
    ]

    const transport = makeTransport({
      send: vi.fn()
        .mockResolvedValueOnce({ jsonrpc: "2.0", id: 1, result: { capabilities: {} } })
        .mockResolvedValueOnce({ jsonrpc: "2.0", id: 2, result: { resources: rawResources } }),
    })

    const client = new MCPClient("test-server", makeConfig(), transport)
    await client.initialize()
    const result = await client.listResources()

    expect(transport.send).toHaveBeenCalledWith(
      expect.objectContaining({ method: "resources/list" })
    )
    expect(result).toEqual(
      rawResources.map((r) => ({ ...r, server: "test-server" }))
    )
    expect(result[0].server).toBe("test-server")
  })

  // 8. readResource: sends resources/read, returns content
  it("readResource: sends resources/read and returns content", async () => {
    const content = { text: "file contents here" }

    const transport = makeTransport({
      send: vi.fn()
        .mockResolvedValueOnce({ jsonrpc: "2.0", id: 1, result: { capabilities: {} } })
        .mockResolvedValueOnce({ jsonrpc: "2.0", id: 2, result: content }),
    })

    const client = new MCPClient("test-server", makeConfig(), transport)
    await client.initialize()
    const result = await client.readResource("file:///foo.txt")

    expect(transport.send).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "resources/read",
        params: { uri: "file:///foo.txt" },
      })
    )
    expect(result).toEqual(content)
  })

  // 9. disconnect: disconnects transport, status becomes disconnected
  it("disconnect: disconnects transport and status becomes disconnected", async () => {
    const transport = makeTransport({
      send: vi.fn().mockResolvedValue({
        jsonrpc: "2.0",
        id: 1,
        result: { capabilities: {} },
      }),
    })

    const client = new MCPClient("test-server", makeConfig(), transport)
    await client.initialize()
    expect(client.status).toBe("connected")

    await client.disconnect()

    expect(transport.disconnect).toHaveBeenCalledOnce()
    expect(client.status).toBe("disconnected")
  })
})
