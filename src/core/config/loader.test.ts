// src/core/config/loader.test.ts
import { describe, it, expect } from "vitest"
import * as fs from "node:fs"
import * as path from "node:path"
import * as os from "node:os"
import { readCcSettingsFile, mergeMcpServers, mergePermissions, mergeFeatures } from "./ccCompat.js"

describe("ccCompat", () => {
  describe("readCcSettingsFile", () => {
    it("returns empty object for non-existent file", () => {
      const result = readCcSettingsFile("/tmp/nonexistent-settings.json")
      expect(result).toEqual({})
    })

    it("parses valid JSONC with comments", () => {
      const tmpFile = path.join(os.tmpdir(), `test-settings-${Date.now()}.json`)
      fs.writeFileSync(tmpFile, `{
        // This is a comment
        "mcpServers": { "test": { "command": "echo" } },
        "permissions": { "Bash": "allow" }
      }`)
      try {
        const result = readCcSettingsFile(tmpFile)
        expect(result["mcpServers"]).toBeDefined()
        expect((result["permissions"] as Record<string, string>)["Bash"]).toBe("allow")
      } finally {
        fs.unlinkSync(tmpFile)
      }
    })
  })

  describe("mergeMcpServers", () => {
    it("merges servers from multiple sources, last wins", () => {
      const sources = [
        { mcpServers: { a: { command: "first" }, b: { command: "b" } } },
        { mcpServers: { a: { command: "second" } } },
      ]
      const merged = mergeMcpServers(sources)
      expect((merged["a"] as any).command).toBe("second")
      expect((merged["b"] as any).command).toBe("b")
    })

    it("handles missing mcpServers gracefully", () => {
      const sources = [{ other: "stuff" }, { mcpServers: { x: { url: "y" } } }]
      const merged = mergeMcpServers(sources)
      expect(Object.keys(merged)).toEqual(["x"])
    })
  })

  describe("mergePermissions", () => {
    it("merges permission rules, later overrides", () => {
      const sources = [
        { permissions: { "Bash": "ask", "Read": "allow" } },
        { permissions: { "Bash": "allow" } },
      ]
      const merged = mergePermissions(sources)
      expect(merged["Bash"]).toBe("allow")
      expect(merged["Read"]).toBe("allow")
    })
  })

  describe("mergeFeatures", () => {
    it("merges feature flags, later overrides", () => {
      const sources = [
        { features: { alpha: true, beta: false } },
        { features: { beta: true } },
      ]
      const merged = mergeFeatures(sources)
      expect(merged).toEqual({ alpha: true, beta: true })
    })

    it("ignores non-boolean values", () => {
      const sources = [
        { features: { valid: true, invalid: "yes", number: 42 } },
      ]
      const merged = mergeFeatures(sources)
      expect(merged).toEqual({ valid: true })
    })

    it("handles missing features gracefully", () => {
      const sources = [{ other: "stuff" }, { features: { x: true } }]
      const merged = mergeFeatures(sources)
      expect(merged).toEqual({ x: true })
    })
  })
})
