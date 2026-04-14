import React from 'react'
import { Text } from 'ink'
import type { ToolUIRenderer } from './index.js'

function renderToolUse(input: Record<string, unknown>): React.ReactNode {
  const pattern = typeof input.pattern === 'string' ? input.pattern : ''
  const path = typeof input.path === 'string' ? input.path : undefined
  return (
    <Text dimColor>
      {`pattern: "${pattern}"`}{path ? ` in ${path}` : ''}
    </Text>
  )
}

function renderToolResult(content: string): React.ReactNode {
  try {
    const parsed = JSON.parse(content)
    if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.filenames)) {
        const n = parsed.numFiles ?? parsed.filenames.length
        return <Text dimColor>Found {n} {n === 1 ? 'file' : 'files'} (ctrl+r to expand)</Text>
      }
      if (typeof parsed.content === 'string') {
        const n = parsed.numLines ?? parsed.content.split('\n').filter((l: string) => l.trim()).length
        return <Text dimColor>Found {n} {n === 1 ? 'line' : 'lines'} (ctrl+r to expand)</Text>
      }
      if (typeof parsed.numMatches === 'number') {
        return <Text dimColor>Found {parsed.numMatches} {parsed.numMatches === 1 ? 'match' : 'matches'} (ctrl+r to expand)</Text>
      }
    }
  } catch { /* not JSON */ }

  const lines = content.split('\n').filter((l) => l.trim())
  if (lines.length === 0) return <Text dimColor>No matches</Text>
  return <Text dimColor>{lines.length} {lines.length === 1 ? 'result' : 'results'} (ctrl+r to expand)</Text>
}

export const searchToolUI: ToolUIRenderer = {
  userFacingName: 'Search',
  renderToolUse,
  renderToolResult,
}
