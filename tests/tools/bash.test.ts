import { describe, it, expect } from "vitest"
import { BashTool } from "../../src/tools/bash.js"

describe("BashTool", () => {
  describe("isReadOnly", () => {
    it("returns true for git status", () => {
      expect(BashTool.isReadOnly({ command: "git status" })).toBe(true)
    })
    it("returns true for cat file", () => {
      expect(BashTool.isReadOnly({ command: "cat file.txt" })).toBe(true)
    })
    it("returns true for ls -la", () => {
      expect(BashTool.isReadOnly({ command: "ls -la" })).toBe(true)
    })
    it("returns false for rm file", () => {
      expect(BashTool.isReadOnly({ command: "rm file.txt" })).toBe(false)
    })
    it("returns false for npm install", () => {
      expect(BashTool.isReadOnly({ command: "npm install" })).toBe(false)
    })
    it("returns true for compound read-only", () => {
      expect(BashTool.isReadOnly({ command: "git status && git log" })).toBe(true)
    })
    it("returns false for mixed compound", () => {
      expect(BashTool.isReadOnly({ command: "git status && rm file" })).toBe(false)
    })
  })

  describe("isConcurrencySafe", () => {
    it("returns true for read-only commands", () => {
      expect(BashTool.isConcurrencySafe({ command: "cat file.txt" })).toBe(true)
    })
    it("returns false for writing commands", () => {
      expect(BashTool.isConcurrencySafe({ command: "rm file" })).toBe(false)
    })
  })

  describe("isDestructive", () => {
    it("returns true for rm -rf", () => {
      expect(BashTool.isDestructive!({ command: "rm -rf /" })).toBe(true)
    })
    it("returns false for ls", () => {
      expect(BashTool.isDestructive!({ command: "ls" })).toBe(false)
    })
  })

  describe("isSearchOrReadCommand", () => {
    it("detects grep as search", () => {
      const result = BashTool.isSearchOrReadCommand!({ command: "grep pattern file" })
      expect(result.isSearch).toBe(true)
    })
    it("detects cat as read", () => {
      const result = BashTool.isSearchOrReadCommand!({ command: "cat file.txt" })
      expect(result.isRead).toBe(true)
    })
    it("detects ls as list", () => {
      const result = BashTool.isSearchOrReadCommand!({ command: "ls -la" })
      expect(result.isList).toBe(true)
    })
  })
})
