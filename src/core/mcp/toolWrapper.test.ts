// src/core/mcp/toolWrapper.test.ts
import { describe, it, expect, vi } from "vitest"
import { createMcpToolFromSpec } from "./toolWrapper.js"
import type { MCPToolResult } from "./types.js"
import type { MCPClient } from "./client.js"

function mockClient(callResult?: MCPToolResult): MCPClient {
  return {
    name: "test-server",
    status: "connected",
    callTool: vi.fn().mockResolvedValue(callResult ?? {
      content: [{ type: "text", text: "result text" }],
    }),
  } as unknown as MCPClient
}

describe("createMcpToolFromSpec", () => {
  it("creates Tool with mcp__server__tool name", () => {
    const client = mockClient()
    const tool = createMcpToolFromSpec("my-server", { name: "read_file", description: "Reads a file" }, client)
    expect(tool.name).toBe("mcp__my-server__read_file")
  })

  it("uses spec description", () => {
    const client = mockClient()
    const tool = createMcpToolFromSpec("my-server", { name: "read_file", description: "Reads a file" }, client)
    expect(tool.description()).toBe("Reads a file")
  })

  it("truncates long descriptions to 2048 chars", () => {
    const client = mockClient()
    const longDesc = "x".repeat(3000)
    const tool = createMcpToolFromSpec("my-server", { name: "read_file", description: longDesc }, client)
    expect(tool.description().length).toBe(2048)
    expect(tool.description()).toBe("x".repeat(2048))
  })

  it("calls client.callTool on call()", async () => {
    const client = mockClient()
    const tool = createMcpToolFromSpec("my-server", { name: "read_file", description: "desc" }, client)
    const ctx = {} as any
    const result = await tool.call({ path: "/tmp/foo.txt" }, ctx)
    expect(client.callTool).toHaveBeenCalledWith("read_file", { path: "/tmp/foo.txt" })
    expect(result.data).toBe("result text")
  })

  it("concatenates multiple text content blocks", async () => {
    const client = mockClient({
      content: [
        { type: "text", text: "block one" },
        { type: "text", text: "block two" },
      ],
    })
    const tool = createMcpToolFromSpec("my-server", { name: "read_file", description: "desc" }, client)
    const result = await tool.call({}, {} as any)
    expect(result.data).toBe("block one\nblock two")
  })

  it("handles image content", async () => {
    const client = mockClient({
      content: [
        { type: "image", data: "abc123", mimeType: "image/png" },
      ],
    })
    const tool = createMcpToolFromSpec("my-server", { name: "screenshot", description: "desc" }, client)
    const result = await tool.call({}, {} as any)
    expect(result.data).toBe("[image: image/png, 6 chars base64]")
  })

  it("handles error results (isError: true still extracts text)", async () => {
    const client = mockClient({
      content: [{ type: "text", text: "something went wrong" }],
      isError: true,
    })
    const tool = createMcpToolFromSpec("my-server", { name: "read_file", description: "desc" }, client)
    const result = await tool.call({}, {} as any)
    expect(result.data).toBe("something went wrong")
  })

  it("executionTarget returns 'mcp'", () => {
    const client = mockClient()
    const tool = createMcpToolFromSpec("my-server", { name: "read_file", description: "desc" }, client)
    expect(tool.executionTarget({})).toBe("mcp")
  })

  it("isOpenWorld returns true", () => {
    const client = mockClient()
    const tool = createMcpToolFromSpec("my-server", { name: "read_file", description: "desc" }, client)
    expect(tool.isOpenWorld({})).toBe(true)
  })

  it("normalizes server name with special chars", () => {
    const client = mockClient()
    const tool = createMcpToolFromSpec("my server!", { name: "do stuff", description: "desc" }, client)
    // normalizeNameForMCP replaces spaces and special chars
    expect(tool.name).toMatch(/^mcp__/)
    expect(tool.name).not.toContain(" ")
    expect(tool.name).not.toContain("!")
  })

  it("passthrough zod schema accepts any object", () => {
    const client = mockClient()
    const tool = createMcpToolFromSpec("my-server", { name: "read_file", description: "desc" }, client)
    const result = tool.inputSchema.safeParse({ foo: "bar", nested: { x: 1 }, arr: [1, 2, 3] })
    expect(result.success).toBe(true)
  })

  it("handles resource content with text", async () => {
    const client = mockClient({
      content: [
        { type: "resource", text: "resource contents", mimeType: "text/plain" } as any,
      ],
    })
    const tool = createMcpToolFromSpec("my-server", { name: "read_resource", description: "desc" }, client)
    const result = await tool.call({}, {} as any)
    expect(result.data).toBe("resource contents")
  })

  it("handles resource content without text (falls back to uri placeholder)", async () => {
    const client = mockClient({
      content: [
        { type: "resource" } as any,
      ],
    })
    const tool = createMcpToolFromSpec("my-server", { name: "read_resource", description: "desc" }, client)
    const result = await tool.call({}, {} as any)
    expect(result.data).toBe("[resource: unknown]")
  })

  it("shouldDefer is true", () => {
    const client = mockClient()
    const tool = createMcpToolFromSpec("my-server", { name: "read_file", description: "desc" }, client)
    expect(tool.shouldDefer).toBe(true)
  })

  it("maxResultSizeChars is 200_000", () => {
    const client = mockClient()
    const tool = createMcpToolFromSpec("my-server", { name: "read_file", description: "desc" }, client)
    expect(tool.maxResultSizeChars).toBe(200_000)
  })
})
