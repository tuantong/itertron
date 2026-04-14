import { describe, it, expect } from "vitest"
import { discoverInstructionFiles } from "./discoverInstructions.js"
import type { InstructionDiscoveryFs } from "./types.js"

function mockFs(files: Record<string, string>): InstructionDiscoveryFs {
  return {
    readFile: async (path: string) => {
      if (path in files) return files[path]
      throw new Error(`ENOENT: ${path}`)
    },
    exists: async (path: string) => path in files,
  }
}

describe("discoverInstructionFiles", () => {
  it("discovers global CLAUDE.md from ~/.claude/ and ~/.itertron/", async () => {
    const fs = mockFs({
      "/home/user/.claude/CLAUDE.md": "global claude",
      "/home/user/.itertron/CLAUDE.md": "global itertron",
    })
    const result = await discoverInstructionFiles({ cwd: "/home/user/project", homedir: "/home/user", fs })
    const paths = result.map((f) => f.path)
    expect(paths).toContain("/home/user/.claude/CLAUDE.md")
    expect(paths).toContain("/home/user/.itertron/CLAUDE.md")
    expect(result.every((f) => f.source === "global")).toBe(true)
  })

  it("discovers project CLAUDE.md in cwd", async () => {
    const fs = mockFs({
      "/home/user/project/CLAUDE.md": "project root",
      "/home/user/project/.claude/CLAUDE.md": "project .claude",
      "/home/user/project/.itertron/CLAUDE.md": "project .itertron",
    })
    const result = await discoverInstructionFiles({ cwd: "/home/user/project", homedir: "/home/user", fs })
    const projectFiles = result.filter((f) => f.source === "project")
    expect(projectFiles).toHaveLength(3)
  })

  it("walks parent directories from cwd to homedir", async () => {
    const fs = mockFs({
      "/home/user/CLAUDE.md": "parent claude",
      "/home/user/project/sub/CLAUDE.md": "cwd claude",
    })
    const result = await discoverInstructionFiles({ cwd: "/home/user/project/sub", homedir: "/home/user", fs })
    const paths = result.map((f) => f.path)
    expect(paths).toContain("/home/user/project/sub/CLAUDE.md")
    expect(paths).toContain("/home/user/CLAUDE.md")
  })

  it("does not walk above homedir", async () => {
    const fs = mockFs({
      "/CLAUDE.md": "root claude",
      "/home/user/project/CLAUDE.md": "project",
    })
    const result = await discoverInstructionFiles({ cwd: "/home/user/project", homedir: "/home/user", fs })
    const paths = result.map((f) => f.path)
    expect(paths).not.toContain("/CLAUDE.md")
  })

  it("discovers IDENTITY.md and AGENTS.md alongside CLAUDE.md", async () => {
    const fs = mockFs({
      "/home/user/project/CLAUDE.md": "claude",
      "/home/user/project/IDENTITY.md": "identity",
      "/home/user/project/AGENTS.md": "agents",
    })
    const result = await discoverInstructionFiles({ cwd: "/home/user/project", homedir: "/home/user", fs })
    const filenames = result.map((f) => f.filename)
    expect(filenames).toContain("CLAUDE.md")
    expect(filenames).toContain("IDENTITY.md")
    expect(filenames).toContain("AGENTS.md")
  })

  it("deduplicates paths (cwd === homedir edge case)", async () => {
    const fs = mockFs({
      "/home/user/.claude/CLAUDE.md": "global",
      "/home/user/CLAUDE.md": "project",
    })
    const result = await discoverInstructionFiles({ cwd: "/home/user", homedir: "/home/user", fs })
    const paths = result.map((f) => f.path)
    expect(new Set(paths).size).toBe(paths.length)
  })

  it("returns empty array when no files found", async () => {
    const fs = mockFs({})
    const result = await discoverInstructionFiles({ cwd: "/home/user/project", homedir: "/home/user", fs })
    expect(result).toEqual([])
  })

  it("returns files in discovery order: global → parents → project", async () => {
    const fs = mockFs({
      "/home/user/.claude/CLAUDE.md": "global",
      "/home/user/CLAUDE.md": "parent",
      "/home/user/project/CLAUDE.md": "project",
    })
    const result = await discoverInstructionFiles({ cwd: "/home/user/project", homedir: "/home/user", fs })
    const sources = result.map((f) => f.source)
    const globalIdx = sources.indexOf("global")
    const parentIdx = sources.indexOf("parent")
    const projectIdx = sources.indexOf("project")
    expect(globalIdx).toBeLessThan(parentIdx)
    expect(parentIdx).toBeLessThan(projectIdx)
  })
})
