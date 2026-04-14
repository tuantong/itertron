import { describe, it, expect, vi } from "vitest"
import { executeCommand, executeHttp, executePrompt, executeAgent } from "./executors.js"
import type { HookDefinition } from "../state/AppState.js"
import type { HookPayload, HookExecutorDeps, HookContext } from "./types.js"

function makeDeps(overrides?: Partial<HookExecutorDeps>): HookExecutorDeps {
  return {
    spawn: vi.fn().mockResolvedValue({ stdout: "{}", stderr: "", exitCode: 0 }),
    fetch: vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({}) }),
    callModel: vi.fn().mockResolvedValue(""),
    runAgent: vi.fn().mockResolvedValue({ result: "" }),
    log: vi.fn().mockResolvedValue(undefined),
    uuid: () => "test-id",
    ...overrides,
  }
}

const basePayload: HookPayload = {
  event: "PreToolUse",
  toolName: "Bash",
  toolInput: { command: "ls" },
}

const baseContext: HookContext = {
  sessionId: "s1",
  cwd: "/tmp",
  runtime: "cli",
}

describe("executeCommand", () => {
  it("spawns the command and returns result", async () => {
    const deps = makeDeps({
      spawn: vi.fn().mockResolvedValue({
        stdout: JSON.stringify({ block: true, message: "blocked" }),
        stderr: "",
        exitCode: 0,
      }),
    })
    const def: HookDefinition = { type: "command", command: "check-tool" }
    const result = await executeCommand(def, basePayload, baseContext, deps)
    expect(result.block).toBe(true)
    expect(result.message).toBe("blocked")
    expect(deps.spawn).toHaveBeenCalledWith("check-tool", undefined)
  })

  it("respects timeout", async () => {
    const deps = makeDeps()
    const def: HookDefinition = { type: "command", command: "slow", timeout: 5000 }
    await executeCommand(def, basePayload, baseContext, deps)
    expect(deps.spawn).toHaveBeenCalledWith("slow", 5000)
  })

  it("skips in worker runtime", async () => {
    const deps = makeDeps()
    const workerCtx: HookContext = { ...baseContext, runtime: "worker" }
    const def: HookDefinition = { type: "command", command: "check-tool" }
    const result = await executeCommand(def, basePayload, workerCtx, deps)
    expect(result.error).toContain("not supported")
    expect(deps.spawn).not.toHaveBeenCalled()
  })

  it("handles non-JSON stdout gracefully", async () => {
    const deps = makeDeps({
      spawn: vi.fn().mockResolvedValue({
        stdout: "not json",
        stderr: "",
        exitCode: 0,
      }),
    })
    const def: HookDefinition = { type: "command", command: "echo hi" }
    const result = await executeCommand(def, basePayload, baseContext, deps)
    expect(result.block).toBeUndefined()
    expect(result.error).toBeUndefined()
  })

  it("treats non-zero exit code as error", async () => {
    const deps = makeDeps({
      spawn: vi.fn().mockResolvedValue({
        stdout: "",
        stderr: "command not found",
        exitCode: 127,
      }),
    })
    const def: HookDefinition = { type: "command", command: "bad" }
    const result = await executeCommand(def, basePayload, baseContext, deps)
    expect(result.error).toContain("exit code 127")
  })
})

describe("executeHttp", () => {
  it("calls fetch with correct URL and payload", async () => {
    const deps = makeDeps({
      fetch: vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ block: false, message: "ok" }),
      }),
    })
    const def: HookDefinition = {
      type: "http",
      url: "https://example.com/hook",
      method: "POST",
      headers: { "X-Custom": "val" },
    }
    const result = await executeHttp(def, basePayload, baseContext, deps)
    expect(result.block).toBe(false)
    expect(result.message).toBe("ok")
    expect(deps.fetch).toHaveBeenCalledWith(
      "https://example.com/hook",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "X-Custom": "val" }),
      }),
    )
  })

  it("defaults to POST method", async () => {
    const deps = makeDeps()
    const def: HookDefinition = { type: "http", url: "https://example.com/hook" }
    await executeHttp(def, basePayload, baseContext, deps)
    expect(deps.fetch).toHaveBeenCalledWith(
      "https://example.com/hook",
      expect.objectContaining({ method: "POST" }),
    )
  })

  it("handles non-200 response", async () => {
    const deps = makeDeps({
      fetch: vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({}),
      }),
    })
    const def: HookDefinition = { type: "http", url: "https://example.com/hook" }
    const result = await executeHttp(def, basePayload, baseContext, deps)
    expect(result.error).toContain("500")
  })
})

describe("executePrompt", () => {
  it("calls callModel and parses JSON response", async () => {
    const deps = makeDeps({
      callModel: vi.fn().mockResolvedValue(
        JSON.stringify({ block: true, message: "unsafe" }),
      ),
    })
    const def: HookDefinition = { type: "prompt", prompt: "Is this safe? {{toolInput}}" }
    const result = await executePrompt(def, basePayload, baseContext, deps)
    expect(result.block).toBe(true)
    expect(result.message).toBe("unsafe")
    expect(deps.callModel).toHaveBeenCalledWith(
      expect.stringContaining("Is this safe?"),
      undefined,
    )
  })

  it("passes model override", async () => {
    const deps = makeDeps()
    const def: HookDefinition = { type: "prompt", prompt: "check", model: "haiku" }
    await executePrompt(def, basePayload, baseContext, deps)
    expect(deps.callModel).toHaveBeenCalledWith(expect.any(String), "haiku")
  })

  it("handles non-JSON model response", async () => {
    const deps = makeDeps({
      callModel: vi.fn().mockResolvedValue("This looks fine to me"),
    })
    const def: HookDefinition = { type: "prompt", prompt: "check" }
    const result = await executePrompt(def, basePayload, baseContext, deps)
    expect(result.block).toBeUndefined()
    expect(result.error).toBeUndefined()
  })
})

describe("executeAgent", () => {
  it("calls runAgent with interpolated prompt", async () => {
    const deps = makeDeps({
      runAgent: vi.fn().mockResolvedValue({
        result: JSON.stringify({ block: false }),
      }),
    })
    const def: HookDefinition = {
      type: "agent",
      agent: "safety-checker",
      prompt: "Check: {{toolName}} with {{toolInput}}",
    }
    const result = await executeAgent(def, basePayload, baseContext, deps)
    expect(result.block).toBe(false)
    expect(deps.runAgent).toHaveBeenCalledWith(
      "safety-checker",
      expect.stringContaining("Check: Bash"),
    )
  })

  it("handles non-JSON agent response", async () => {
    const deps = makeDeps({
      runAgent: vi.fn().mockResolvedValue({ result: "all good" }),
    })
    const def: HookDefinition = { type: "agent", agent: "checker", prompt: "check" }
    const result = await executeAgent(def, basePayload, baseContext, deps)
    expect(result.block).toBeUndefined()
    expect(result.error).toBeUndefined()
  })
})
