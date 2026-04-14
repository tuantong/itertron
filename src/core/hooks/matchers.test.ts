import { describe, it, expect } from "vitest"
import { matchesRule, evaluateCondition } from "./matchers.js"
import type { HookRule } from "../state/AppState.js"
import type { HookPayload } from "./types.js"

describe("matchesRule", () => {
  const basePayload: HookPayload = {
    event: "PreToolUse",
    toolName: "Bash",
    toolInput: { command: "rm -rf /" },
  }

  it("matches when rule has no matcher", () => {
    const rule: HookRule = { hooks: [{ type: "command", command: "echo hi" }] }
    expect(matchesRule(rule, basePayload)).toBe(true)
  })

  it("matches exact tool name", () => {
    const rule: HookRule = { matcher: "Bash", hooks: [{ type: "command", command: "echo hi" }] }
    expect(matchesRule(rule, basePayload)).toBe(true)
  })

  it("rejects non-matching tool name", () => {
    const rule: HookRule = { matcher: "Read", hooks: [{ type: "command", command: "echo hi" }] }
    expect(matchesRule(rule, basePayload)).toBe(false)
  })

  it("matches case-insensitively", () => {
    const rule: HookRule = { matcher: "bash", hooks: [{ type: "command", command: "echo hi" }] }
    expect(matchesRule(rule, basePayload)).toBe(true)
  })

  it("matches glob-style wildcards", () => {
    const rule: HookRule = { matcher: "Bas*", hooks: [{ type: "command", command: "echo hi" }] }
    expect(matchesRule(rule, basePayload)).toBe(true)
  })

  it("rejects when if condition fails", () => {
    const rule: HookRule = {
      matcher: "Bash",
      if: "Bash(safe-command)",
      hooks: [{ type: "command", command: "echo hi" }],
    }
    expect(matchesRule(rule, basePayload)).toBe(false)
  })

  it("matches when if condition passes", () => {
    const rule: HookRule = {
      matcher: "Bash",
      if: "Bash(rm)",
      hooks: [{ type: "command", command: "echo hi" }],
    }
    expect(matchesRule(rule, basePayload)).toBe(true)
  })

  it("matches when no toolName in payload and no matcher", () => {
    const payload: HookPayload = { event: "SessionStart" }
    const rule: HookRule = { hooks: [{ type: "command", command: "echo hi" }] }
    expect(matchesRule(rule, payload)).toBe(true)
  })

  it("rejects when matcher set but no toolName in payload", () => {
    const payload: HookPayload = { event: "SessionStart" }
    const rule: HookRule = { matcher: "Bash", hooks: [{ type: "command", command: "echo hi" }] }
    expect(matchesRule(rule, payload)).toBe(false)
  })
})

describe("evaluateCondition", () => {
  it("returns true for empty condition", () => {
    expect(evaluateCondition(undefined, {})).toBe(true)
    expect(evaluateCondition("", {})).toBe(true)
  })

  it("parses ToolName(pattern) format", () => {
    const payload: HookPayload = {
      event: "PreToolUse",
      toolName: "Bash",
      toolInput: { command: "rm -rf /" },
    }
    expect(evaluateCondition("Bash(rm)", payload)).toBe(true)
    expect(evaluateCondition("Bash(safe)", payload)).toBe(false)
  })

  it("returns false when tool name in condition does not match payload", () => {
    const payload: HookPayload = {
      event: "PreToolUse",
      toolName: "Read",
      toolInput: { path: "/etc/passwd" },
    }
    expect(evaluateCondition("Bash(rm)", payload)).toBe(false)
  })

  it("handles non-parenthesized conditions as simple string match", () => {
    const payload: HookPayload = {
      event: "PreToolUse",
      toolName: "Bash",
      toolInput: { command: "ls" },
    }
    expect(evaluateCondition("Bash", payload)).toBe(true)
    expect(evaluateCondition("Read", payload)).toBe(false)
  })
})
