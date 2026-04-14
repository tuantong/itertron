import { describe, it, expect } from "vitest"
import { toCoreCommands } from "./bridge.js"

describe("toCoreCommands", () => {
  it("converts all legacy commands to core Command format", () => {
    const cmds = toCoreCommands()

    expect(cmds.length).toBeGreaterThanOrEqual(9)

    for (const cmd of cmds) {
      expect(cmd.source).toBe("builtin")
      expect(cmd.name).toBeTruthy()
      expect(cmd.description).toBeTruthy()
      expect(["local", "prompt"]).toContain(cmd.type)
    }
  })

  it("local commands have execute, prompt commands have getPrompt", () => {
    const cmds = toCoreCommands()

    for (const cmd of cmds) {
      if (cmd.type === "local") {
        expect(cmd.execute).toBeTypeOf("function")
      } else if (cmd.type === "prompt") {
        expect(cmd.getPrompt).toBeTypeOf("function")
      }
    }
  })

  it("preserves command names", () => {
    const cmds = toCoreCommands()
    const names = cmds.map(c => c.name)

    expect(names).toContain("help")
    expect(names).toContain("clear")
    expect(names).toContain("model")
    expect(names).toContain("compact")
    expect(names).toContain("cost")
  })

  it("exit command has quit alias", () => {
    const cmds = toCoreCommands()
    const exitCmd = cmds.find(c => c.name === "exit")

    expect(exitCmd).toBeDefined()
    expect(exitCmd!.aliases).toContain("quit")
    expect(exitCmd!.aliases).toContain("q")
  })
})
