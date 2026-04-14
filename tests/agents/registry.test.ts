import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { AgentRegistry } from "../../src/agents/registry.js"
import { mkdirSync, writeFileSync, rmSync } from "fs"
import { join } from "path"
import { tmpdir } from "os"

describe("AgentRegistry", () => {
  let registry: AgentRegistry

  beforeEach(() => {
    registry = new AgentRegistry()
  })

  it("starts empty", () => {
    expect(registry.list()).toEqual([])
  })

  it("registers and retrieves agent definitions", () => {
    registry.register({ name: "test", description: "Test agent", source: "builtin" })
    expect(registry.get("test")).toBeDefined()
    expect(registry.get("test")!.name).toBe("test")
  })

  it("registerBuiltins adds 3 built-in agents", () => {
    registry.registerBuiltins()
    expect(registry.list()).toHaveLength(3)
    expect(registry.get("general-purpose")).toBeDefined()
    expect(registry.get("plan")).toBeDefined()
    expect(registry.get("explore")).toBeDefined()
  })

  it("resolve returns general-purpose for undefined", () => {
    registry.registerBuiltins()
    const resolved = registry.resolve(undefined)
    expect(resolved.name).toBe("general-purpose")
  })

  it("resolve returns general-purpose for unknown name", () => {
    registry.registerBuiltins()
    const resolved = registry.resolve("nonexistent")
    expect(resolved.name).toBe("general-purpose")
  })

  it("resolve returns matching agent for known name", () => {
    registry.registerBuiltins()
    const resolved = registry.resolve("plan")
    expect(resolved.name).toBe("plan")
  })

  it("custom agents override builtins", () => {
    registry.registerBuiltins()
    registry.register({
      name: "explore",
      description: "Custom explore",
      source: "custom",
      maxTurns: 99,
    })
    expect(registry.get("explore")!.maxTurns).toBe(99)
    expect(registry.get("explore")!.source).toBe("custom")
  })

  it("loadFromDisk loads agents from directories", async () => {
    const dir = join(tmpdir(), `itertron-test-registry-${Date.now()}`)
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(dir, "reviewer.md"),
      `---\nname: reviewer\ndescription: Code reviewer\nmaxTurns: 5\n---\nReview code.\n`,
    )

    registry.registerBuiltins()
    await registry.loadFromDisk([dir])
    expect(registry.get("reviewer")).toBeDefined()
    expect(registry.get("reviewer")!.maxTurns).toBe(5)
    expect(registry.list()).toHaveLength(4)

    rmSync(dir, { recursive: true, force: true })
  })
})
