import { describe, it, expect } from "vitest"
import { createCommand } from "./types.js"
import type { Command, CommandType, CommandSource } from "./types.js"

describe("Command types", () => {
  it("createCommand builds a local command with defaults", () => {
    const cmd = createCommand({
      name: "help",
      description: "Show help",
      type: "local",
      source: "builtin",
    })

    expect(cmd.name).toBe("help")
    expect(cmd.type).toBe("local")
    expect(cmd.source).toBe("builtin")
    expect(cmd.aliases).toEqual([])
    expect(cmd.isHidden).toBe(false)
    expect(cmd.isEnabled).toBeUndefined()
    expect(cmd.argumentHint).toBeUndefined()
  })

  it("createCommand builds a prompt command", () => {
    const cmd = createCommand({
      name: "compact",
      description: "Compact context",
      type: "prompt",
      source: "builtin",
      getPrompt: (_args) => "compacted",
    })

    expect(cmd.type).toBe("prompt")
    expect(cmd.getPrompt?.("")).toBe("compacted")
  })

  it("preserves optional fields", () => {
    const cmd = createCommand({
      name: "deploy",
      description: "Deploy app",
      type: "local",
      source: "plugin",
      aliases: ["d", "dep"],
      argumentHint: "<env>",
      isHidden: true,
      isEnabled: () => false,
    })

    expect(cmd.aliases).toEqual(["d", "dep"])
    expect(cmd.argumentHint).toBe("<env>")
    expect(cmd.isHidden).toBe(true)
    expect(cmd.isEnabled?.()).toBe(false)
  })

  it("CommandType union includes all three types", () => {
    const types: CommandType[] = ["prompt", "local", "local-jsx"]
    expect(types).toHaveLength(3)
  })

  it("CommandSource union includes all four sources", () => {
    const sources: CommandSource[] = ["builtin", "plugin", "mcp", "skill"]
    expect(sources).toHaveLength(4)
  })
})
