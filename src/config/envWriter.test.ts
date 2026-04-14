import { describe, it, expect, beforeEach, afterEach } from "vitest"
import * as fs from "node:fs"
import * as path from "node:path"
import * as os from "node:os"
import { resolveEnvFilePath, readEnvKey, patchEnvFile } from "./envWriter.js"

describe("envWriter", () => {
  let tmpDir: string

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "envwriter-"))
  })

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  describe("readEnvKey", () => {
    it("reads an existing key", () => {
      const envPath = path.join(tmpDir, ".env")
      fs.writeFileSync(envPath, "FOO=bar\nBAZ=qux\n")
      expect(readEnvKey(envPath, "FOO")).toBe("bar")
      expect(readEnvKey(envPath, "BAZ")).toBe("qux")
    })

    it("returns undefined for missing key", () => {
      const envPath = path.join(tmpDir, ".env")
      fs.writeFileSync(envPath, "FOO=bar\n")
      expect(readEnvKey(envPath, "MISSING")).toBeUndefined()
    })

    it("ignores commented-out lines", () => {
      const envPath = path.join(tmpDir, ".env")
      fs.writeFileSync(envPath, "# FOO=old\nFOO=new\n")
      expect(readEnvKey(envPath, "FOO")).toBe("new")
    })

    it("returns undefined for missing file", () => {
      expect(readEnvKey(path.join(tmpDir, "nope"), "FOO")).toBeUndefined()
    })
  })

  describe("patchEnvFile", () => {
    it("updates an existing key in place", () => {
      const envPath = path.join(tmpDir, ".env")
      fs.writeFileSync(envPath, "AAA=111\nBBB=222\nCCC=333\n")
      patchEnvFile(envPath, "BBB", "999")
      const result = fs.readFileSync(envPath, "utf8")
      expect(result).toBe("AAA=111\nBBB=999\nCCC=333\n")
    })

    it("preserves comments and blank lines", () => {
      const envPath = path.join(tmpDir, ".env")
      const original = "# Header\n\nFOO=bar\n# Footer\n"
      fs.writeFileSync(envPath, original)
      patchEnvFile(envPath, "FOO", "baz")
      const result = fs.readFileSync(envPath, "utf8")
      expect(result).toBe("# Header\n\nFOO=baz\n# Footer\n")
    })

    it("appends a new key if not found", () => {
      const envPath = path.join(tmpDir, ".env")
      fs.writeFileSync(envPath, "FOO=bar\n")
      patchEnvFile(envPath, "NEW_KEY", "value")
      const result = fs.readFileSync(envPath, "utf8")
      expect(result).toBe("FOO=bar\nNEW_KEY=value\n")
    })

    it("creates file and parent dirs if missing", () => {
      const envPath = path.join(tmpDir, "sub", "deep", ".env")
      patchEnvFile(envPath, "KEY", "val")
      const result = fs.readFileSync(envPath, "utf8")
      expect(result).toBe("KEY=val\n")
    })

    it("does not modify commented-out lines", () => {
      const envPath = path.join(tmpDir, ".env")
      fs.writeFileSync(envPath, "# FOO=old\nFOO=current\n")
      patchEnvFile(envPath, "FOO", "new")
      const result = fs.readFileSync(envPath, "utf8")
      expect(result).toBe("# FOO=old\nFOO=new\n")
    })

    it("handles quoted values in existing file", () => {
      const envPath = path.join(tmpDir, ".env")
      fs.writeFileSync(envPath, 'FOO="old value"\n')
      patchEnvFile(envPath, "FOO", "new value")
      const result = fs.readFileSync(envPath, "utf8")
      expect(result).toBe("FOO=new value\n")
    })
  })

  describe("resolveEnvFilePath", () => {
    it("returns .env in cwd for dev mode", () => {
      const result = resolveEnvFilePath("dev", tmpDir)
      expect(result).toBe(path.join(tmpDir, ".env"))
    })

    it("returns ~/.itertron/.env for prod mode", () => {
      const result = resolveEnvFilePath("prod")
      expect(result).toBe(path.join(os.homedir(), ".itertron", ".env"))
    })
  })
})
