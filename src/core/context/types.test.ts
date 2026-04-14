// src/core/context/types.test.ts
import { describe, it, expect, expectTypeOf } from "vitest"
import type {
  BudgetTracker,
  CollapseState,
  StagedCollapse,
  CompactionDeps,
  InstructionFile,
  InstructionDiscoveryFs,
} from "./types.js"
import type { StreamMessage } from "../../providers/types.js"

describe("BudgetTracker", () => {
  it("has all CC-aligned fields", () => {
    const tracker: BudgetTracker = {
      contextWindow: 200_000,
      estimatedTokens: 50_000,
      isAtBlockingLimit: false,
      isAtWarningLimit: false,
      shouldAutoCompact: false,
      recentDeltas: [1200, 800, 300],
      consecutiveLowDeltas: 1,
      shouldStopForDiminishingReturns: false,
    }
    expectTypeOf(tracker.recentDeltas).toEqualTypeOf<number[]>()
    expectTypeOf(tracker.shouldStopForDiminishingReturns).toBeBoolean()
    expect(tracker.contextWindow).toBe(200_000)
  })
})

describe("CollapseState", () => {
  it("tracks armed trigger and staged collapses", () => {
    const state: CollapseState = {
      armedTrigger: false,
      staged: [],
      collapseIdCounter: 0,
    }
    expectTypeOf(state.staged).toEqualTypeOf<StagedCollapse[]>()
    expect(state.armedTrigger).toBe(false)
  })

  it("StagedCollapse has id, summary, and replacedRange", () => {
    const collapse: StagedCollapse = {
      id: "collapse-1",
      summary: "User asked about auth, assistant refactored middleware...",
      replacedMessageCount: 12,
      estimatedTokensSaved: 8000,
    }
    expectTypeOf(collapse.id).toBeString()
    expectTypeOf(collapse.replacedMessageCount).toBeNumber()
    expect(collapse.estimatedTokensSaved).toBe(8000)
  })
})

describe("CompactionDeps", () => {
  it("defines DI surface for compaction operations", () => {
    const deps: CompactionDeps = {
      estimateTokens: (text: string) => Math.ceil(text.length / 4),
      getContextWindow: (_model: string) => 200_000,
      summarize: async (_messages: StreamMessage[]) => "summary text",
    }
    expect(deps.estimateTokens("hello")).toBe(2)
    expect(deps.getContextWindow("claude-opus-4-6")).toBe(200_000)
  })
})

describe("InstructionFile", () => {
  it("captures path, content, and source type", () => {
    const file: InstructionFile = {
      path: "/home/user/.claude/CLAUDE.md",
      content: "# Instructions",
      filename: "CLAUDE.md",
      source: "global",
    }
    expectTypeOf(file.source).toEqualTypeOf<"global" | "project" | "parent">()
    expect(file.filename).toBe("CLAUDE.md")
  })
})

describe("InstructionDiscoveryFs", () => {
  it("defines DI surface for file discovery", () => {
    const fs: InstructionDiscoveryFs = {
      readFile: async (_path: string) => "content",
      exists: async (_path: string) => true,
    }
    expectTypeOf(fs.readFile).toEqualTypeOf<(path: string) => Promise<string>>()
  })
})
