import { describe, it, expect } from "vitest"
import {
  createCollapseState,
  armCollapse,
  stageCollapse,
  drainStagedCollapses,
  isArmed,
} from "./collapse.js"
import type { StreamMessage } from "../../providers/types.js"
import type { CompactionDeps, CollapseState } from "./types.js"

function msg(role: "user" | "assistant", text: string): StreamMessage {
  return { role, content: [{ type: "text", text }] }
}

const deps: CompactionDeps = {
  estimateTokens: (text: string) => text.length,
  getContextWindow: () => 200_000,
  summarize: async (messages: StreamMessage[]) =>
    `Summary of ${messages.length} messages`,
}

describe("createCollapseState", () => {
  it("initializes with no armed trigger and no staged collapses", () => {
    const state = createCollapseState()
    expect(state.armedTrigger).toBe(false)
    expect(state.staged).toEqual([])
    expect(state.collapseIdCounter).toBe(0)
  })
})

describe("armCollapse", () => {
  it("sets armedTrigger to true", () => {
    const state = createCollapseState()
    const armed = armCollapse(state)
    expect(armed.armedTrigger).toBe(true)
  })

  it("is idempotent", () => {
    const state = armCollapse(createCollapseState())
    const again = armCollapse(state)
    expect(again.armedTrigger).toBe(true)
    expect(again).toEqual(state)
  })
})

describe("isArmed", () => {
  it("returns false for fresh state", () => {
    expect(isArmed(createCollapseState())).toBe(false)
  })

  it("returns true when armed", () => {
    expect(isArmed(armCollapse(createCollapseState()))).toBe(true)
  })
})

describe("stageCollapse", () => {
  it("adds a staged collapse with unique ID", async () => {
    const state = createCollapseState()
    const messages = [
      msg("user", "a".repeat(100)),
      msg("assistant", "b".repeat(100)),
      msg("user", "c".repeat(100)),
      msg("assistant", "d".repeat(100)),
    ]
    const result = await stageCollapse(state, messages, 0, 2, deps)
    expect(result.state.staged).toHaveLength(1)
    expect(result.state.collapseIdCounter).toBe(1)
    expect(result.state.staged[0].id).toBe("collapse-1")
    expect(result.state.staged[0].summary).toBe("Summary of 2 messages")
    expect(result.state.staged[0].replacedMessageCount).toBe(2)
    expect(result.state.staged[0].estimatedTokensSaved).toBeGreaterThan(0)
  })

  it("stacks multiple collapses", async () => {
    let state = createCollapseState()
    const messages = [
      msg("user", "a".repeat(50)),
      msg("assistant", "b".repeat(50)),
      msg("user", "c".repeat(50)),
      msg("assistant", "d".repeat(50)),
    ]
    const r1 = await stageCollapse(state, messages, 0, 2, deps)
    state = r1.state
    const r2 = await stageCollapse(state, messages, 2, 4, deps)
    state = r2.state
    expect(state.staged).toHaveLength(2)
    expect(state.staged[0].id).toBe("collapse-1")
    expect(state.staged[1].id).toBe("collapse-2")
  })
})

describe("drainStagedCollapses", () => {
  it("returns messages unchanged when no staged collapses", () => {
    const state = createCollapseState()
    const messages = [msg("user", "hello"), msg("assistant", "hi")]
    const result = drainStagedCollapses(state, messages)
    expect(result.messages).toEqual(messages)
    expect(result.state.staged).toEqual([])
    expect(result.state.armedTrigger).toBe(false)
    expect(result.drained).toBe(false)
  })

  it("replaces messages with summaries from staged collapses", async () => {
    let state = createCollapseState()
    const messages = [
      msg("user", "old1"),
      msg("assistant", "old2"),
      msg("user", "old3"),
      msg("assistant", "old4"),
      msg("user", "recent"),
      msg("assistant", "latest"),
    ]
    const staged = await stageCollapse(state, messages, 0, 4, deps)
    state = armCollapse(staged.state)

    const result = drainStagedCollapses(state, messages)
    expect(result.drained).toBe(true)
    expect(result.state.staged).toEqual([])
    expect(result.state.armedTrigger).toBe(false)
    expect(result.messages).toHaveLength(3)
    const summaryBlock = result.messages[0].content[0]
    expect(summaryBlock.type === "text" && summaryBlock.text).toContain(
      "Summary of 4 messages",
    )
    expect(result.messages[1]).toEqual(messages[4])
    expect(result.messages[2]).toEqual(messages[5])
  })
})
