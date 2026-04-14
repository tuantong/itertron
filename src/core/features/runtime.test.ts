import { describe, it, expect, beforeEach } from "vitest"
import { initFeatureFlags, getFeatureFlag, isFeatureEnabled, listRuntimeFeatures } from "./runtime.js"
import { CONFIG_DEFAULTS } from "../config/defaults.js"

describe("runtime feature flags", () => {
  beforeEach(() => {
    initFeatureFlags({
      ...CONFIG_DEFAULTS,
      features: { test_flag: true, disabled_flag: false },
    })
  })

  it("getFeatureFlag returns flag value when present", () => {
    expect(getFeatureFlag("test_flag", false)).toBe(true)
    expect(getFeatureFlag("disabled_flag", true)).toBe(false)
  })

  it("getFeatureFlag returns default for missing flags", () => {
    expect(getFeatureFlag("missing", true)).toBe(true)
    expect(getFeatureFlag("missing", false)).toBe(false)
  })

  it("isFeatureEnabled is boolean shorthand", () => {
    expect(isFeatureEnabled("test_flag")).toBe(true)
    expect(isFeatureEnabled("disabled_flag")).toBe(false)
    expect(isFeatureEnabled("missing")).toBe(false)
  })

  it("listRuntimeFeatures returns a copy", () => {
    const list = listRuntimeFeatures()
    expect(list).toEqual({ test_flag: true, disabled_flag: false })
    list["mutated"] = true
    expect(listRuntimeFeatures()).not.toHaveProperty("mutated")
  })
})
