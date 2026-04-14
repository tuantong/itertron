import { describe, it, expect } from "vitest"
import {
  mcpInfoFromString,
  buildMcpToolName,
  getMcpPrefix,
  getMcpDisplayName,
  isMcpToolName,
} from "./stringUtils.js"

describe("mcpInfoFromString", () => {
  it("parses a valid mcp tool name", () => {
    expect(mcpInfoFromString("mcp__myServer__myTool")).toEqual({
      serverName: "myServer",
      toolName: "myTool",
    })
  })

  it("returns null for a non-mcp name", () => {
    expect(mcpInfoFromString("someOtherTool")).toBeNull()
  })

  it("returns null for an empty string", () => {
    expect(mcpInfoFromString("")).toBeNull()
  })

  it("returns server name with undefined toolName when no tool part", () => {
    expect(mcpInfoFromString("mcp__myServer")).toEqual({
      serverName: "myServer",
      toolName: undefined,
    })
  })

  it("preserves double underscores in tool name by joining remaining parts", () => {
    expect(mcpInfoFromString("mcp__myServer__tool__with__underscores")).toEqual({
      serverName: "myServer",
      toolName: "tool__with__underscores",
    })
  })
})

describe("buildMcpToolName", () => {
  it("builds a basic mcp tool name", () => {
    expect(buildMcpToolName("myServer", "myTool")).toBe("mcp__myServer__myTool")
  })

  it("normalizes special characters in server and tool names", () => {
    expect(buildMcpToolName("my server", "my tool!")).toBe("mcp__my_server__my_tool_")
  })
})

describe("getMcpPrefix", () => {
  it("returns the mcp prefix for a server", () => {
    expect(getMcpPrefix("myServer")).toBe("mcp__myServer__")
  })

  it("normalizes special characters in server name", () => {
    expect(getMcpPrefix("my server")).toBe("mcp__my_server__")
  })
})

describe("getMcpDisplayName", () => {
  it("strips the mcp prefix to get display name", () => {
    expect(getMcpDisplayName("mcp__myServer__myTool", "myServer")).toBe("myTool")
  })

  it("returns unchanged name if prefix does not match", () => {
    expect(getMcpDisplayName("someOtherTool", "myServer")).toBe("someOtherTool")
  })
})

describe("isMcpToolName", () => {
  it("returns true for a name with mcp__ prefix", () => {
    expect(isMcpToolName("mcp__myServer__myTool")).toBe(true)
  })

  it("returns false for a name without mcp__ prefix", () => {
    expect(isMcpToolName("regularTool")).toBe(false)
  })

  it("returns false for an empty string", () => {
    expect(isMcpToolName("")).toBe(false)
  })
})
