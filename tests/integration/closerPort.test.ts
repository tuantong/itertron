import { describe, it, expect } from "vitest"
import { queryLoop } from "../../src/query/loop.js"
import { StreamingToolExecutor } from "../../src/query/streamingToolExecutor.js"
import { createDenialTracker, recordDenial, shouldFallbackToPrompting } from "../../src/permissions/denialTracking.js"
import { isReadOnlyCommand, isDestructiveCommand, detectBlockedSleep } from "../../src/tools/bash/commandClassification.js"
import { matchWildcardPattern, prepareCompoundMatcher } from "../../src/permissions/compoundCommandMatcher.js"
import { createBudgetTracker, checkTokenBudget } from "../../src/query/tokenBudget.js"
import { executeStopHooks } from "../../src/query/stopHooks.js"

describe("closer port integration", () => {
  it("all modules import correctly", () => {
    expect(queryLoop).toBeTypeOf("function")
    expect(StreamingToolExecutor).toBeTypeOf("function")
    expect(createDenialTracker).toBeTypeOf("function")
    expect(isReadOnlyCommand).toBeTypeOf("function")
    expect(matchWildcardPattern).toBeTypeOf("function")
    expect(createBudgetTracker).toBeTypeOf("function")
    expect(executeStopHooks).toBeTypeOf("function")
  })

  it("command classification integrates with permission matcher", () => {
    const matcher = prepareCompoundMatcher("git status && npm test")
    expect(matcher("git *")).toBe(true)
    expect(matcher("npm *")).toBe(true)
    expect(isReadOnlyCommand("git status")).toBe(true)
    expect(isReadOnlyCommand("npm test")).toBe(false)
  })

  it("denial tracking integrates with permission flow", () => {
    const tracker = createDenialTracker()
    expect(shouldFallbackToPrompting(tracker)).toBe(false)
    recordDenial(tracker, "Bash", "rm *")
    expect(shouldFallbackToPrompting(tracker)).toBe(true)
  })

  it("token budget integrates with query decisions", () => {
    const tracker = createBudgetTracker()
    const decision = checkTokenBudget(tracker, 100_000, 1_000_000)
    expect(decision.action).toBe("continue")
    expect(tracker.continuationCount).toBe(1)
  })

  it("sleep detection blocks long sleeps", () => {
    expect(detectBlockedSleep("sleep 30")).toContain("Blocked")
    expect(detectBlockedSleep("sleep 1")).toBeNull()
    expect(detectBlockedSleep("ls -la")).toBeNull()
  })

  it("destructive detection catches dangerous commands", () => {
    expect(isDestructiveCommand("rm -rf /")).toBe(true)
    expect(isDestructiveCommand("git push --force")).toBe(true)
    expect(isDestructiveCommand("git status")).toBe(false)
    expect(isDestructiveCommand("cat file")).toBe(false)
  })
})
