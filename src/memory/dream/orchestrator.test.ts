import { describe, it, expect, beforeEach } from "vitest"
import { initAutoDream, executeAutoDream } from "./orchestrator.js"
import { createLocalDb } from "../../storage/db.js"
import type { ItertronConfig } from "../../config.js"
import type { StreamMessage } from "../../providers/types.js"

function makeConfig(overrides: Partial<ItertronConfig> = {}): ItertronConfig {
  return {
    autoMemoryEnabled: true,
    autoDreamEnabled: true,
    dreamMinHours: 0,
    dreamMinSessions: 0,
    model: { default: "mock", large: "mock", medium: "mock", small: "mock" },
    ...overrides,
  } as ItertronConfig
}

describe("autoDream orchestrator", () => {
  beforeEach(() => {
    initAutoDream()
  })

  it("executeAutoDream is a no-op when dream is disabled", async () => {
    const db = createLocalDb(":memory:")
    const config = makeConfig({ autoDreamEnabled: false })
    await executeAutoDream(
      [] as StreamMessage[],
      {} as StreamMessage,
      config,
      { resolve: () => undefined } as any,
      db,
      "current-session",
    )
  })

  it("executeAutoDream is a no-op when autoMemory is disabled", async () => {
    const db = createLocalDb(":memory:")
    const config = makeConfig({ autoMemoryEnabled: false })
    await executeAutoDream(
      [] as StreamMessage[],
      {} as StreamMessage,
      config,
      { resolve: () => undefined } as any,
      db,
      "current-session",
    )
  })
})
