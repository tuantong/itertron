import React from 'react'
import { Box, Text, useInput } from 'ink'
import { theme } from '../../../constants/theme.js'

interface BashPermissionRequestProps {
  command: string
  description?: string
  requestId: string
  onDecision: (requestId: string, decision: 'allow' | 'deny') => void
}

export function BashPermissionRequest({ command, description, requestId, onDecision }: BashPermissionRequestProps) {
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
        <Text bold color={theme.accent}>Bash</Text>
      </Box>
      <Box paddingLeft={2} flexDirection="column">
        <Text color={theme.subtle}>{command}</Text>
        {description && <Text dimColor>{description}</Text>}
      </Box>
      <Box paddingLeft={2}>
        <Text dimColor>{'(y) Allow  (n) Deny'}</Text>
      </Box>
    </Box>
  )
}
