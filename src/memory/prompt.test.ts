import { describe, it, expect } from "vitest"
import { truncateMemoryContent, buildMemoryLines, formatMemoryEntries } from "./prompt.js"
import type { MemoryRow } from "../storage/db.js"

describe("truncateMemoryContent", () => {
  it("returns content unchanged when under limits", () => {
    const result = truncateMemoryContent("line 1\nline 2\nline 3")
    expect(result.wasLineTruncated).toBe(false)
    expect(result.wasByteTruncated).toBe(false)
    expect(result.content).toBe("line 1\nline 2\nline 3")
  })

  it("truncates at 200 lines", () => {
    const lines = Array.from({ length: 250 }, (_, i) => `line ${i}`)
    const result = truncateMemoryContent(lines.join("\n"))
    expect(result.wasLineTruncated).toBe(true)
    expect(result.content.split("\n").length).toBeLessThanOrEqual(202)
  })

  it("truncates at 25KB", () => {
    const longLine = "x".repeat(1000)
    const lines = Array.from({ length: 30 }, () => longLine)
    const result = truncateMemoryContent(lines.join("\n"))
    expect(result.wasByteTruncated).toBe(true)
    expect(result.content.length).toBeLessThanOrEqual(26_000)
  })
})

describe("buildMemoryLines", () => {
  it("includes type taxonomy section", () => {
    const lines = buildMemoryLines()
    const text = lines.join("\n")
    expect(text).toContain("# auto memory")
    expect(text).toContain("## Types of memory")
    expect(text).toContain("<name>user</name>")
    expect(text).toContain("<name>feedback</name>")
    expect(text).toContain("## What NOT to save in memory")
    expect(text).toContain("## How to save memories")
    expect(text).toContain("## When to access memories")
    expect(text).toContain("## Before recommending from memory")
  })
})

describe("formatMemoryEntries", () => {
  it("formats entries grouped by type", () => {
    const entries: MemoryRow[] = [
      { id: "m1", name: "Role", type: "user", description: "User is a dev", content: "Senior dev", updatedAt: "2026-01-01T00:00:00.000Z" },
      { id: "m2", name: "No mocks", type: "feedback", description: "Don't mock DB", content: "Use real DB", updatedAt: "2026-01-02T00:00:00.000Z" },
    ]
    const result = formatMemoryEntries(entries)
    expect(result).toContain("### Role (id: m1)")
    expect(result).toContain("Type: user")
    expect(result).toContain("### No mocks (id: m2)")
    expect(result).toContain("Type: feedback")
  })

  it("returns empty message when no entries", () => {
    const result = formatMemoryEntries([])
    expect(result).toContain("currently empty")
  })
})
