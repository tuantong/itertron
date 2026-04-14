import { describe, it, expect } from "vitest"
import { CommandRegistry } from "./registry.js"
import { createCommand } from "./types.js"
import type { Command } from "./types.js"

function cmd(overrides: Partial<Command> & { name: string }): Command {
  return createCommand({
    description: overrides.name,
    type: "local",
    source: "builtin",
    ...overrides,
  })
}

describe("CommandRegistry", () => {
  it("registers and retrieves a command by name", () => {
    const reg = new CommandRegistry()
    reg.register(cmd({ name: "help" }))

    expect(reg.get("help")?.name).toBe("help")
  })

  it("returns undefined for unknown command", () => {
    const reg = new CommandRegistry()
    expect(reg.get("nonexistent")).toBeUndefined()
  })

  it("resolves by alias", () => {
    const reg = new CommandRegistry()
    reg.register(cmd({ name: "exit", aliases: ["quit", "q"] }))

    expect(reg.getByAlias("quit")?.name).toBe("exit")
    expect(reg.getByAlias("q")?.name).toBe("exit")
    expect(reg.getByAlias("exit")).toBeUndefined() // alias lookup only
  })

  it("resolve checks name then alias", () => {
    const reg = new CommandRegistry()
    reg.register(cmd({ name: "model", aliases: ["m"] }))

    expect(reg.resolve("model")?.name).toBe("model")
    expect(reg.resolve("m")?.name).toBe("model")
    expect(reg.resolve("nope")).toBeUndefined()
  })

  it("list returns all registered commands", () => {
    const reg = new CommandRegistry()
    reg.register(cmd({ name: "a" }))
    reg.register(cmd({ name: "b" }))

    expect(reg.list().map(c => c.name).sort()).toEqual(["a", "b"])
  })

  it("listVisible excludes hidden commands", () => {
    const reg = new CommandRegistry()
    reg.register(cmd({ name: "visible" }))
    reg.register(cmd({ name: "hidden", isHidden: true }))

    const visible = reg.listVisible()
    expect(visible.map(c => c.name)).toEqual(["visible"])
  })

  it("listVisible excludes disabled commands", () => {
    const reg = new CommandRegistry()
    reg.register(cmd({ name: "enabled" }))
    reg.register(cmd({ name: "disabled", isEnabled: () => false }))

    const visible = reg.listVisible()
    expect(visible.map(c => c.name)).toEqual(["enabled"])
  })

  it("last-write-wins on name conflict", () => {
    const reg = new CommandRegistry()
    reg.register(cmd({ name: "help", source: "builtin", description: "old" }))
    reg.register(cmd({ name: "help", source: "plugin", description: "new" }))

    expect(reg.get("help")?.description).toBe("new")
  })

  it("cleans up old aliases on overwrite", () => {
    const reg = new CommandRegistry()
    reg.register(cmd({ name: "model", aliases: ["m"] }))
    reg.register(cmd({ name: "model", aliases: ["mod"] }))

    expect(reg.getByAlias("m")).toBeUndefined()
    expect(reg.getByAlias("mod")?.name).toBe("model")
  })

  it("registerAll adds multiple commands", () => {
    const reg = new CommandRegistry()
    reg.registerAll([cmd({ name: "a" }), cmd({ name: "b" })])

    expect(reg.list()).toHaveLength(2)
  })

  it("clear removes all commands", () => {
    const reg = new CommandRegistry()
    reg.register(cmd({ name: "help" }))
    reg.clear()

    expect(reg.list()).toHaveLength(0)
    expect(reg.get("help")).toBeUndefined()
  })

  it("listBySource filters by source", () => {
    const reg = new CommandRegistry()
    reg.register(cmd({ name: "help", source: "builtin" }))
    reg.register(cmd({ name: "deploy", source: "skill" }))
    reg.register(cmd({ name: "lint", source: "plugin" }))

    expect(reg.listBySource("builtin").map(c => c.name)).toEqual(["help"])
    expect(reg.listBySource("skill").map(c => c.name)).toEqual(["deploy"])
  })
})
