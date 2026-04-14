import React from 'react'
import { Box, Text } from 'ink'
import { theme } from '../../../constants/theme.js'
import type { ToolUIRenderer } from './index.js'

function renderToolUse(input: Record<string, unknown>): React.ReactNode {
  const description = typeof input.description === 'string' ? input.description : ''
  const subagentType = typeof input.subagent_type === 'string' ? input.subagent_type : undefined
  const isBackground = input.run_in_background === true

  return (
    <Box flexDirection="column">
      <Text dimColor>{description}</Text>
      {subagentType && <Text dimColor>  type: {subagentType}</Text>}
      {isBackground && <Text dimColor>  (background)</Text>}
    </Box>
  )
}

function renderToolResult(content: string): React.ReactNode {
  const lines = content.split('\n').filter((l) => l.trim())
  const lineCount = lines.length
  if (lineCount === 0) return <Text dimColor>(no output)</Text>

  const preview = lines.slice(0, 2)
  return (
    <Box flexDirection="column">
      {preview.map((line, i) => (
        <Text key={i} dimColor>{line.length > 100 ? line.slice(0, 100) + '…' : line}</Text>
      ))}
      {lineCount > 2 && <Text dimColor>… +{lineCount - 2} lines</Text>}
    </Box>
  )
}

export const agentToolUI: ToolUIRenderer = {
  userFacingName: 'Agent',
  userFacingNameBgColor: theme.agentBlue,
  renderToolUse,
  renderToolResult,
}
