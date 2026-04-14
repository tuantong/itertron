import { describe, it, expect } from "vitest"
import { parseSkillMarkdown } from "./parser.js"

describe("parseSkillMarkdown", () => {
  it("parses full frontmatter with all CC keys", () => {
    const md = `---
name: my-skill
description: Does something useful
user-invocable: true
allowed-tools: Bash, Read, Edit
denied-tools: Write
model: claude-sonnet-4-6
when-to-use: When user asks to do X
argument-hint: <description>
disable-model-invocation: true
hooks:
  PreToolUse:
    - matcher: Bash
      hooks:
        - type: command
          command: "validate-input"
---

Skill prompt content here.
`

    const result = parseSkillMarkdown(md)

    expect(result.name).toBe("my-skill")
    expect(result.description).toBe("Does something useful")
    expect(result.userInvocable).toBe(true)
    expect(result.allowedTools).toEqual(["Bash", "Read", "Edit"])
    expect(result.deniedTools).toEqual(["Write"])
    expect(result.model).toBe("claude-sonnet-4-6")
    expect(result.whenToUse).toBe("When user asks to do X")
    expect(result.argumentHint).toBe("<description>")
    expect(result.disableModelInvocation).toBe(true)
    expect(result.hooks).toEqual({
      PreToolUse: [
        { matcher: "Bash", hooks: [{ type: "command", command: "validate-input" }] },
      ],
    })
    expect(result.content).toBe("Skill prompt content here.")
  })

  it("parses aliases as comma-separated string", () => {
    const md = `---
name: deploy
description: Deploy skill
aliases: d, dep
---

Deploy.
`
    const result = parseSkillMarkdown(md)
    expect(result.aliases).toEqual(["d", "dep"])
  })

  it("parses aliases as array", () => {
    const md = `---
name: deploy
description: Deploy skill
aliases:
  - d
  - dep
---

Deploy.
`
    const result = parseSkillMarkdown(md)
    expect(result.aliases).toEqual(["d", "dep"])
  })

  it("parses allowed-tools as array", () => {
    const md = `---
name: test
description: test skill
allowed-tools:
  - Bash
  - Read
---

Content.
`
    const result = parseSkillMarkdown(md)
    expect(result.allowedTools).toEqual(["Bash", "Read"])
  })

  it("handles missing optional fields", () => {
    const md = `---
name: minimal
description: A minimal skill
---

Just content.
`
    const result = parseSkillMarkdown(md)

    expect(result.name).toBe("minimal")
    expect(result.description).toBe("A minimal skill")
    expect(result.content).toBe("Just content.")
    expect(result.userInvocable).toBeUndefined()
    expect(result.allowedTools).toBeUndefined()
    expect(result.model).toBeUndefined()
    expect(result.hooks).toBeUndefined()
  })

  it("handles no frontmatter (plain markdown)", () => {
    const md = "Just plain content, no frontmatter."
    const result = parseSkillMarkdown(md)

    expect(result.name).toBeUndefined()
    expect(result.description).toBeUndefined()
    expect(result.content).toBe("Just plain content, no frontmatter.")
  })

  it("ignores unknown frontmatter keys gracefully", () => {
    const md = `---
name: test
description: test
unknown-key: something
another-thing: 42
---

Body.
`
    const result = parseSkillMarkdown(md)
    expect(result.name).toBe("test")
    expect(result.content).toBe("Body.")
  })

  it("trims content whitespace", () => {
    const md = `---
name: test
description: test
---

  Content with leading spaces.

`
    const result = parseSkillMarkdown(md)
    expect(result.content).toBe("Content with leading spaces.")
  })
})
