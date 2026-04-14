import { describe, it, expect, vi } from "vitest"
import React from "react"
import { render } from "ink-testing-library"
import { BaseTextInput } from "./BaseTextInput.js"

describe("BaseTextInput", () => {
  it("shows placeholder when value is empty", () => {
    const { lastFrame } = render(
      <BaseTextInput value="" onChange={vi.fn()} placeholder="Type something" />,
    )
    expect(lastFrame()).toContain("Type something")
  })

  it("shows value when provided", () => {
    const { lastFrame } = render(
      <BaseTextInput value="hello world" onChange={vi.fn()} placeholder="Type something" />,
    )
    expect(lastFrame()).toContain("hello world")
  })

  it("calls onChange when characters are typed", () => {
    const onChange = vi.fn()
    const { stdin } = render(
      <BaseTextInput value="abc" onChange={onChange} />,
    )
    stdin.write("d")
    expect(onChange).toHaveBeenCalledWith("abcd")
  })

  it("calls onSubmit when enter is pressed", () => {
    const onSubmit = vi.fn()
    const { stdin } = render(
      <BaseTextInput value="hello" onChange={vi.fn()} onSubmit={onSubmit} />,
    )
    stdin.write("\r")
    expect(onSubmit).toHaveBeenCalledWith("hello")
  })

  it("calls onChange with trimmed string on backspace", () => {
    const onChange = vi.fn()
    const { stdin } = render(
      <BaseTextInput value="hello" onChange={onChange} />,
    )
    stdin.write("\x7f") // backspace
    expect(onChange).toHaveBeenCalledWith("hell")
  })

  it("does not call onChange when isActive is false", () => {
    const onChange = vi.fn()
    const { stdin } = render(
      <BaseTextInput value="hello" onChange={onChange} isActive={false} />,
    )
    stdin.write("x")
    expect(onChange).not.toHaveBeenCalled()
  })
})
