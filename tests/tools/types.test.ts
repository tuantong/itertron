// tests/tools/types.test.ts
import { describe, it, expect } from "vitest"
import type { Tool, ToolContext, ToolResult } from "../../src/tools/types.js"
import { z } from "zod/v4"

describe("Tool interface", () => {
  it("supports isDestructive method", () => {
    const tool: Tool = {
      name: "TestTool",
      description: "test",
      inputSchema: z.object({}),
      maxResultSizeChars: 1000,
      execute: async () => ({ data: "ok" }),
      checkPermissions: () => ({ behavior: "allow" }),
      isConcurrencySafe: () => true,
      isReadOnly: () => true,
      executionTarget: () => "inline",
      isDestructive: () => false,
    }
    expect(tool.isDestructive!({})).toBe(false)
  })

  it("supports isSearchOrReadCommand method", () => {
    const tool: Tool = {
      name: "TestTool",
      description: "test",
      inputSchema: z.object({}),
      maxResultSizeChars: 1000,
      execute: async () => ({ data: "ok" }),
      checkPermissions: () => ({ behavior: "allow" }),
      isConcurrencySafe: () => true,
      isReadOnly: () => true,
      executionTarget: () => "inline",
      isSearchOrReadCommand: () => ({ isSearch: true, isRead: false, isList: false }),
    }
    expect(tool.isSearchOrReadCommand!({})).toEqual({
      isSearch: true,
      isRead: false,
      isList: false,
    })
  })

  it("supports validateInput method", () => {
    const tool: Tool = {
      name: "TestTool",
      description: "test",
      inputSchema: z.object({ value: z.string() }),
      maxResultSizeChars: 1000,
      execute: async () => ({ data: "ok" }),
      checkPermissions: () => ({ behavior: "allow" }),
      isConcurrencySafe: () => true,
      isReadOnly: () => true,
      executionTarget: () => "inline",
      validateInput: async (args) => {
        if (!args.value) return { valid: false, error: "value required" }
        return { valid: true }
      },
    }
    expect(tool.validateInput).toBeDefined()
  })
})
