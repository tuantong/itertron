import { describe, it, expect } from "vitest"
import {
  matchWildcardPattern,
  prepareCompoundMatcher,
} from "../../src/permissions/compoundCommandMatcher.js"

describe("matchWildcardPattern", () => {
  it("matches exact", () => {
    expect(matchWildcardPattern("git status", "git status")).toBe(true)
  })
  it("matches wildcard suffix", () => {
    expect(matchWildcardPattern("git *", "git push origin main")).toBe(true)
  })
  it("does not match different command", () => {
    expect(matchWildcardPattern("git *", "npm install")).toBe(false)
  })
  it("matches bare pattern", () => {
    expect(matchWildcardPattern("*", "anything")).toBe(true)
  })
})

describe("prepareCompoundMatcher", () => {
  it("matches if ANY part of compound command matches", () => {
    const matcher = prepareCompoundMatcher("git status && rm -rf /tmp")
    expect(matcher("git *")).toBe(true)
    expect(matcher("rm *")).toBe(true)
    expect(matcher("npm *")).toBe(false)
  })
  it("handles piped commands", () => {
    const matcher = prepareCompoundMatcher("cat file | grep pattern")
    expect(matcher("cat *")).toBe(true)
    expect(matcher("grep *")).toBe(true)
  })
  it("handles simple commands", () => {
    const matcher = prepareCompoundMatcher("ls -la")
    expect(matcher("ls *")).toBe(true)
    expect(matcher("cat *")).toBe(false)
  })
})
