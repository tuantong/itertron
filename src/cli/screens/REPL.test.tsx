// src/cli/screens/REPL.test.tsx
import { describe, it, expect, vi } from "vitest"
import React from "react"
import { render } from "ink-testing-library"
import { REPL } from "./REPL.js"

// Mock createCoreServices to avoid real DB/provider initialization
vi.mock("../../core.js", () => ({
  createCoreServices: vi.fn().mockResolvedValue({
    config: { model: { default: "claude-opus-4-6" } },
    db: {},
    storage: {},
    bus: { emit: vi.fn(), on: vi.fn(), off: vi.fn() },
    sessions: {},
    providers: { resolve: vi.fn() },
    tools: { list: vi.fn().mockReturnValue([]) },
    permissions: {},
    sandboxManager: null,
    agentRegistry: {},
    backgroundRunner: {},
    taskStore: {},
    buildSystemPrompt: vi.fn().mockResolvedValue("You are an assistant."),
  }),
}))

describe("REPL", () => {
  it("renders without crashing", async () => {
    const { lastFrame } = render(<REPL />)
    expect(lastFrame()).toBeDefined()
  })

  it("accepts initialPrompt prop", () => {
    const { lastFrame } = render(<REPL initialPrompt="hello" />)
    expect(lastFrame()).toBeDefined()
  })
})
