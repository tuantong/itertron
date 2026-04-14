import React from 'react'
import { Box, Text } from 'ink'
import { theme } from '../../constants/theme.js'
import { BLOCKQUOTE_BAR, RESPONSE_CONNECTOR } from '../../constants/figures.js'
import { Markdown } from './Markdown.js'
import { ToolUseLoader } from './ToolUseLoader.js'
import { getToolUI, getUserFacingToolName } from './tool-ui/index.js'
import type { Message } from '../messages/messageTypes.js'
import type { MessageLookups } from '../messages/lookups.js'
import type { ContentBlock } from '../../providers/types.js'

// ── Tool args helper ──────────────────────────────────────────────────────

function getToolArgs(name: string, input: Record<string, unknown>): string {
  switch (name) {
    case 'Bash':
      return typeof input.command === 'string' ? input.command : ''
    case 'Read':
    case 'Edit':
    case 'Write':
      return typeof input.file_path === 'string' ? input.file_path : ''
    case 'Glob':
    case 'Grep':
      return typeof input.pattern === 'string' ? `pattern: "${input.pattern}"` : ''
    case 'Skill':
      return typeof input.skill === 'string' ? input.skill : ''
    case 'Agent':
      return typeof input.description === 'string' ? input.description : ''
    default:
      return ''
  }
}

// ── Tool result preview ───────────────────────────────────────────────────

const MAX_PREVIEW_LINES = 4

function getToolResultLines(
  content: string,
  toolName?: string,
): { lines: Array<{ text: string; dim: boolean }>; overflowText?: string } {
  const allLines = content.split('\n')
  const nonEmpty = allLines.filter((l) => l.trim())
  const lineCount = nonEmpty.length

  if (toolName === 'Skill') {
    return { lines: [{ text: 'Successfully loaded skill', dim: false }] }
  }

  if (toolName === 'Glob' || toolName === 'Grep') {
    if (lineCount === 0) return { lines: [{ text: 'No matches', dim: true }] }
    try {
      const parsed = JSON.parse(content)
      if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.filenames)) {
          const numFiles = parsed.numFiles ?? parsed.filenames.length
          return { lines: [{ text: `Found ${numFiles} ${numFiles === 1 ? 'file' : 'files'} (ctrl+o to expand)`, dim: false }] }
        }
        if (typeof parsed.content === 'string' && parsed.content) {
          const numLines = parsed.numLines ?? parsed.content.split('\n').filter((l: string) => l.trim()).length
          return { lines: [{ text: `Found ${numLines} ${numLines === 1 ? 'line' : 'lines'} (ctrl+o to expand)`, dim: false }] }
        }
        if (typeof parsed.numMatches === 'number') {
          return { lines: [{ text: `Found ${parsed.numMatches} ${parsed.numMatches === 1 ? 'match' : 'matches'} (ctrl+o to expand)`, dim: false }] }
        }
      }
    } catch { /* not JSON */ }
    return { lines: [{ text: `${lineCount} ${lineCount === 1 ? 'result' : 'results'} (ctrl+o to expand)`, dim: true }] }
  }

  if (toolName === 'Read') {
    return { lines: [{ text: `${lineCount} ${lineCount === 1 ? 'line' : 'lines'} (ctrl+o to expand)`, dim: true }] }
  }

  if (toolName === 'Bash') {
    if (lineCount === 0) return { lines: [{ text: '(no output)', dim: true }] }
    const preview = nonEmpty.slice(0, MAX_PREVIEW_LINES)
    const resultLines: Array<{ text: string; dim: boolean }> = preview.map((l) => ({
      text: l.length > 120 ? l.slice(0, 120) + '…' : l,
      dim: true,
    }))
    if (lineCount > MAX_PREVIEW_LINES) {
      return { lines: resultLines, overflowText: `… +${lineCount - MAX_PREVIEW_LINES} lines (ctrl+o to expand)` }
    }
    return { lines: resultLines }
  }

  if (toolName === 'Edit' || toolName === 'Write') {
    if (lineCount === 0) return { lines: [{ text: 'Done', dim: true }] }
    return { lines: [{ text: nonEmpty[0]!.slice(0, 100), dim: true }] }
  }

  if (lineCount === 0) return { lines: [{ text: '(empty)', dim: true }] }
  const preview = nonEmpty.slice(0, MAX_PREVIEW_LINES)
  const resultLines: Array<{ text: string; dim: boolean }> = preview.map((l) => ({
    text: l.length > 120 ? l.slice(0, 120) + '…' : l,
    dim: true,
  }))
  if (lineCount > MAX_PREVIEW_LINES) {
    return { lines: resultLines, overflowText: `… +${lineCount - MAX_PREVIEW_LINES} lines (ctrl+o to expand)` }
  }
  return { lines: resultLines }
}

// ── Tool use block (renders tool_use + inline result) ─────────────────────

function ToolUseBlock({
  block,
  lookups,
  isStreaming,
}: {
  block: Extract<ContentBlock, { type: 'tool_use' }>
  lookups: MessageLookups
  isStreaming: boolean
}) {
  const toolName = block.name
  if (toolName === 'AskUserQuestion') return null

  const resultMsg = lookups.toolResultByToolUseID.get(block.id)
  const toolResolved = !!resultMsg
  let toolErrored = false
  let resultContent = ''

  if (resultMsg) {
    for (const rb of resultMsg.message.content) {
      if (rb.type === 'tool_result' && rb.tool_use_id === block.id) {
        resultContent = rb.content
        toolErrored = rb.is_error ?? false
        break
      }
    }
  }

  const isUnresolved = !toolResolved && !toolErrored
  const shouldAnimate = isUnresolved && isStreaming
  const toolUI = getToolUI(toolName)
  const displayName = toolUI?.getUserFacingName?.(block.input) ?? getUserFacingToolName(toolName)
  const bgColor = toolUI?.userFacingNameBgColor
  const textColor = bgColor ? theme.inverseText : undefined

  return (
    <Box flexDirection="column">
      <Box>
        <ToolUseLoader
          isUnresolved={isUnresolved}
          isError={toolErrored}
          shouldAnimate={shouldAnimate}
        />
        <Text>{' '}</Text>
        <Text bold backgroundColor={bgColor} color={textColor}>{displayName}</Text>
        {!toolUI && getToolArgs(toolName, block.input) !== '' && (
          <Text>({getToolArgs(toolName, block.input)})</Text>
        )}
      </Box>
      {toolUI && (
        <Box paddingLeft={3}>
          {toolUI.renderToolUse(block.input, { verbose: false })}
        </Box>
      )}
      {toolResolved && (
        <Box marginY={0} paddingLeft={3} flexDirection="column">
          {toolUI ? (
            <Box>
              <Text dimColor>{RESPONSE_CONNECTOR}  </Text>
              <Box flexShrink={1}>
                {toolUI.renderToolResult(resultContent, { verbose: false })}
              </Box>
            </Box>
          ) : (
            <>
              {(() => {
                const { lines: resultLines, overflowText } = getToolResultLines(resultContent, toolName)
                return (
                  <>
                    {resultLines.map((line, idx) => (
                      <Box key={idx}>
                        <Text dimColor>{idx === 0 ? `${RESPONSE_CONNECTOR}  ` : '   '}</Text>
                        <Box flexShrink={1}>
                          <Text dimColor={line.dim}>{line.text}</Text>
                        </Box>
                      </Box>
                    ))}
                    {overflowText && (
                      <Box>
                        <Text dimColor>{'   '}{overflowText}</Text>
                      </Box>
                    )}
                  </>
                )
              })()}
            </>
          )}
        </Box>
      )}
    </Box>
  )
}

// ── AskUserQuestion result ────────────────────────────────────────────────

function AskUserQuestionResult({
  block,
  lookups,
}: {
  block: Extract<ContentBlock, { type: 'tool_use' }>
  lookups: MessageLookups
}) {
  if (block.name !== 'AskUserQuestion') return null
  const resultMsg = lookups.toolResultByToolUseID.get(block.id)
  if (!resultMsg) return null

  let resultContent = ''
  for (const rb of resultMsg.message.content) {
    if (rb.type === 'tool_result' && rb.tool_use_id === block.id) {
      resultContent = rb.content
      break
    }
  }

  let questionText = resultContent
  try {
    const parsed = JSON.parse(resultContent)
    if (parsed?.question) questionText = parsed.question
  } catch { /* use raw */ }

  return (
    <Box paddingX={1} marginTop={1} flexDirection="column">
      <Box>
        <Text>{'● '}</Text>
        <Box flexDirection="column" flexShrink={1}>
          <Markdown>{questionText}</Markdown>
        </Box>
      </Box>
    </Box>
  )
}

// ── Assistant content blocks ──────────────────────────────────────────────

function AssistantContentBlocks({
  content,
  lookups,
  isStreaming,
}: {
  content: ContentBlock[]
  lookups: MessageLookups
  isStreaming: boolean
}) {
  return (
    <>
      {content.map((block, i) => {
        switch (block.type) {
          case 'text':
            return (
              <Box key={i} paddingX={1} marginTop={i > 0 ? 0 : 1}>
                <Text>{'● '}</Text>
                <Box flexDirection="column" flexShrink={1}>
                  <Markdown>{block.text}</Markdown>
                </Box>
              </Box>
            )
          case 'tool_use':
            return (
              <React.Fragment key={i}>
                <Box paddingX={1}>
                  <ToolUseBlock block={block} lookups={lookups} isStreaming={isStreaming} />
                </Box>
                <AskUserQuestionResult block={block} lookups={lookups} />
              </React.Fragment>
            )
          case 'thinking':
            return (
              <Box key={i} paddingLeft={1}>
                <Text color={theme.subtle} italic>{'[thinking] '}{block.thinking}</Text>
              </Box>
            )
          case 'redacted_thinking':
            return null
          default:
            return null
        }
      })}
    </>
  )
}

// ── Main MessageRow ───────────────────────────────────────────────────────

interface MessageRowProps {
  message: Message
  lookups: MessageLookups
  isStreaming: boolean
}

export function MessageRow({ message, lookups, isStreaming }: MessageRowProps) {
  switch (message.type) {
    case 'assistant':
      return (
        <Box flexDirection="column">
          <AssistantContentBlocks
            content={message.message.content}
            lookups={lookups}
            isStreaming={isStreaming}
          />
        </Box>
      )

    case 'user': {
      // If the user message has only tool_result blocks, don't render
      // (results are shown inline under their tool_use)
      const textBlocks = message.message.content.filter((b) => b.type === 'text')
      if (textBlocks.length === 0) return null

      const text = textBlocks.map((b) => (b as { type: 'text'; text: string }).text).join('\n')
      // Hide the auto-greeting prompt
      if (text === 'hello') return null
      return (
        <Box marginTop={1} marginBottom={0}>
          <Text>{' ❯ '}{text}</Text>
        </Box>
      )
    }

    case 'system': {
      if (message.subtype === 'informational' && !message.content) return null
      const content = 'content' in message ? (message as any).content : ''
      if (!content) return null
      return (
        <Box marginY={0}>
          <Text color={theme.warning}>{BLOCKQUOTE_BAR}{' '}</Text>
          <Text color={theme.warning}>{content}</Text>
        </Box>
      )
    }

    case 'progress':
      // Progress messages are rendered inline under tool_use blocks
      // via lookups — not as standalone rows
      return null
  }
}
