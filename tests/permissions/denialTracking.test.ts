import { describe, it, expect } from "vitest"
import {
  createDenialTracker,
  recordDenial,
  shouldFallbackToPrompting,
  DENIAL_LIMITS,
} from "../../src/permissions/denialTracking.js"

describe("denialTracking", () => {
  it("starts with no denials", () => {
    const tracker = createDenialTracker()
    expect(shouldFallbackToPrompting(tracker)).toBe(false)
  })

  it("triggers fallback after perTool limit", () => {
    const tracker = createDenialTracker()
    for (let i = 0; i < DENIAL_LIMITS.perTool; i++) {
      recordDenial(tracker, "Bash")
    }
    expect(shouldFallbackToPrompting(tracker)).toBe(true)
  })

  it("triggers fallback after perRule limit", () => {
    const tracker = createDenialTracker()
    recordDenial(tracker, "Bash", "git push")
    expect(shouldFallbackToPrompting(tracker)).toBe(true)
  })

  it("does not trigger before limits", () => {
    const tracker = createDenialTracker()
    recordDenial(tracker, "Bash")
    recordDenial(tracker, "Write")
    expect(shouldFallbackToPrompting(tracker)).toBe(false)
  })

  it("triggers on global threshold", () => {
    const tracker = createDenialTracker()
    for (let i = 0; i < DENIAL_LIMITS.globalThreshold; i++) {
      recordDenial(tracker, `Tool${i}`)
    }
    expect(shouldFallbackToPrompting(tracker)).toBe(true)
  })
})
