import { describe, it, expect, vi } from "vitest"
import React from "react"
import { render } from "ink-testing-library"
import { KeybindingSetup, useKeybindingContext } from "./KeybindingSetup.js"

function TestConsumer({ onCtx }: { onCtx: (ctx: ReturnType<typeof useKeybindingContext>) => void }) {
  const ctx = useKeybindingContext()
  onCtx(ctx)
  return null
}

describe("KeybindingSetup", () => {
  it("provides a keybinding context to children", () => {
    const onCtx = vi.fn()
    render(
      <KeybindingSetup>
        <TestConsumer onCtx={onCtx} />
      </KeybindingSetup>,
    )
    expect(onCtx).toHaveBeenCalled()
    const ctx = onCtx.mock.calls[0][0]
    expect(typeof ctx.resolve).toBe("function")
    expect(typeof ctx.registerHandler).toBe("function")
    expect(typeof ctx.invokeAction).toBe("function")
  })

  it("registerHandler and invokeAction work together", () => {
    const handler = vi.fn()
    const onCtx = vi.fn()

    render(
      <KeybindingSetup>
        <TestConsumer
          onCtx={(ctx) => {
            onCtx(ctx)
            ctx.registerHandler("test:action", handler)
            ctx.invokeAction("test:action")
          }}
        />
      </KeybindingSetup>,
    )

    expect(handler).toHaveBeenCalled()
  })
})
