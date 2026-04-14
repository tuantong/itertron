import { describe, it, expect } from "vitest"
import { skillsToCommands } from "./skillBridge.js"
import { createSkillDefinition } from "../skills/types.js"
import type { SkillDefinition } from "../skills/types.js"

function skill(overrides: Partial<SkillDefinition> & { name: string }): SkillDefinition {
  return createSkillDefinition({
    description: overrides.name,
    content: `Content for ${overrides.name}`,
    source: "bundled",
    ...overrides,
  })
}

describe("skillsToCommands", () => {
  it("converts user-invocable skills to prompt commands", () => {
    const skills = [
      skill({ name: "commit", description: "Auto-commit", userInvocable: true }),
    ]

    const cmds = skillsToCommands(skills)
    expect(cmds).toHaveLength(1)
    expect(cmds[0].name).toBe("commit")
    expect(cmds[0].type).toBe("prompt")
    expect(cmds[0].source).toBe("skill")
    expect(cmds[0].description).toBe("Auto-commit")
  })

  it("getPrompt returns skill content", () => {
    const skills = [
      skill({ name: "deploy", description: "Deploy", userInvocable: true, content: "Deploy instructions" }),
    ]

    const cmds = skillsToCommands(skills)
    expect(cmds[0].getPrompt?.("staging")).toBe("Deploy instructions")
  })

  it("skips non-user-invocable skills", () => {
    const skills = [
      skill({ name: "internal", userInvocable: false }),
    ]

    const cmds = skillsToCommands(skills)
    expect(cmds).toHaveLength(0)
  })

  it("skips disabled skills", () => {
    const skills = [
      skill({ name: "off", userInvocable: true, enabled: false }),
    ]

    const cmds = skillsToCommands(skills)
    expect(cmds).toHaveLength(0)
  })

  it("preserves skill aliases", () => {
    const skills = [
      skill({ name: "commit", userInvocable: true, aliases: ["ci", "c"] }),
    ]

    const cmds = skillsToCommands(skills)
    expect(cmds[0].aliases).toEqual(["ci", "c"])
  })

  it("preserves argumentHint", () => {
    const skills = [
      skill({ name: "review", userInvocable: true, argumentHint: "<pr-number>" }),
    ]

    const cmds = skillsToCommands(skills)
    expect(cmds[0].argumentHint).toBe("<pr-number>")
  })

  it("handles empty skill list", () => {
    expect(skillsToCommands([])).toEqual([])
  })
})
