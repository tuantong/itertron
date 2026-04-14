// tests/tools/sendMessage.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest"
import { SendMessageTool } from "../../src/tools/sendMessage.js"
import type { ToolUseContext } from "../../src/core/tools/types.js"
import type { MailboxDeps } from "../../src/core/coordinator/types.js"

function mockContext(overrides: Partial<ToolUseContext> = {}): ToolUseContext {
  return {
    state: {
      get: vi.fn().mockReturnValue({
        teamContext: {
          teamName: "test-team",
          teamFilePath: "/tmp/test.json",
          leadAgentId: "team-lead@test-team",
          teammates: {},
        },
        agentNameRegistry: new Map(),
        tasks: {},
      }),
      set: vi.fn(),
    },
    tools: { get: vi.fn(), definitions: vi.fn().mockReturnValue([]), deferredNames: vi.fn().mockReturnValue([]) },
    permissions: {} as any,
    bus: { on: vi.fn(), off: vi.fn(), emit: vi.fn(), requestPermission: vi.fn() } as any,
    db: {} as any,
    storage: {} as any,
    sessionId: "s-1",
    directory: "/tmp",
    messages: [],
    abortController: new AbortController(),
    readFileState: new Map(),
    thinkingConfig: { enabled: false },
    mainLoopModel: "claude-sonnet-4-6",
    ...overrides,
  } as ToolUseContext
}

describe("SendMessageTool", () => {
  it("has the correct name", () => {
    expect(SendMessageTool.name).toBe("SendMessage")
  })

  it("has a shouldDefer flag", () => {
    expect(SendMessageTool.shouldDefer).toBe(true)
  })

  it("describes itself", () => {
    expect(SendMessageTool.description()).toContain("Send")
  })

  it("validates empty 'to' field", async () => {
    const ctx = mockContext()
    const result = await SendMessageTool.validateInput!(
      { to: "", message: "hi", summary: "test" },
      ctx,
    )
    expect(result.valid).toBe(false)
  })

  it("validates missing summary for string messages", async () => {
    const ctx = mockContext()
    const result = await SendMessageTool.validateInput!(
      { to: "worker-1", message: "hello" },
      ctx,
    )
    expect(result.valid).toBe(false)
    expect(result.error).toContain("summary")
  })

  it("accepts valid string message with summary", async () => {
    const ctx = mockContext()
    const result = await SendMessageTool.validateInput!(
      { to: "worker-1", message: "hello", summary: "greeting" },
      ctx,
    )
    expect(result.valid).toBe(true)
  })

  it("rejects @ in recipient name", async () => {
    const ctx = mockContext()
    const result = await SendMessageTool.validateInput!(
      { to: "worker@team", message: "hi", summary: "test" },
      ctx,
    )
    expect(result.valid).toBe(false)
    expect(result.error).toContain("@")
  })
})
