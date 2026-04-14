import { describe, it, expect } from "vitest"
import { createSkillDefinition } from "./types.js"
import type { SkillDefinition, SkillSource } from "./types.js"

describe("SkillDefinition", () => {
  it("createSkillDefinition fills defaults", () => {
    const skill = createSkillDefinition({
      name: "test-skill",
      description: "A test skill",
      content: "Do the thing.",
      source: "user",
    })

    expect(skill.name).toBe("test-skill")
    expect(skill.description).toBe("A test skill")
    expect(skill.content).toBe("Do the thing.")
    expect(skill.source).toBe("user")
    expect(skill.aliases).toEqual([])
    expect(skill.whenToUse).toBe("")
    expect(skill.argumentHint).toBeUndefined()
    expect(skill.allowedTools).toBeUndefined()
    expect(skill.deniedTools).toBeUndefined()
    expect(skill.model).toBeUndefined()
    expect(skill.disableModelInvocation).toBe(false)
    expect(skill.userInvocable).toBe(false)
    expect(skill.enabled).toBe(true)
    expect(skill.hooks).toBeUndefined()
  })

  it("createSkillDefinition preserves provided values", () => {
    const skill = createSkillDefinition({
      name: "deploy",
      description: "Deploy skill",
      content: "Run deploy.",
      source: "project",
      aliases: ["d"],
      whenToUse: "When user asks to deploy",
      allowedTools: ["Bash", "Read"],
      model: "claude-sonnet-4-6",
      userInvocable: true,
      disableModelInvocation: true,
    })

    expect(skill.aliases).toEqual(["d"])
    expect(skill.whenToUse).toBe("When user asks to deploy")
    expect(skill.allowedTools).toEqual(["Bash", "Read"])
    expect(skill.model).toBe("claude-sonnet-4-6")
    expect(skill.userInvocable).toBe(true)
    expect(skill.disableModelInvocation).toBe(true)
  })

  it("SkillSource type covers all sources", () => {
    const sources: SkillSource[] = ["bundled", "user", "project", "plugin", "mcp", "db"]
    expect(sources).toHaveLength(6)
  })
})
