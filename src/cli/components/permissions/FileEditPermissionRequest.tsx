import React from 'react'
import { Box, Text, useInput } from 'ink'
import { theme } from '../../../constants/theme.js'

interface FileEditPermissionRequestProps {
  filePath: string
  toolName: string
  oldString?: string
  newString?: string
  requestId: string
  onDecision: (requestId: string, decision: 'allow' | 'deny') => void
}

export function FileEditPermissionRequest({ filePath, toolName, oldString, newString, requestId, onDecision }: FileEditPermissionRequestProps) {
  useInput((input, key) => {
    if (input === 'y' || input === 'Y' || key.return) {
      onDecision(requestId, 'allow')
    } else if (input === 'n' || input === 'N' || key.escape) {
      onDecision(requestId, 'deny')
    }
  })

  return (
    <Box flexDirection="column" paddingX={1}>
      <Box>
        <Text color={theme.permission}>{'? '}</Text>
        <Text bold>Allow </Text>
        <Text bold color={theme.accent}>{toolName}</Text>
      </Box>
      <Box paddingLeft={2} flexDirection="column">
        <Text dimColor>{filePath}</Text>
        {oldString && (
          <>
            {oldString.split('\n').slice(0, 3).map((line, i) => (
              <Text key={`old-${i}`} color={theme.diffRemoved}>{'- '}{line.slice(0, 80)}</Text>
            ))}
          </>
        )}
        {newString && (
          <>
            {newString.split('\n').slice(0, 3).map((line, i) => (
              <Text key={`new-${i}`} color={theme.diffAdded}>{'+ '}{line.slice(0, 80)}</Text>
            ))}
          </>
        )}
      </Box>
      <Box paddingLeft={2}>
        <Text dimColor>{'(y) Allow  (n) Deny'}</Text>
      </Box>
    </Box>
  )
}
