import { describe, it, expect } from "vitest"
import { z } from "zod/v4"
import { createTool } from "./createTool.js"
import type { ToolUseContext, ToolResult } from "./types.js"

// Minimal mock context — only used to call methods, not for real execution
const mockCtx = {} as ToolUseContext

describe("createTool", () => {
  const MinimalTool = createTool({
    name: "TestTool",
    inputSchema: z.object({ value: z.string() }),
    maxResultSizeChars: 10_000,
    async call(input) {
      return { data: { echoed: input.value } }
    },
  })

  it("sets name from definition", () => {
    expect(MinimalTool.name).toBe("TestTool")
  })

  it("call() executes the provided implementation", async () => {
    const result = await MinimalTool.call({ value: "hello" }, mockCtx)
    expect(result.data).toEqual({ echoed: "hello" })
  })

  // description() and prompt() defaults
  it("description() returns name by default", () => {
    expect(MinimalTool.description()).toBe("TestTool")
  })

  it("prompt() returns empty string by default", () => {
    expect(MinimalTool.prompt()).toBe("")
  })

  // Classification defaults
  it("isConcurrencySafe() returns false by default", () => {
    expect(MinimalTool.isConcurrencySafe({ value: "x" })).toBe(false)
  })

  it("isReadOnly() returns false by default", () => {
    expect(MinimalTool.isReadOnly({ value: "x" })).toBe(false)
  })

  it("isDestructive() returns false by default", () => {
    expect(MinimalTool.isDestructive({ value: "x" })).toBe(false)
  })

  it("isOpenWorld() returns false by default", () => {
    expect(MinimalTool.isOpenWorld({ value: "x" })).toBe(false)
  })

  it("toAutoClassifierInput() returns JSON of input by default", () => {
    expect(MinimalTool.toAutoClassifierInput({ value: "x" })).toBe('{"value":"x"}')
  })

  it("executionTarget() returns 'inline' by default", () => {
    expect(MinimalTool.executionTarget({ value: "x" })).toBe("inline")
  })

  // Render defaults
  it("renderToolUseMessage() returns text with tool name", () => {
    const result = MinimalTool.renderToolUseMessage({ value: "x" })
    expect(result.text).toContain("TestTool")
  })

  it("renderToolResultMessage() returns text with 'completed'", () => {
    const result = MinimalTool.renderToolResultMessage({ echoed: "x" })
    expect(result.text).toContain("completed")
  })

  it("renderToolUseErrorMessage() includes error message", () => {
    const result = MinimalTool.renderToolUseErrorMessage(
      { value: "x" },
      new Error("boom"),
    )
    expect(result.text).toContain("boom")
  })

  it("renderToolUseRejectedMessage() returns text with 'rejected'", () => {
    const result = MinimalTool.renderToolUseRejectedMessage({ value: "x" })
    expect(result.text).toContain("rejected")
  })

  it("renderToolUseProgressMessage() returns text with tool name", () => {
    const result = MinimalTool.renderToolUseProgressMessage({ value: "x" }, {})
    expect(result.text).toContain("TestTool")
  })

  // Activity defaults
  it("getActivityDescription() returns tool name", () => {
    expect(MinimalTool.getActivityDescription({ value: "x" })).toBe("TestTool")
  })

  it("getToolUseSummary() returns 'completed'", () => {
    expect(MinimalTool.getToolUseSummary({ value: "x" }, { echoed: "x" })).toBe(
      "completed",
    )
  })

  // Permission defaults
  it("checkPermissions() returns allow by default", () => {
    const result = MinimalTool.checkPermissions({ value: "x" }, mockCtx)
    expect(result.behavior).toBe("allow")
  })

  // Overrides work
  it("allows overriding defaults", () => {
    const CustomTool = createTool({
      name: "Custom",
      inputSchema: z.object({ x: z.number() }),
      maxResultSizeChars: 5_000,
      async call(input) {
        return { data: input.x * 2 }
      },
      description() {
        return "A custom tool"
      },
      isReadOnly() {
        return true
      },
      isConcurrencySafe() {
        return true
      },
    })

    expect(CustomTool.description()).toBe("A custom tool")
    expect(CustomTool.isReadOnly({ x: 1 })).toBe(true)
    expect(CustomTool.isConcurrencySafe({ x: 1 })).toBe(true)
    // Non-overridden defaults still work
    expect(CustomTool.isDestructive({ x: 1 })).toBe(false)
  })
})
