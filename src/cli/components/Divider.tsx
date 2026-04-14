import React from "react"
import { Text, useStdout } from "ink"
import type { ThemeColors } from "../../constants/themes/index.js"
import { theme } from "../../constants/theme.js"

interface DividerProps {
  width?: number
  color?: keyof ThemeColors | string
  char?: string
  title?: string
  /** Use rounded box-drawing corners: ╭─...─╮ */
  rounded?: boolean
}

function resolveColor(color: keyof ThemeColors | string | undefined): string | undefined {
  if (!color) return undefined
  if (color in theme) return theme[color as keyof ThemeColors]
  return color
}

export function Divider({ width, color, char = "─", title, rounded }: DividerProps) {
  const { stdout } = useStdout()
  const effectiveWidth = width ?? (stdout?.columns ?? 80)
  const resolvedColor = resolveColor(color)

  if (title && rounded) {
    // Simulate a rounded top-border with embedded title: ╭── title ──...╮
    const left = "╭── "
    const right = " ╮"
    const inner = effectiveWidth - left.length - right.length - title.length
    const lineChars = Math.max(0, inner)
    return (
      <Text color={resolvedColor} dimColor={!resolvedColor}>
        {"╭── "}<Text dimColor>{title}</Text>{" " + "─".repeat(Math.max(0, lineChars - 1)) + "╮"}
      </Text>
    )
  }

  if (title) {
    const titleWidth = title.length + 2
    const sideWidth = Math.max(0, effectiveWidth - titleWidth)
    const leftWidth = Math.floor(sideWidth / 2)
    const rightWidth = sideWidth - leftWidth
    return (
      <Text color={resolvedColor} dimColor={!resolvedColor}>
        {char.repeat(leftWidth)} <Text dimColor>{title}</Text> {char.repeat(rightWidth)}
      </Text>
    )
  }

  return (
    <Text color={resolvedColor} dimColor={!resolvedColor}>
      {char.repeat(effectiveWidth)}
    </Text>
  )
}
