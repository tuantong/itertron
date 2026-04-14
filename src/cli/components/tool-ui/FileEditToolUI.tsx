import React from 'react'
import { Box, Text } from 'ink'
import { theme } from '../../../constants/theme.js'
import type { ToolUIRenderer } from './index.js'

function renderToolUse(input: Record<string, unknown>): React.ReactNode {
  const filePath = typeof input.file_path === 'string' ? input.file_path : ''
  const oldStr = typeof input.old_string === 'string' ? input.old_string : ''
  const newStr = typeof input.new_string === 'string' ? input.new_string : ''

  const oldLines = oldStr.split('\n').slice(0, 4)
  const newLines = newStr.split('\n').slice(0, 4)
  const totalOldLines = oldStr.split('\n').length
  const totalNewLines = newStr.split('\n').length

  return (
    <Box flexDirection="column">
      <Text dimColor>{filePath}</Text>
      {oldLines.map((line, i) => (
        <Text key={`old-${i}`} backgroundColor={theme.diffRemovedDimmed} color={theme.diffRemoved}>{'- '}{line.length > 80 ? line.slice(0, 80) + '…' : line}</Text>
      ))}
      {totalOldLines > 4 && <Text backgroundColor={theme.diffRemovedDimmed} color={theme.diffRemoved}>  … +{totalOldLines - 4} lines</Text>}
      {newLines.map((line, i) => (
        <Text key={`new-${i}`} backgroundColor={theme.diffAddedDimmed} color={theme.diffAdded}>{'+ '}{line.length > 80 ? line.slice(0, 80) + '…' : line}</Text>
      ))}
      {totalNewLines > 4 && <Text backgroundColor={theme.diffAddedDimmed} color={theme.diffAdded}>  … +{totalNewLines - 4} lines</Text>}
    </Box>
  )
}

function renderToolResult(content: string): React.ReactNode {
  const lines = content.split('\n').filter((l) => l.trim())
  if (lines.length === 0) return <Text dimColor>Done</Text>
  return <Text dimColor>{lines[0].slice(0, 100)}</Text>
}

function getUserFacingName(input?: Record<string, unknown>): string {
  if (!input) return 'Update'
  if (typeof input.old_string === 'string' && input.old_string === '') return 'Create'
  return 'Update'
}

export const fileEditToolUI: ToolUIRenderer = {
  userFacingName: 'Update',
  getUserFacingName,
  renderToolUse,
  renderToolResult,
}
