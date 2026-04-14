import { describe, it, expect } from "vitest"
import { selectRelevantMemories, formatManifest } from "./relevance.js"
import type { MemoryManifestEntry } from "./db.js"
import type { Provider, StreamEvent } from "../providers/types.js"

function makeMockProvider(responseJson: string): Provider {
  return {
    id: "mock",
    name: "Mock",
    models: ["mock-medium"],
    async *stream() {
      yield { type: "text-delta", text: responseJson } as StreamEvent
      yield { type: "done", stopReason: "end_turn" } as StreamEvent
    },
  }
}

describe("formatManifest", () => {
  it("formats entries as id (name, type): description", () => {
    const entries: MemoryManifestEntry[] = [
      { id: "m1", name: "Role", type: "user", description: "User is a senior dev" },
    ]
    const result = formatManifest(entries)
    expect(result).toBe("m1 (Role, user): User is a senior dev")
  })
})

describe("selectRelevantMemories", () => {
  it("returns selected IDs from model response", async () => {
    const manifest: MemoryManifestEntry[] = [
      { id: "m1", name: "Role", type: "user", description: "Senior dev" },
      { id: "m2", name: "No mocks", type: "feedback", description: "Don't mock DB" },
      { id: "m3", name: "Freeze", type: "project", description: "Merge freeze" },
    ]
    const provider = makeMockProvider('{"selected_memories": ["m1", "m3"]}')
    const result = await selectRelevantMemories({
      query: "help me with testing",
      manifest,
      provider,
      model: "mock-medium",
    })
    expect(result).toEqual(["m1", "m3"])
  })

  it("filters out invalid IDs from model response", async () => {
    const manifest: MemoryManifestEntry[] = [
      { id: "m1", name: "Role", type: "user", description: "Senior dev" },
    ]
    const provider = makeMockProvider('{"selected_memories": ["m1", "m999"]}')
    const result = await selectRelevantMemories({
      query: "test",
      manifest,
      provider,
      model: "mock-medium",
    })
    expect(result).toEqual(["m1"])
  })

  it("returns empty array when no manifest entries", async () => {
    const provider = makeMockProvider('{"selected_memories": []}')
    const result = await selectRelevantMemories({
      query: "test",
      manifest: [],
      provider,
      model: "mock-medium",
    })
    expect(result).toEqual([])
  })

  it("returns empty array on parse error", async () => {
    const manifest: MemoryManifestEntry[] = [
      { id: "m1", name: "Role", type: "user", description: "Senior dev" },
    ]
    const provider = makeMockProvider("not valid json")
    const result = await selectRelevantMemories({
      query: "test",
      manifest,
      provider,
      model: "mock-medium",
    })
    expect(result).toEqual([])
  })
})
