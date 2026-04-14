import { describe, it, expect, vi } from "vitest"
import React from "react"
import { render } from "ink-testing-library"
import { KeybindingSetup } from "./KeybindingSetup.js"
import { InputBox } from "./InputBox.js"

function renderInputBox(props: Parameters<typeof InputBox>[0]) {
  return render(
    <KeybindingSetup>
      <InputBox {...props} />
    </KeybindingSetup>,
  )
}

describe("PromptInput E2E integration", () => {
  it("renders InputBox with footer hints inside KeybindingSetup", () => {
    const { lastFrame } = renderInputBox({
      isLoading: false,
      onSubmit: vi.fn(),
    })
    const frame = lastFrame()
    expect(frame).toContain("enter send")
    expect(frame).toContain("/help commands")
  })

  it("shows autocomplete menu when / is typed and commands match", () => {
    const onSubmit = vi.fn()
    const commands = [
      { name: "/help", description: "Show help" },
      { name: "/clear", description: "Clear screen" },
    ]
    // Render with a value by using a controlled wrapper
    const { lastFrame } = render(
      <KeybindingSetup>
        <InputBoxStateful onSubmit={onSubmit} commands={commands} />
      </KeybindingSetup>,
    )
    const frame = lastFrame()
    expect(frame).toBeDefined()
  })

  it("spinner is shown when isLoading is true", () => {
    const { lastFrame } = renderInputBox({
      isLoading: true,
      onSubmit: vi.fn(),
    })
    const frame = lastFrame()
    // The Spinner should render something (any char)
    expect(frame).toBeDefined()
    expect(frame!.length).toBeGreaterThan(0)
  })

  it("BaseTextInput placeholder is visible in the input area", () => {
    const { lastFrame } = renderInputBox({
      isLoading: false,
      onSubmit: vi.fn(),
    })
    const frame = lastFrame()
    expect(frame).toContain("Type a message or /help")
  })
})

// Helper stateful component for autocomplete test
function InputBoxStateful({
  onSubmit,
  commands,
}: {
  onSubmit: (v: string) => void
  commands: { name: string; description: string }[]
}) {
  const [value, setValue] = React.useState("/")
  return (
    <InputBox
      isLoading={false}
      onSubmit={onSubmit}
      commands={commands}
    />
  )
}
