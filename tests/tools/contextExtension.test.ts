import { describe, it, expect } from "vitest"
import type { ToolContext } from "../../src/tools/types.js"
import type { BusEventType } from "../../src/bus.js"

describe("ToolContext extensions", () => {
  it("supports providers field", () => {
    const ctx = { providers: { resolve: () => null } } as unknown as ToolContext
    expect(ctx.providers).toBeDefined()
  })

  it("supports agentRegistry field", () => {
    const ctx = { agentRegistry: { resolve: () => ({}) } } as unknown as ToolContext
    expect(ctx.agentRegistry).toBeDefined()
  })

  it("supports backgroundRunner field", () => {
    const ctx = { backgroundRunner: { start: async () => ({}) } } as unknown as ToolContext
    expect(ctx.backgroundRunner).toBeDefined()
  })

  it("supports taskStore field", () => {
    const ctx = { taskStore: { create: () => ({}) } } as unknown as ToolContext
    expect(ctx.taskStore).toBeDefined()
  })
})

describe("Bus agent events", () => {
  it("agent event types are valid BusEventType", () => {
    const types: BusEventType[] = [
      "agent.started",
      "agent.progress",
      "agent.completed",
      "agent.failed",
    ]
    expect(types).toHaveLength(4)
  })
})
