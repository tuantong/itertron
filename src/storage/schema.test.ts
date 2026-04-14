// src/storage/schema.test.ts
import { describe, it, expect } from "vitest"
import { sessionCosts, hookLog } from "./schema.js"

describe("schema", () => {
  it("exports sessionCosts table", () => {
    expect(sessionCosts).toBeDefined()
  })

  it("exports hookLog table", () => {
    expect(hookLog).toBeDefined()
  })
})
