// tests/tools/teamCreate.test.ts
import { describe, it, expect, vi } from "vitest"
import { TeamCreateTool } from "../../src/tools/teamCreate.js"
import type { ToolUseContext } from "../../src/core/tools/types.js"

function mockContext(overrides: Record<string, any> = {}): ToolUseContext {
  return {
    state: {
      get: vi.fn().mockReturnValue({
        teamContext: undefined,
        sessionId: "s-1",
        cwd: "/tmp/project",
        mainLoopModel: "claude-opus-4-6",
        ...overrides,
      }),
      set: vi.fn(),
    },
    tools: { get: vi.fn(), definitions: vi.fn().mockReturnValue([]), deferredNames: vi.fn().mockReturnValue([]) },
    permissions: {} as any,
    bus: { on: vi.fn(), off: vi.fn(), emit: vi.fn(), requestPermission: vi.fn() } as any,
    db: {} as any,
    storage: {} as any,
    sessionId: "s-1",
    directory: "/tmp/project",
    messages: [],
    abortController: new AbortController(),
    readFileState: new Map(),
    thinkingConfig: { enabled: false },
    mainLoopModel: "claude-opus-4-6",
  } as ToolUseContext
}

describe("TeamCreateTool", () => {
  it("has the correct name", () => {
    expect(TeamCreateTool.name).toBe("TeamCreate")
  })

  it("has shouldDefer set", () => {
    expect(TeamCreateTool.shouldDefer).toBe(true)
  })

  it("validates empty team name", async () => {
    const ctx = mockContext()
    const result = await TeamCreateTool.validateInput!(
      { team_name: "" },
      ctx,
    )
    expect(result.valid).toBe(false)
  })

  it("validates valid team name", async () => {
    const ctx = mockContext()
    const result = await TeamCreateTool.validateInput!(
      { team_name: "my-team" },
      ctx,
    )
    expect(result.valid).toBe(true)
  })

  it("creates a team and returns team info", async () => {
    const ctx = mockContext()
    const result = await TeamCreateTool.call(
      { team_name: "test-team", description: "A test team" },
      ctx,
    )
    expect(result.data.team_name).toBe("test-team")
    expect(result.data.lead_agent_id).toBe("team-lead@test-team")
  })

  it("rejects if already in a team", async () => {
    const ctx = mockContext({
      teamContext: {
        teamName: "existing-team",
        teamFilePath: "/tmp/existing.json",
        leadAgentId: "team-lead@existing-team",
        teammates: {},
      },
    })
    const result = await TeamCreateTool.call(
      { team_name: "new-team" },
      ctx,
    )
    expect(result.data.team_name).toBeUndefined()
    expect((result.data as any).error).toContain("Already leading team")
  })

  it("emits team.created event", async () => {
    const ctx = mockContext()
    await TeamCreateTool.call({ team_name: "evt-team" }, ctx)
    expect(ctx.bus.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: "team.created" }),
    )
  })

  it("updates AppState with team context", async () => {
    const ctx = mockContext()
    await TeamCreateTool.call({ team_name: "state-team" }, ctx)
    expect(ctx.state.set).toHaveBeenCalled()
    const setter = vi.mocked(ctx.state.set).mock.calls[0][0]
    const prevState = ctx.state.get()
    const newState = typeof setter === "function" ? setter(prevState) : setter
    expect(newState.teamContext).toBeDefined()
    expect(newState.teamContext.teamName).toBe("state-team")
  })
})
