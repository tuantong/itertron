import React from "react"
import { Box, Text, useStdout } from "ink"
import { theme } from "../../constants/theme.js"

interface WelcomeBoxProps {
  title: string
  children: React.ReactNode
}

/**
 * A manually-drawn rounded box with a title embedded in the top border,
 * matching Claude Code's borderText rendering:
 *
 *   ╭── title ────────────────────────╮
 *   │  ...children (row layout)...    │
 *   ╰────────────────────────────────╯
 */
export function WelcomeBox({ title, children }: WelcomeBoxProps) {
  const { stdout } = useStdout()
  // Account for 2 chars of outer paddingX={1} from the parent in App.tsx
  const totalWidth = (stdout?.columns ?? 80) - 2

  // Top border: ╭── title ──...──╮
  const prefix = "╭── "
  const suffix = " ╮"
  const fillLen = Math.max(0, totalWidth - prefix.length - suffix.length - title.length)
  const topBorder = (
    <Text color={"rgb(255,145,175)"}>
      {prefix}<Text color={theme.inactive}>{title}</Text>{" " + "─".repeat(fillLen) + "╮"}
    </Text>
  )

  // Bottom border: ╰──...──╯
  const bottomFill = Math.max(0, totalWidth - 2)
  const bottomBorder = (
    <Text color={"rgb(255,145,175)"}>
      {"╰" + "─".repeat(bottomFill) + "╯"}
    </Text>
  )

  return (
    <Box flexDirection="column" width={totalWidth}>
      {topBorder}
      <Box flexDirection="row" width={totalWidth}>
        <Box
          flexDirection="column"
          borderStyle="single"
          borderColor={"rgb(255,145,175)"}
          borderTop={false}
          borderBottom={false}
          borderRight={false}
          flexShrink={0}
          width={1}
        />
        <Box flexDirection="row" flexGrow={1} paddingX={1}>
          {children}
        </Box>
        <Box
          flexDirection="column"
          borderStyle="single"
          borderColor={"rgb(255,145,175)"}
          borderTop={false}
          borderBottom={false}
          borderLeft={false}
          flexShrink={0}
          width={1}
        />
      </Box>
      {bottomBorder}
    </Box>
  )
}
