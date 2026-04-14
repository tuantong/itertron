import React from 'react'
import { Text } from 'ink'
import type { ThemeColors } from '../../constants/themes/index.js'
import { theme } from '../../constants/theme.js'

interface ThemedTextProps {
  color?: keyof ThemeColors | string
  backgroundColor?: keyof ThemeColors | string
  dimColor?: boolean
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strikethrough?: boolean
  inverse?: boolean
  wrap?: 'wrap' | 'truncate' | 'truncate-start' | 'truncate-middle' | 'truncate-end'
  children?: React.ReactNode
}

function resolveColor(color: keyof ThemeColors | string | undefined): string | undefined {
  if (!color) return undefined
  if (color in theme) return theme[color as keyof ThemeColors]
  return color
}

export function ThemedText({
  color,
  backgroundColor,
  dimColor,
  bold,
  italic,
  underline,
  strikethrough,
  inverse,
  wrap,
  children,
}: ThemedTextProps) {
  return (
    <Text
      color={resolveColor(color)}
      backgroundColor={resolveColor(backgroundColor)}
      dimColor={dimColor}
      bold={bold}
      italic={italic}
      underline={underline}
      strikethrough={strikethrough}
      inverse={inverse}
      wrap={wrap}
    >
      {children}
    </Text>
  )
}
