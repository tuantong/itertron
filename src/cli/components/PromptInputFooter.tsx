import React from 'react'
import { Box, Text } from 'ink'
import { theme } from '../../constants/theme.js'

interface PromptInputFooterProps {
  pendingChord?: string | null
}

export function PromptInputFooter({ pendingChord }: PromptInputFooterProps) {
  if (pendingChord) {
    return (
      <Box paddingX={1}>
        <Text color={theme.warning}>chord: {pendingChord} …</Text>
      </Box>
    )
  }

  return (
    <Box paddingX={1} gap={2}>
      <Text dimColor>enter send</Text>
      <Text dimColor>shift+tab mode</Text>
      <Text dimColor>/help commands</Text>
      <Text dimColor>esc cancel</Text>
    </Box>
  )
}
