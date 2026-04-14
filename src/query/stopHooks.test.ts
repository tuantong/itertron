import { describe, it, expect, vi } from "vitest"
import { executeStopHooks, createConfigStopHook } from "./stopHooks.js"
import type { StopHook } from "./stopHooks.js"
import type { StreamMessage } from "../providers/types.js"
import type { HooksConfig } from "../core/state/AppState.js"
import type { HookExecutorDeps, HookContext } from "../core/hooks/types.js"

const msg = (text: string): StreamMessage => ({
  role: "assistant",
  content: [{ type: "text", text }],
})

describe("executeStopHooks", () => {
  it("returns no-op result for empty hooks", async () => {
    const result = await executeStopHooks([], [], msg("done"))
    expect(result.preventContinuation).toBe(false)
    expect(result.blockingErrors).toEqual([])
  })

  it("aggregates blocking errors", async () => {
    const hook: StopHook = {
      name: "test",
      execute: async () => ({
        blockingErrors: [msg("error1")],
      }),
    }
    const result = await executeStopHooks([hook], [], msg("done"))
    expect(result.blockingErrors).toHaveLength(1)
  })

  it("short-circuits on preventContinuation", async () => {
    const hook1: StopHook = {
      name: "preventer",
      execute: async () => ({ preventContinuation: true }),
    }
    const hook2: StopHook = {
      name: "never-runs",
      execute: vi.fn().mockResolvedValue({}),
    }
    const result = await executeStopHooks([hook1, hook2], [], msg("done"))
    expect(result.preventContinuation).toBe(true)
    expect(hook2.execute).not.toHaveBeenCalled()
  })
})

describe("createConfigStopHook", () => {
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

  it("creates a StopHook that delegates to executeHooks", async () => {
    const config: HooksConfig = {
      Stop: [{ hooks: [{ type: "command", command: "check-stop" }] }],
    }
    const ctx: HookContext = { sessionId: "s1", cwd: "/tmp", runtime: "cli" }
    const deps = makeDeps({
      spawn: vi.fn().mockResolvedValue({
        stdout: JSON.stringify({ block: true, message: "must stop" }),
        stderr: "",
        exitCode: 0,
      }),
    })

    const hook = createConfigStopHook(config, ctx, deps)
    const result = await hook.execute([], msg("done"))
    expect(result.preventContinuation).toBe(true)
  })

  it("maps block=true to preventContinuation=true", async () => {
    const config: HooksConfig = {
      Stop: [{ hooks: [{ type: "command", command: "blocker" }] }],
    }
    const ctx: HookContext = { sessionId: "s1", cwd: "/tmp", runtime: "cli" }
    const deps = makeDeps({
      spawn: vi.fn().mockResolvedValue({
        stdout: JSON.stringify({ block: true }),
        stderr: "",
        exitCode: 0,
      }),
    })

    const hook = createConfigStopHook(config, ctx, deps)
    const result = await hook.execute([], msg("done"))
    expect(result.preventContinuation).toBe(true)
  })

  it("returns no-op when no Stop hooks configured", async () => {
    const config: HooksConfig = {}
    const ctx: HookContext = { sessionId: "s1", cwd: "/tmp", runtime: "cli" }
    const deps = makeDeps()

    const hook = createConfigStopHook(config, ctx, deps)
    const result = await hook.execute([], msg("done"))
    expect(result.preventContinuation).toBeUndefined()
    expect(result.blockingErrors).toBeUndefined()
  })
})
