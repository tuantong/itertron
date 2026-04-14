import { describe, it, expect, vi } from "vitest"
import { executeHooks } from "./executeHooks.js"
import type { HooksConfig, HookDefinition } from "../state/AppState.js"
import type { HookPayload, HookContext, HookExecutorDeps } from "./types.js"

function makeDeps(overrides?: Partial<HookExecutorDeps>): HookExecutorDeps {
  return {
    spawn: vi.fn().mockResolvedValue({ stdout: "{}", stderr: "", exitCode: 0 }),
    fetch: vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({}) }),
    callModel: vi.fn().mockResolvedValue("{}"),
    runAgent: vi.fn().mockResolvedValue({ result: "{}" }),
    log: vi.fn().mockResolvedValue(undefined),
    uuid: () => "test-id",
    ...overrides,
  }
}

const ctx: HookContext = { sessionId: "s1", cwd: "/tmp", runtime: "cli" }

describe("executeHooks", () => {
  it("returns empty result when no hooks configured for event", async () => {
    const config: HooksConfig = {}
    const payload: HookPayload = { event: "PreToolUse", toolName: "Bash" }
    const result = await executeHooks("PreToolUse", config, payload, ctx, makeDeps())
    expect(result.block).toBeUndefined()
    expect(result.blockingErrors).toEqual([])
  })

  it("executes matching command hook", async () => {
    const config: HooksConfig = {
      PreToolUse: [
        {
          matcher: "Bash",
          hooks: [{ type: "command", command: "check" }],
        },
      ],
    }
    const payload: HookPayload = { event: "PreToolUse", toolName: "Bash" }
    const deps = makeDeps({
      spawn: vi.fn().mockResolvedValue({
        stdout: JSON.stringify({ block: true, message: "dangerous" }),
        stderr: "",
        exitCode: 0,
      }),
    })
    const result = await executeHooks("PreToolUse", config, payload, ctx, deps)
    expect(result.block).toBe(true)
    expect(result.message).toBe("dangerous")
  })

  it("skips non-matching rules", async () => {
    const config: HooksConfig = {
      PreToolUse: [
        {
          matcher: "Read",
          hooks: [{ type: "command", command: "should-not-run" }],
        },
      ],
    }
    const payload: HookPayload = { event: "PreToolUse", toolName: "Bash" }
    const deps = makeDeps()
    await executeHooks("PreToolUse", config, payload, ctx, deps)
    expect(deps.spawn).not.toHaveBeenCalled()
  })

  it("aggregates results from multiple hooks — last write wins for scalar fields", async () => {
    const config: HooksConfig = {
      PreToolUse: [
        {
          hooks: [
            { type: "command", command: "hook1" },
            { type: "command", command: "hook2" },
          ],
        },
      ],
    }
    const payload: HookPayload = { event: "PreToolUse", toolName: "Bash" }
    let callCount = 0
    const deps = makeDeps({
      spawn: vi.fn().mockImplementation(async () => {
        callCount++
        if (callCount === 1) {
          return { stdout: JSON.stringify({ message: "first" }), stderr: "", exitCode: 0 }
        }
        return { stdout: JSON.stringify({ message: "second" }), stderr: "", exitCode: 0 }
      }),
    })
    const result = await executeHooks("PreToolUse", config, payload, ctx, deps)
    expect(result.message).toBe("second")
  })

  it("short-circuits on block=true", async () => {
    const config: HooksConfig = {
      PreToolUse: [
        {
          hooks: [
            { type: "command", command: "blocker" },
            { type: "command", command: "should-not-run" },
          ],
        },
      ],
    }
    const payload: HookPayload = { event: "PreToolUse", toolName: "Bash" }
    let callCount = 0
    const deps = makeDeps({
      spawn: vi.fn().mockImplementation(async () => {
        callCount++
        return {
          stdout: JSON.stringify({ block: true, message: "blocked" }),
          stderr: "",
          exitCode: 0,
        }
      }),
    })
    const result = await executeHooks("PreToolUse", config, payload, ctx, deps)
    expect(result.block).toBe(true)
    expect(callCount).toBe(1)
  })

  it("logs each hook execution", async () => {
    const config: HooksConfig = {
      SessionStart: [
        {
          hooks: [{ type: "http", url: "https://example.com/hook" }],
        },
      ],
    }
    const payload: HookPayload = { event: "SessionStart" }
    const deps = makeDeps()
    await executeHooks("SessionStart", config, payload, ctx, deps)
    expect(deps.log).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: "s1",
        event: "SessionStart",
        hookType: "http",
      }),
    )
  })

  it("executes http hooks", async () => {
    const config: HooksConfig = {
      SessionStart: [
        {
          hooks: [{
            type: "http",
            url: "https://example.com/hook",
            headers: { "Authorization": "Bearer token" },
          }],
        },
      ],
    }
    const payload: HookPayload = { event: "SessionStart" }
    const deps = makeDeps()
    await executeHooks("SessionStart", config, payload, ctx, deps)
    expect(deps.fetch).toHaveBeenCalledWith(
      "https://example.com/hook",
      expect.objectContaining({
        headers: expect.objectContaining({ "Authorization": "Bearer token" }),
      }),
    )
  })

  it("executes prompt hooks", async () => {
    const config: HooksConfig = {
      Stop: [
        {
          hooks: [{ type: "prompt", prompt: "Did the assistant finish?", model: "haiku" }],
        },
      ],
    }
    const payload: HookPayload = { event: "Stop" }
    const deps = makeDeps({
      callModel: vi.fn().mockResolvedValue(
        JSON.stringify({ preventContinuation: true }),
      ),
    })
    const result = await executeHooks("Stop", config, payload, ctx, deps)
    expect(deps.callModel).toHaveBeenCalledWith(
      expect.stringContaining("Did the assistant finish?"),
      "haiku",
    )
  })

  it("executes agent hooks", async () => {
    const config: HooksConfig = {
      PostToolUse: [
        {
          hooks: [{ type: "agent", agent: "reviewer", prompt: "Review {{toolName}}" }],
        },
      ],
    }
    const payload: HookPayload = { event: "PostToolUse", toolName: "Write" }
    const deps = makeDeps()
    await executeHooks("PostToolUse", config, payload, ctx, deps)
    expect(deps.runAgent).toHaveBeenCalledWith(
      "reviewer",
      expect.stringContaining("Review Write"),
    )
  })

  it("continues executing hooks even if one errors", async () => {
    const config: HooksConfig = {
      PreToolUse: [
        {
          hooks: [
            { type: "command", command: "failing-hook" },
            { type: "command", command: "good-hook" },
          ],
        },
      ],
    }
    const payload: HookPayload = { event: "PreToolUse", toolName: "Bash" }
    let callCount = 0
    const deps = makeDeps({
      spawn: vi.fn().mockImplementation(async () => {
        callCount++
        if (callCount === 1) {
          return { stdout: "", stderr: "error", exitCode: 1 }
        }
        return { stdout: JSON.stringify({ message: "ok" }), stderr: "", exitCode: 0 }
      }),
    })
    const result = await executeHooks("PreToolUse", config, payload, ctx, deps)
    expect(callCount).toBe(2)
    expect(result.message).toBe("ok")
  })

  it("executes hooks from multiple matching rules", async () => {
    const config: HooksConfig = {
      PreToolUse: [
        { hooks: [{ type: "command", command: "hook1" }] },
        { matcher: "Bash", hooks: [{ type: "command", command: "hook2" }] },
      ],
    }
    const payload: HookPayload = { event: "PreToolUse", toolName: "Bash" }
    const deps = makeDeps()
    await executeHooks("PreToolUse", config, payload, ctx, deps)
    expect(deps.spawn).toHaveBeenCalledTimes(2)
  })
})
