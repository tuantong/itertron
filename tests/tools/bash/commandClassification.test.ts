import { describe, it, expect } from "vitest"
import {
  isSearchCommand,
  isReadCommand,
  isListCommand,
  isSilentCommand,
  isDestructiveCommand,
  getBaseCommand,
  splitCommandParts,
} from "../../../src/tools/bash/commandClassification.js"

describe("commandClassification", () => {
  describe("getBaseCommand", () => {
    it("extracts base command from simple command", () => {
      expect(getBaseCommand("git status")).toBe("git")
    })
    it("handles env var prefix", () => {
      expect(getBaseCommand("FOO=bar npm test")).toBe("npm")
    })
    it("handles leading whitespace", () => {
      expect(getBaseCommand("  ls -la")).toBe("ls")
    })
  })

  describe("splitCommandParts", () => {
    it("splits on &&", () => {
      expect(splitCommandParts("a && b")).toEqual(["a", "b"])
    })
    it("splits on ||", () => {
      expect(splitCommandParts("a || b")).toEqual(["a", "b"])
    })
    it("splits on ;", () => {
      expect(splitCommandParts("a ; b")).toEqual(["a", "b"])
    })
    it("splits on |", () => {
      expect(splitCommandParts("a | b")).toEqual(["a", "b"])
    })
  })

  describe("isSearchCommand", () => {
    it("recognizes grep", () => expect(isSearchCommand("grep foo .")).toBe(true))
    it("recognizes rg", () => expect(isSearchCommand("rg pattern")).toBe(true))
    it("recognizes find", () => expect(isSearchCommand("find . -name '*.ts'")).toBe(true))
    it("rejects rm", () => expect(isSearchCommand("rm file")).toBe(false))
  })

  describe("isReadCommand", () => {
    it("recognizes cat", () => expect(isReadCommand("cat file.txt")).toBe(true))
    it("recognizes head", () => expect(isReadCommand("head -n 10 file")).toBe(true))
    it("recognizes jq", () => expect(isReadCommand("jq '.data' file.json")).toBe(true))
    it("rejects sed with -i", () => expect(isReadCommand("sed -i 's/a/b/' file")).toBe(false))
  })

  describe("isListCommand", () => {
    it("recognizes ls", () => expect(isListCommand("ls")).toBe(true))
    it("recognizes tree", () => expect(isListCommand("tree src/")).toBe(true))
    it("rejects mkdir", () => expect(isListCommand("mkdir dir")).toBe(false))
  })

  describe("isSilentCommand", () => {
    it("recognizes mv", () => expect(isSilentCommand("mv a b")).toBe(true))
    it("recognizes mkdir", () => expect(isSilentCommand("mkdir dir")).toBe(true))
    it("recognizes chmod", () => expect(isSilentCommand("chmod 755 file")).toBe(true))
    it("rejects cat", () => expect(isSilentCommand("cat file")).toBe(false))
  })

  describe("isDestructiveCommand", () => {
    it("recognizes rm -rf", () => expect(isDestructiveCommand("rm -rf /")).toBe(true))
    it("recognizes drop table", () => expect(isDestructiveCommand("psql -c 'DROP TABLE users'")).toBe(true))
    it("recognizes git push --force", () => expect(isDestructiveCommand("git push --force")).toBe(true))
    it("rejects git status", () => expect(isDestructiveCommand("git status")).toBe(false))
  })
})
