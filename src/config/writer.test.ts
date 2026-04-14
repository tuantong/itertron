import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "node:fs"
import * as path from "node:path"
import * as os from "node:os"
import { patchJsoncConfig, readJsoncConfig } from "./writer.js"

describe("patchJsoncConfig", () => {
  let tmpDir: string
  let configPath: string

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "itertron-cfg-"))
    configPath = path.join(tmpDir, "itertron.jsonc")
  })

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it("creates file with value when file does not exist", () => {
    patchJsoncConfig(configPath, ["autoDreamEnabled"], true)
    const content = fs.readFileSync(configPath, "utf8")
    expect(JSON.parse(content)).toEqual({ autoDreamEnabled: true })
  })

  it("patches existing key preserving other keys", () => {
    fs.writeFileSync(configPath, '{\n  "autoDreamEnabled": false,\n  "dreamMinHours": 24\n}\n')
    patchJsoncConfig(configPath, ["autoDreamEnabled"], true)
    const parsed = readJsoncConfig(configPath)
    expect(parsed.autoDreamEnabled).toBe(true)
    expect(parsed.dreamMinHours).toBe(24)
  })

  it("preserves JSONC comments", () => {
    fs.writeFileSync(configPath, '{\n  // Memory settings\n  "autoDreamEnabled": false\n}\n')
    patchJsoncConfig(configPath, ["autoDreamEnabled"], true)
    const raw = fs.readFileSync(configPath, "utf8")
    expect(raw).toContain("// Memory settings")
    expect(raw).toContain('"autoDreamEnabled": true')
  })

  it("adds new key to existing file", () => {
    fs.writeFileSync(configPath, '{\n  "vendor": "anthropic"\n}\n')
    patchJsoncConfig(configPath, ["autoDreamEnabled"], true)
    const parsed = readJsoncConfig(configPath)
    expect(parsed.vendor).toBe("anthropic")
    expect(parsed.autoDreamEnabled).toBe(true)
  })

  it("patches nested keys", () => {
    fs.writeFileSync(configPath, '{\n  "compaction": { "threshold": 100000 }\n}\n')
    patchJsoncConfig(configPath, ["compaction", "threshold"], 200000)
    const parsed = readJsoncConfig(configPath)
    expect(parsed.compaction.threshold).toBe(200000)
  })
})

describe("readJsoncConfig", () => {
  let tmpDir: string
  let configPath: string

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "itertron-cfg-"))
    configPath = path.join(tmpDir, "itertron.jsonc")
  })

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it("returns empty object for missing file", () => {
    expect(readJsoncConfig(configPath)).toEqual({})
  })

  it("parses JSONC with comments", () => {
    fs.writeFileSync(configPath, '{\n  // comment\n  "a": 1\n}')
    expect(readJsoncConfig(configPath)).toEqual({ a: 1 })
  })

  it("returns empty object for invalid JSONC", () => {
    fs.writeFileSync(configPath, '{{{not valid json')
    expect(readJsoncConfig(configPath)).toEqual({})
  })
})
