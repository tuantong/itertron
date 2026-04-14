import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { loadAgentsFromDir } from "../../src/agents/loader.js"
import { mkdirSync, writeFileSync, rmSync } from "fs"
import { join } from "path"
import { tmpdir } from "os"

describe("loadAgentsFromDir", () => {
  let dir: string

  beforeEach(() => {
    dir = join(tmpdir(), `itertron-test-agents-${Date.now()}`)
    mkdirSync(dir, { recursive: true })
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it("returns empty array for nonexistent directory", async () => {
    const agents = await loadAgentsFromDir("/nonexistent/path")
    expect(agents).toEqual([])
  })

  it("returns empty array for empty directory", async () => {
    const agents = await loadAgentsFromDir(dir)
    expect(agents).toEqual([])
  })

  it("loads agent from markdown with frontmatter", async () => {
    writeFileSync(
      join(dir, "test-runner.md"),
      `---
name: test-runner
description: Runs tests
model: claude-haiku-4-5-20251001
allowedTools: [Bash, Read, Glob]
permissionMode: acceptEdits
maxTurns: 10
color: green
---

You are a test runner agent. Execute tests and report results.
`,
    )

    const agents = await loadAgentsFromDir(dir)
    expect(agents).toHaveLength(1)
    expect(agents[0].name).toBe("test-runner")
    expect(agents[0].description).toBe("Runs tests")
    expect(agents[0].model).toBe("claude-haiku-4-5-20251001")
    expect(agents[0].allowedTools).toEqual(["Bash", "Read", "Glob"])
    expect(agents[0].permissionMode).toBe("acceptEdits")
    expect(agents[0].maxTurns).toBe(10)
    expect(agents[0].color).toBe("green")
    expect(agents[0].source).toBe("custom")
    expect(agents[0].systemPromptBody).toContain("test runner agent")
  })

  it("ignores non-markdown files", async () => {
    writeFileSync(join(dir, "readme.txt"), "not an agent")
    const agents = await loadAgentsFromDir(dir)
    expect(agents).toEqual([])
  })

  it("skips files without valid frontmatter", async () => {
    writeFileSync(join(dir, "bad.md"), "No frontmatter here")
    const agents = await loadAgentsFromDir(dir)
    expect(agents).toEqual([])
  })
})
