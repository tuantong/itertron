import { describe, it, expect } from "vitest"
import { z } from "zod/v4"
import { adaptLegacyTool, type LegacyToolDef } from "./adaptLegacyTool.js"
import type { ToolUseContext } from "../core/tools/types.js"

const mockCtx = {
  permissions: {},
} as unknown as ToolUseContext

describe("adaptLegacyTool", () => {
  const legacy: LegacyToolDef<{ x: string }, string> = {
    name: "OldTool",
    description: "An old tool",
    inputSchema: z.object({ x: z.string() }),
    maxResultSizeChars: 10_000,
    async execute(args) {
      return { data: `got:${args.x}` }
    },
    checkPermissions() {
      return { behavior: "allow" }
    },
    isConcurrencySafe() { return true },
    isReadOnly() { return true },
    executionTarget() { return "inline" },
  }

  const adapted = adaptLegacyTool(legacy)

  it("call() delegates to execute()", async () => {
    const result = await adapted.call({ x: "hi" }, mockCtx)
    expect(result.data).toBe("got:hi")
  })

  it("description() returns the string property", () => {
    expect(adapted.description()).toBe("An old tool")
  })

  it("preserves classification methods", () => {
    expect(adapted.isConcurrencySafe({ x: "" })).toBe(true)
    expect(adapted.isReadOnly({ x: "" })).toBe(true)
    expect(adapted.isDestructive({ x: "" })).toBe(false)
    expect(adapted.isOpenWorld({ x: "" })).toBe(false)
  })

  it("provides default render methods", () => {
    expect(adapted.renderToolUseMessage({ x: "" }).text).toContain("OldTool")
    expect(adapted.renderToolResultMessage("done").text).toContain("completed")
    expect(adapted.renderToolUseErrorMessage({ x: "" }, new Error("fail")).text).toContain("fail")
  })

  it("checkPermissions passes ctx.permissions to legacy", () => {
    const result = adapted.checkPermissions({ x: "" }, mockCtx)
    expect(result.behavior).toBe("allow")
  })
})
