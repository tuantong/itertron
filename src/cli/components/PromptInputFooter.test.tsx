import { describe, it, expect } from "vitest"
import React from "react"
import { render } from "ink-testing-library"
import { PromptInputFooter } from "./PromptInputFooter.js"

describe("PromptInputFooter", () => {
  it("shows keyboard hints when no pending chord", () => {
    const { lastFrame } = render(<PromptInputFooter />)
    const frame = lastFrame()
    expect(frame).toContain("enter send")
    expect(frame).toContain("shift+tab mode")
    expect(frame).toContain("/help commands")
  })

  it("shows pending chord indicator when pendingChord is set", () => {
    const { lastFrame } = render(<PromptInputFooter pendingChord="ctrl+k" />)
    const frame = lastFrame()
    expect(frame).toContain("ctrl+k")
  })

  it("shows hints when pendingChord is null", () => {
    const { lastFrame } = render(<PromptInputFooter pendingChord={null} />)
    const frame = lastFrame()
    expect(frame).toContain("enter send")
  })
})
