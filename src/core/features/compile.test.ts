import { describe, it, expect } from "vitest"
import { feature, USER_TYPE, listCompileFeatures } from "./compile.js"

describe("compile-time features", () => {
  it("feature() returns false for unknown flags", () => {
    expect(feature("NONEXISTENT")).toBe(false)
  })

  it("feature() returns registered flag values", () => {
    const features = listCompileFeatures()
    for (const [name, value] of Object.entries(features)) {
      expect(feature(name)).toBe(value)
    }
  })

  it("listCompileFeatures returns a copy", () => {
    const a = listCompileFeatures()
    const b = listCompileFeatures()
    expect(a).toEqual(b)
    a["MUTATED"] = true
    expect(listCompileFeatures()).not.toHaveProperty("MUTATED")
  })

  it("USER_TYPE defaults to 'user' in test env", () => {
    expect(typeof USER_TYPE).toBe("string")
    expect(USER_TYPE).toBe("user")
  })
})
