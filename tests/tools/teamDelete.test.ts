// tests/tools/teamDelete.test.ts
import { describe, it, expect, vi } from "vitest"
import { TeamDeleteTool } from "../../src/tools/teamDelete.js"
import type { ToolUseContext } from "../../src/core/tools/types.js"

function mockContext(teamContext?: any): ToolUseContext {
  return {
    state: {
      get: vi.fn().mockReturnValue({
        teamContext,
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
  } as ToolUseContext
}

describe("TeamDeleteTool", () => {
  it("has the correct name", () => {
    expect(TeamDeleteTool.name).toBe("TeamDelete")
  })

  it("has shouldDefer set", () => {
    expect(TeamDeleteTool.shouldDefer).toBe(true)
  })

  it("clears team context when team exists", async () => {
    const ctx = mockContext({
      teamName: "test-team",
      teamFilePath: "/tmp/test.json",
      leadAgentId: "team-lead@test-team",
      teammates: {},
    })

    const result = await TeamDeleteTool.call({}, ctx)
    expect(result.data.success).toBe(true)
    expect(result.data.team_name).toBe("test-team")
  })

  it("succeeds with no-op when no team exists", async () => {
    const ctx = mockContext(undefined)
    const result = await TeamDeleteTool.call({}, ctx)
    expect(result.data.success).toBe(true)
    expect(result.data.message).toContain("No team")
  })

  it("emits team.deleted event", async () => {
    const ctx = mockContext({
      teamName: "del-team",
      teamFilePath: "/tmp/del.json",
      leadAgentId: "lead-1",
      teammates: {},
    })
    await TeamDeleteTool.call({}, ctx)
    expect(ctx.bus.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: "team.deleted" }),
    )
  })

  it("clears teamContext and inbox from AppState", async () => {
    const ctx = mockContext({
      teamName: "clear-team",
      teamFilePath: "/tmp/c.json",
      leadAgentId: "lead-1",
      teammates: {},
    })
    await TeamDeleteTool.call({}, ctx)
    expect(ctx.state.set).toHaveBeenCalled()
    const setter = vi.mocked(ctx.state.set).mock.calls[0][0]
    const prev = { teamContext: { teamName: "x" }, inbox: { messages: [{}] } }
    const newState = typeof setter === "function" ? setter(prev) : setter
    expect(newState.teamContext).toBeUndefined()
    expect(newState.inbox).toEqual({ messages: [] })
  })
})
