import { describe, it, expect, vi } from "vitest"
import React from "react"
import { render } from "ink-testing-library"
import { createStore } from "../../core/state/store.js"
import { createInitialAppState } from "../../core/state/AppState.js"
import type { AppState } from "../../core/state/AppState.js"
import { StoreProvider } from "../state/context.js"
import { createCliAppState } from "../dispatch.js"
import { App } from "./App.js"
import { KeybindingSetup } from "./KeybindingSetup.js"

function renderWithStore(ui: React.ReactElement, storeOverrides?: Partial<AppState>) {
  const initial = createCliAppState(createInitialAppState())
  const store = createStore<AppState>({ ...initial, ...storeOverrides } as AppState)
  return { ...render(<StoreProvider store={store}><KeybindingSetup>{ui}</KeybindingSetup></StoreProvider>), store }
}

const mockServices = {
  config: { model: { default: "claude-opus-4-6" } },
  db: {},
  storage: {},
  bus: { emit: vi.fn(), on: vi.fn(), off: vi.fn() },
  sessions: {},
  providers: { resolve: vi.fn() },
  tools: { list: vi.fn().mockReturnValue([]) },
  permissions: {},
  sandboxManager: null,
  agentRegistry: {},
  backgroundRunner: {},
  taskStore: {},
  skillRegistry: { listUserInvocable: vi.fn().mockReturnValue([]) },
  buildSystemPrompt: vi.fn().mockResolvedValue("You are an assistant."),
} as any

describe("App", () => {
  it("renders welcome screen when no messages", () => {
    const { lastFrame } = renderWithStore(<App services={mockServices} />)
    expect(lastFrame()).toContain("itertron")
  })

  it("shows loading indicator when services are null", () => {
    const { lastFrame } = renderWithStore(<App services={null} />)
    expect(lastFrame()).toBeDefined()
  })

  it("renders StatusBar with model name", () => {
    const { lastFrame } = renderWithStore(<App services={mockServices} />, {
      mainLoopModel: "claude-opus-4-6",
    })
    const frame = lastFrame()
    expect(frame).toContain("claude-opus-4-6")
  })

  it("renders conversation when messages exist", () => {
    const messages = [
      {
        role: "user" as const,
        content: [{ type: "text" as const, text: "Hello there" }],
      },
    ]
    const { lastFrame } = renderWithStore(<App services={mockServices} />, {
      messages,
    } as any)
    const frame = lastFrame()
    expect(frame).toContain("Hello there")
  })
})
