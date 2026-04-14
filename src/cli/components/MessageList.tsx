import React, { useMemo } from 'react'
import { Box, Text } from 'ink'
import { theme } from '../../constants/theme.js'
import { normalizeMessages, buildMessageLookups } from '../messages/index.js'
import { MessageRow } from './MessageRow.js'
import { StreamingMarkdown } from './StreamingMarkdown.js'
import type { StreamMessage } from '../../providers/types.js'

interface MessageListProps {
  messages: StreamMessage[]
  streamingText: string
  thinkingText: string
  isStreaming: boolean
}

export function MessageList({
  messages,
  streamingText,
  thinkingText,
  isStreaming,
}: MessageListProps) {
  const normalized = useMemo(() => normalizeMessages(messages), [messages])
  const lookups = useMemo(() => buildMessageLookups(normalized), [normalized])

  return (
    <Box flexDirection="column" flexGrow={1} paddingX={1}>
      {normalized.map((msg, i) => (
        <MessageRow
          key={msg.uuid}
          message={msg}
          lookups={lookups}
          isStreaming={isStreaming}
        />
      ))}
      {isStreaming && thinkingText && (
        <Box paddingLeft={1}>
          <Text color={theme.subtle} italic>{'[thinking] '}{thinkingText}</Text>
        </Box>
      )}
      {isStreaming && streamingText && (
        <Box paddingX={1} marginTop={1}>
          <Text>{'● '}</Text>
          <Box flexDirection="column" flexShrink={1}>
            <StreamingMarkdown>{streamingText}</StreamingMarkdown>
          </Box>
        </Box>
      )}
    </Box>
  )
}
