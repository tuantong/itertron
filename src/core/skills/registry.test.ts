import { describe, it, expect } from "vitest"
import { SkillRegistry } from "./registry.js"
import { createSkillDefinition } from "./types.js"
import type { SkillDefinition } from "./types.js"

function skill(overrides: Partial<SkillDefinition> & { name: string }): SkillDefinition {
  return createSkillDefinition({
    description: overrides.name,
    content: `Content for ${overrides.name}`,
    source: "bundled",
    ...overrides,
  })
}

describe("SkillRegistry", () => {
  it("registers and retrieves a skill by name", () => {
    const reg = new SkillRegistry()
    reg.register(skill({ name: "deploy" }))

    expect(reg.get("deploy")?.name).toBe("deploy")
  })

  it("returns undefined for unknown skill", () => {
    const reg = new SkillRegistry()
    expect(reg.get("nonexistent")).toBeUndefined()
  })

  it("lists all registered skills", () => {
    const reg = new SkillRegistry()
    reg.register(skill({ name: "a" }))
    reg.register(skill({ name: "b" }))

    expect(reg.list().map(s => s.name).sort()).toEqual(["a", "b"])
  })

  it("last-write-wins on name conflict", () => {
    const reg = new SkillRegistry()
    reg.register(skill({ name: "deploy", source: "user", content: "old" }))
    reg.register(skill({ name: "deploy", source: "project", content: "new" }))

    const result = reg.get("deploy")
    expect(result?.source).toBe("project")
    expect(result?.content).toBe("new")
  })

  it("looks up by alias", () => {
    const reg = new SkillRegistry()
    reg.register(skill({ name: "deploy", aliases: ["d", "dep"] }))

    expect(reg.getByAlias("d")?.name).toBe("deploy")
    expect(reg.getByAlias("dep")?.name).toBe("deploy")
    expect(reg.getByAlias("deploy")).toBeUndefined() // alias lookup only
  })

  it("listUserInvocable returns only user-invocable skills", () => {
    const reg = new SkillRegistry()
    reg.register(skill({ name: "a", userInvocable: true }))
    reg.register(skill({ name: "b", userInvocable: false }))
    reg.register(skill({ name: "c", userInvocable: true, enabled: false }))

    const invocable = reg.listUserInvocable()
    expect(invocable.map(s => s.name)).toEqual(["a"])
  })

  it("listModelInvocable returns enabled skills without disableModelInvocation", () => {
    const reg = new SkillRegistry()
    reg.register(skill({ name: "a" })) // enabled=true, disableModelInvocation=false
    reg.register(skill({ name: "b", disableModelInvocation: true }))
    reg.register(skill({ name: "c", enabled: false }))

    const invocable = reg.listModelInvocable()
    expect(invocable.map(s => s.name)).toEqual(["a"])
  })

  it("registerAll adds multiple skills", () => {
    const reg = new SkillRegistry()
    reg.registerAll([skill({ name: "a" }), skill({ name: "b" })])

    expect(reg.list()).toHaveLength(2)
  })

  it("clear removes all skills", () => {
    const reg = new SkillRegistry()
    reg.register(skill({ name: "a" }))
    reg.clear()

    expect(reg.list()).toHaveLength(0)
    expect(reg.get("a")).toBeUndefined()
  })
})
