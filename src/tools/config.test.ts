import { describe, it, expect } from "vitest"
import { ConfigTool } from "./config.js"

describe("ConfigTool", () => {
  it("has correct name and inputSchema", () => {
    expect(ConfigTool.name).toBe("Config")
    expect(ConfigTool.inputSchema).toBeDefined()
  })

  it("inputSchema validates get operation", () => {
    const result = ConfigTool.inputSchema.safeParse({ setting: "autoDreamEnabled" })
    expect(result.success).toBe(true)
  })

  it("inputSchema validates set operation", () => {
    const result = ConfigTool.inputSchema.safeParse({ setting: "autoDreamEnabled", value: true })
    expect(result.success).toBe(true)
  })

  it("inputSchema rejects missing setting", () => {
    const result = ConfigTool.inputSchema.safeParse({ value: true })
    expect(result.success).toBe(false)
  })
})
