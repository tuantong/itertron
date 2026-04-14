import { describe, it, expect } from "vitest"
import { MEMORY_TYPES, parseMemoryType } from "./types.js"

describe("MEMORY_TYPES", () => {
  it("has exactly four types", () => {
    expect(MEMORY_TYPES).toEqual(["user", "feedback", "project", "reference"])
  })
})

describe("parseMemoryType", () => {
  it("returns valid types", () => {
    expect(parseMemoryType("user")).toBe("user")
    expect(parseMemoryType("feedback")).toBe("feedback")
    expect(parseMemoryType("project")).toBe("project")
    expect(parseMemoryType("reference")).toBe("reference")
  })

  it("returns undefined for invalid types", () => {
    expect(parseMemoryType("note")).toBeUndefined()
    expect(parseMemoryType("")).toBeUndefined()
    expect(parseMemoryType(123)).toBeUndefined()
    expect(parseMemoryType(null)).toBeUndefined()
    expect(parseMemoryType(undefined)).toBeUndefined()
  })
})
