import { describe, it, expect } from "vitest"
import { SETTINGS } from "./settings.js"

describe("ConfigPanel settings", () => {
  it("has at least 10 settings defined", () => {
    expect(SETTINGS.length).toBeGreaterThanOrEqual(10)
  })

  it("all settings have required fields", () => {
    for (const s of SETTINGS) {
      expect(s.id).toBeTruthy()
      expect(s.label).toBeTruthy()
      expect(s.description).toBeTruthy()
      expect(["boolean", "string", "number", "enum"]).toContain(s.type)
      expect(["jsonc", "state", "env", "display"]).toContain(s.source)
    }
  })

  it("jsonc settings have jsoncPath", () => {
    for (const s of SETTINGS) {
      if (s.source === "jsonc") {
        expect(s.jsoncPath).toBeDefined()
        expect(s.jsoncPath!.length).toBeGreaterThan(0)
      }
    }
  })

  it("enum settings have options", () => {
    for (const s of SETTINGS) {
      if (s.type === "enum") {
        expect(s.options).toBeDefined()
        expect(s.options!.length).toBeGreaterThan(0)
      }
    }
  })
})
