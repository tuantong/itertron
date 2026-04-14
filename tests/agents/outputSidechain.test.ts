import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { OutputSidechain } from "../../src/agents/outputSidechain.js"
import { rmSync, existsSync } from "fs"
import { join } from "path"
import { tmpdir } from "os"

describe("OutputSidechain", () => {
  let sidechain: OutputSidechain
  let filePath: string

  beforeEach(() => {
    filePath = join(tmpdir(), `itertron-test-sidechain-${Date.now()}.jsonl`)
    sidechain = new OutputSidechain(filePath)
  })

  afterEach(() => {
    rmSync(filePath, { force: true })
  })

  it("creates file on first append", () => {
    sidechain.append({ type: "text", text: "hello" })
    expect(existsSync(filePath)).toBe(true)
  })

  it("appends and reads lines", () => {
    sidechain.append({ type: "text", text: "line 1" })
    sidechain.append({ type: "text", text: "line 2" })
    sidechain.append({ type: "done", reason: "completed" })
    const lines = sidechain.readAll()
    expect(lines).toHaveLength(3)
    expect(lines[0].text).toBe("line 1")
    expect(lines[2].reason).toBe("completed")
  })

  it("reads from offset", () => {
    sidechain.append({ type: "text", text: "a" })
    sidechain.append({ type: "text", text: "b" })
    sidechain.append({ type: "text", text: "c" })
    const lines = sidechain.readFrom(1)
    expect(lines).toHaveLength(2)
    expect(lines[0].text).toBe("b")
  })

  it("returns line count", () => {
    expect(sidechain.lineCount()).toBe(0)
    sidechain.append({ type: "text", text: "a" })
    sidechain.append({ type: "text", text: "b" })
    expect(sidechain.lineCount()).toBe(2)
  })

  it("adds timestamp to each entry", () => {
    sidechain.append({ type: "text", text: "hello" })
    const lines = sidechain.readAll()
    expect(lines[0].ts).toBeTypeOf("number")
  })
})
