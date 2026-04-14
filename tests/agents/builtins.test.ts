import { describe, it, expect } from "vitest"
import { BUILTIN_AGENTS, getBuiltinAgent } from "../../src/agents/builtins.js"

describe("builtin agents", () => {
  it("defines 3 built-in agents", () => {
    expect(BUILTIN_AGENTS).toHaveLength(3)
  })

  it("has general-purpose as default", () => {
    const gp = getBuiltinAgent("general-purpose")
    expect(gp).toBeDefined()
    expect(gp!.source).toBe("builtin")
    expect(gp!.maxTurns).toBe(25)
    expect(gp!.allowedTools).toBeUndefined()
    expect(gp!.deniedTools).toBeUndefined()
  })

  it("has plan agent with read-only mode", () => {
    const plan = getBuiltinAgent("plan")
    expect(plan).toBeDefined()
    expect(plan!.permissionMode).toBe("plan")
    expect(plan!.deniedTools).toContain("Edit")
    expect(plan!.deniedTools).toContain("Write")
    expect(plan!.maxTurns).toBe(10)
  })

  it("has explore agent with limited tools", () => {
    const explore = getBuiltinAgent("explore")
    expect(explore).toBeDefined()
    expect(explore!.permissionMode).toBe("plan")
    expect(explore!.allowedTools).toContain("Read")
    expect(explore!.allowedTools).toContain("Grep")
    expect(explore!.allowedTools).not.toContain("Edit")
    expect(explore!.maxTurns).toBe(15)
  })

  it("returns undefined for unknown agent", () => {
    expect(getBuiltinAgent("nonexistent")).toBeUndefined()
  })
})
