import { describe, it, expect, vi } from "vitest"
import { loadSkillsFromDirs } from "./loader.js"
import type { SkillSource } from "./types.js"

// DI: inject filesystem operations
const makeFs = (files: Record<string, string[]>, contents: Record<string, string>) => ({
  readdir: vi.fn(async (dir: string) => files[dir] ?? []),
  readFile: vi.fn(async (path: string) => {
    if (contents[path] === undefined) throw new Error(`ENOENT: ${path}`)
    return contents[path]
  }),
  isDirectory: vi.fn(async (dir: string) => dir in files),
})

describe("loadSkillsFromDirs", () => {
  it("loads skills from a single directory", async () => {
    const fs = makeFs(
      { "/home/.claude/skills": ["deploy.md", "review.md"] },
      {
        "/home/.claude/skills/deploy.md": `---
name: deploy
description: Deploy to prod
user-invocable: true
---

Run the deploy script.
`,
        "/home/.claude/skills/review.md": `---
name: review
description: Code review
---

Review the PR.
`,
      },
    )

    const skills = await loadSkillsFromDirs(
      [{ path: "/home/.claude/skills", source: "user" as SkillSource }],
      fs,
    )

    expect(skills).toHaveLength(2)
    expect(skills[0].name).toBe("deploy")
    expect(skills[0].source).toBe("user")
    expect(skills[0].userInvocable).toBe(true)
    expect(skills[0].content).toBe("Run the deploy script.")
    expect(skills[1].name).toBe("review")
    expect(skills[1].userInvocable).toBe(false)
  })

  it("skips non-.md files", async () => {
    const fs = makeFs(
      { "/skills": ["good.md", "ignore.txt", "also.json"] },
      { "/skills/good.md": "---\nname: good\ndescription: yes\n---\n\nContent." },
    )

    const skills = await loadSkillsFromDirs(
      [{ path: "/skills", source: "project" as SkillSource }],
      fs,
    )

    expect(skills).toHaveLength(1)
    expect(skills[0].name).toBe("good")
  })

  it("skips directories that don't exist", async () => {
    const fs = makeFs({}, {})

    const skills = await loadSkillsFromDirs(
      [{ path: "/nonexistent", source: "user" as SkillSource }],
      fs,
    )

    expect(skills).toHaveLength(0)
  })

  it("derives name from filename when frontmatter has no name", async () => {
    const fs = makeFs(
      { "/skills": ["my-cool-skill.md"] },
      { "/skills/my-cool-skill.md": "Just content, no frontmatter." },
    )

    const skills = await loadSkillsFromDirs(
      [{ path: "/skills", source: "user" as SkillSource }],
      fs,
    )

    expect(skills).toHaveLength(1)
    expect(skills[0].name).toBe("my-cool-skill")
    expect(skills[0].description).toBe("")
    expect(skills[0].content).toBe("Just content, no frontmatter.")
  })

  it("loads from multiple directories with correct source", async () => {
    const fs = makeFs(
      {
        "/home/.claude/skills": ["a.md"],
        "/project/.claude/skills": ["b.md"],
      },
      {
        "/home/.claude/skills/a.md": "---\nname: a\ndescription: user skill\n---\n\nA.",
        "/project/.claude/skills/b.md": "---\nname: b\ndescription: project skill\n---\n\nB.",
      },
    )

    const skills = await loadSkillsFromDirs(
      [
        { path: "/home/.claude/skills", source: "user" as SkillSource },
        { path: "/project/.claude/skills", source: "project" as SkillSource },
      ],
      fs,
    )

    expect(skills).toHaveLength(2)
    expect(skills[0].source).toBe("user")
    expect(skills[1].source).toBe("project")
  })
})
