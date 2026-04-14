import { describe, it, expectTypeOf } from "vitest"
import type {
  HookEvent,
  HookPayload,
  HookContext,
  HookResult,
  HookExecutorDeps,
  HookExecutorResult,
} from "./types.js"

describe("HookEvent", () => {
  it("accepts all 26 CC-aligned events", () => {
    const events: HookEvent[] = [
      "PreToolUse", "PostToolUse", "PostToolUseFailure",
      "Notification", "UserPromptSubmit", "SessionStart",
      "SessionEnd", "Stop", "StopFailure",
      "SubagentStart", "SubagentStop", "PreCompact",
      "PostCompact", "PermissionRequest", "PermissionDenied",
      "Setup", "TeammateIdle", "TaskCreated",
      "TaskCompleted", "Elicitation", "ElicitationResult",
      "ConfigChange", "WorktreeCreate", "WorktreeRemove",
      "InstructionsLoaded", "CwdChanged",
    ]
    expectTypeOf(events).toMatchTypeOf<HookEvent[]>()
  })
})

describe("HookPayload", () => {
  it("carries event-specific data", () => {
    const payload: HookPayload = {
      event: "PreToolUse",
      toolName: "Bash",
      toolInput: { command: "ls" },
    }
    expectTypeOf(payload.event).toMatchTypeOf<HookEvent>()
  })
})

describe("HookContext", () => {
  it("provides session and runtime info", () => {
    const ctx: HookContext = {
      sessionId: "s1",
      cwd: "/tmp",
      runtime: "cli",
    }
    expectTypeOf(ctx.runtime).toMatchTypeOf<"cli" | "worker">()
  })
})

describe("HookResult", () => {
  it("supports block, modify, and prevent fields", () => {
    const result: HookResult = {
      block: true,
      modifiedInput: { command: "echo safe" },
      modifiedOutput: undefined,
      preventContinuation: false,
      message: "Blocked dangerous command",
      blockingErrors: [],
    }
    expectTypeOf(result.block).toMatchTypeOf<boolean | undefined>()
  })
})

describe("HookExecutorDeps", () => {
  it("defines DI surface for executors", () => {
    const deps: HookExecutorDeps = {
      spawn: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
      fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
      callModel: async () => "",
      runAgent: async () => ({ result: "" }),
      log: async () => {},
      uuid: () => "test-id",
    }
    expectTypeOf(deps.spawn).toBeFunction()
  })
})

describe("HookExecutorResult", () => {
  it("wraps raw executor output", () => {
    const result: HookExecutorResult = {
      block: false,
      modifiedInput: undefined,
      modifiedOutput: undefined,
      message: undefined,
      error: undefined,
      durationMs: 42,
    }
    expectTypeOf(result.durationMs).toBeNumber()
  })
})
