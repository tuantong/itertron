import React from 'react'
import { Box, Text } from 'ink'
import { theme } from '../../../constants/theme.js'
import type { ToolUIRenderer } from './index.js'

const MAX_PREVIEW_LINES = 4

function renderToolUse(input: Record<string, unknown>): React.ReactNode {
  const command = typeof input.command === 'string' ? input.command : ''
  const description = typeof input.description === 'string' ? input.description : undefined
  const isBackground = input.run_in_background === true

  return (
    <Box flexDirection="column">
      <Text color={theme.subtle}>{command}</Text>
      {description && <Text dimColor>  {description}</Text>}
      {isBackground && <Text dimColor>  (background)</Text>}
    </Box>
  )
}

function renderToolResult(content: string): React.ReactNode {
  const allLines = content.split('\n')
  const nonEmpty = allLines.filter((l) => l.trim())
  const lineCount = nonEmpty.length

  if (lineCount === 0) {
    return <Text dimColor>(no output)</Text>
  }

  const preview = nonEmpty.slice(0, MAX_PREVIEW_LINES)
  return (
    <Box flexDirection="column">
      {preview.map((line, i) => (
        <Text key={i} dimColor>{line.length > 120 ? line.slice(0, 120) + '…' : line}</Text>
      ))}
      {lineCount > MAX_PREVIEW_LINES && (
        <Text dimColor>… +{lineCount - MAX_PREVIEW_LINES} lines (ctrl+r to expand)</Text>
      )}
    </Box>
  )
}

export const bashToolUI: ToolUIRenderer = {
  userFacingName: 'Bash',
  renderToolUse,
  renderToolResult,
}
