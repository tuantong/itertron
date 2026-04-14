import React from 'react'
import { Box, Text } from 'ink'
import { theme } from '../../../constants/theme.js'
import type { ToolUIRenderer } from './index.js'

const MAX_PREVIEW = 10

function renderToolUse(input: Record<string, unknown>): React.ReactNode {
  const filePath = typeof input.file_path === 'string' ? input.file_path : ''
  const content = typeof input.content === 'string' ? input.content : ''
  const lines = content.split('\n')
  const lineCount = lines.length

  return (
    <Box flexDirection="column">
      <Text dimColor>{filePath}</Text>
      {lines.slice(0, MAX_PREVIEW).map((line, i) => (
        <Text key={i} backgroundColor={theme.diffAddedDimmed} color={theme.diffAdded}>{line.length > 80 ? line.slice(0, 80) + '…' : line}</Text>
      ))}
      {lineCount > MAX_PREVIEW && <Text dimColor>… +{lineCount - MAX_PREVIEW} lines</Text>}
      <Text dimColor>{lineCount} {lineCount === 1 ? 'line' : 'lines'}</Text>
    </Box>
  )
}

function renderToolResult(content: string): React.ReactNode {
  const lines = content.split('\n').filter((l) => l.trim())
  if (lines.length === 0) return <Text dimColor>Done</Text>
  return <Text dimColor>{lines[0].slice(0, 100)}</Text>
}

export const fileWriteToolUI: ToolUIRenderer = {
  userFacingName: 'Write',
  renderToolUse,
  renderToolResult,
}
