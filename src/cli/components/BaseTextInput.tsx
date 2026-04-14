import React, { useCallback, useRef, useState } from "react"
import { Text, useInput } from "ink"

export interface TextHighlight {
  start: number
  end: number
  color: string
}

interface BaseTextInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit?: (value: string) => void
  onUpArrow?: () => void
  onDownArrow?: () => void
  onShiftTab?: () => void
  placeholder?: string
  isActive?: boolean
  prefix?: string
  prefixNode?: React.ReactNode
  /** Colored spans in the value text (e.g. [Image #N] pills) */
  highlights?: TextHighlight[]
  /** Ref to read current cursor position from parent */
  cursorRef?: React.MutableRefObject<number>
}

export function BaseTextInput({
  value,
  onChange,
  onSubmit,
  onUpArrow,
  onDownArrow,
  onShiftTab,
  placeholder = "",
  isActive = true,
  prefix = "",
  prefixNode,
  highlights = [],
  cursorRef: externalCursorRef,
}: BaseTextInputProps) {
  const [cursor, _setCursor] = useState(value.length)

  // Clamp for rendering only; setCursor stores the raw position
  // so it isn't clamped to a stale value.length from the closure.
  const clampedCursor = Math.min(cursor, value.length)
  const setCursor = useCallback((pos: number) => {
    const c = Math.max(0, pos)
    _setCursor(c)
    if (externalCursorRef) externalCursorRef.current = c
  }, [externalCursorRef])

  // Keep cursor in bounds when value shrinks
  React.useEffect(() => {
    if (cursor > value.length) {
      _setCursor(value.length)
      if (externalCursorRef) externalCursorRef.current = value.length
    }
  }, [value.length, cursor, externalCursorRef])

  // Snap cursor out of highlights — if cursor lands strictly inside a
  // highlight (e.g. during rapid key repeat before React re-renders),
  // move it to the nearer boundary so it's never editable char-by-char.
  React.useEffect(() => {
    const inside = highlights.find((h) => clampedCursor > h.start && clampedCursor < h.end)
    if (inside) {
      const mid = (inside.start + inside.end) / 2
      setCursor(clampedCursor < mid ? inside.start : inside.end)
    }
  }, [clampedCursor, highlights, setCursor])

  // Sync external ref on every render
  if (externalCursorRef) externalCursorRef.current = clampedCursor

  useInput(
    (input, key) => {
      if (key.backspace || key.delete) {
        // Cursor at the START of a highlight = "selected" state:
        // backspace deletes the chip forward (like CC's deleteTokenBefore).
        const chipAfter = highlights.find((h) => h.start === clampedCursor)
        if (chipAfter) {
          const before = value.slice(0, chipAfter.start)
          // Also consume a trailing space if present
          const trailingSpace = value[chipAfter.end] === " " ? 1 : 0
          const after = value.slice(chipAfter.end + trailingSpace)
          onChange(before + after)
          // cursor stays at chipAfter.start (now pointing at what was after the chip)
          setCursor(chipAfter.start)
          return
        }

        if (clampedCursor > 0) {
          // If cursor is at the end of a highlight, delete the whole highlight
          const chipBefore = highlights.find((h) => h.end === clampedCursor)
          if (chipBefore) {
            const before = value.slice(0, chipBefore.start)
            const after = value.slice(chipBefore.end)
            onChange(before + after)
            setCursor(chipBefore.start)
          } else {
            const before = value.slice(0, clampedCursor - 1)
            const after = value.slice(clampedCursor)
            onChange(before + after)
            setCursor(clampedCursor - 1)
          }
        }
        return
      }

      if (key.return) {
        onSubmit?.(value)
        return
      }

      if (key.upArrow) {
        onUpArrow?.()
        return
      }

      if (key.downArrow) {
        onDownArrow?.()
        return
      }

      if (key.tab && key.shift) {
        onShiftTab?.()
        return
      }

      if (key.leftArrow) {
        if (key.ctrl || key.meta) {
          const before = value.slice(0, clampedCursor)
          const match = before.match(/\S+\s*$/)
          setCursor(match ? clampedCursor - match[0].length : 0)
        } else {
          // Skip over highlights as atomic units
          const highlight = highlights.find((h) => h.end === clampedCursor)
          setCursor(highlight ? highlight.start : clampedCursor - 1)
        }
        return
      }

      if (key.rightArrow) {
        if (key.ctrl || key.meta) {
          const after = value.slice(clampedCursor)
          const match = after.match(/^\s*\S+/)
          setCursor(match ? clampedCursor + match[0].length : value.length)
        } else {
          // Skip over highlights as atomic units
          const highlight = highlights.find((h) => h.start === clampedCursor)
          setCursor(highlight ? highlight.end : clampedCursor + 1)
        }
        return
      }

      if (key.ctrl && input === "a") {
        setCursor(0)
        return
      }
      if (key.ctrl && input === "e") {
        setCursor(value.length)
        return
      }

      if (key.escape || key.tab || key.ctrl || key.meta) {
        return
      }

      if (input) {
        const before = value.slice(0, clampedCursor)
        const after = value.slice(clampedCursor)
        onChange(before + input + after)
        setCursor(clampedCursor + input.length)
      }
    },
    { isActive },
  )

  const displayText = value.length === 0 ? placeholder : value
  const isPlaceholder = value.length === 0

  if (isPlaceholder) {
    return (
      <Text>
        {prefixNode ?? (prefix ? prefix + " " : "")}
        <Text color="gray">{displayText}</Text>
        {isActive && <Text inverse>{" "}</Text>}
      </Text>
    )
  }

  // Build segments with highlights and cursor
  const segments = renderSegments(value, clampedCursor, highlights, isActive)

  return (
    <Text>
      {prefixNode ?? (prefix ? prefix + " " : "")}
      {segments}
    </Text>
  )
}

/** Render value with colored highlights and cursor */
function renderSegments(
  value: string,
  cursor: number,
  highlights: TextHighlight[],
  isActive: boolean,
): React.ReactNode[] {
  const sorted = [...highlights].sort((a, b) => a.start - b.start)

  const parts: React.ReactNode[] = []
  let pos = 0

  for (const h of sorted) {
    if (pos < h.start) {
      parts.push(...renderPlainWithCursor(value, pos, h.start, cursor, isActive))
    }
    const text = value.slice(h.start, h.end)
    // Invert the chip when cursor is at chip.start (the "selected" state,
    // signaling backspace will delete the whole chip) or inside it.
    const cursorAtPill = cursor >= h.start && cursor < h.end
    if (cursorAtPill && isActive) {
      parts.push(<Text key={`h-${h.start}`} color={cursor === h.start ? undefined : h.color} inverse>{text}</Text>)
    } else {
      parts.push(<Text key={`h-${h.start}`} color={h.color}>{text}</Text>)
    }
    pos = h.end
  }

  if (pos <= value.length) {
    parts.push(...renderPlainWithCursor(value, pos, value.length, cursor, isActive))
    if (cursor >= value.length && isActive) {
      parts.push(<Text key="cursor-end" inverse>{" "}</Text>)
    }
  }

  return parts
}

function renderPlainWithCursor(
  value: string,
  start: number,
  end: number,
  cursor: number,
  isActive: boolean,
): React.ReactNode[] {
  const parts: React.ReactNode[] = []
  if (cursor >= start && cursor < end && isActive) {
    const before = value.slice(start, cursor)
    const atCursor = value[cursor]!
    const after = value.slice(cursor + 1, end)
    if (before) parts.push(<Text key={`p-${start}`}>{before}</Text>)
    parts.push(<Text key={`c-${cursor}`} inverse>{atCursor}</Text>)
    if (after) parts.push(<Text key={`a-${cursor}`}>{after}</Text>)
  } else {
    const text = value.slice(start, end)
    if (text) parts.push(<Text key={`p-${start}`}>{text}</Text>)
  }
  return parts
}
