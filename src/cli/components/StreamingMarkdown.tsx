import React, { useRef } from 'react'
import { Box } from 'ink'
import { marked } from 'marked'
import { configureMarked, formatToken } from '../utils/markdown.js'
import { Ansi } from './Ansi.js'
import { Markdown } from './Markdown.js'
import type { ThemeName } from '../../constants/themes/index.js'

type Props = {
  children: string
  theme?: ThemeName
}

export function StreamingMarkdown({ children, theme = 'dark' }: Props) {
  configureMarked()

  const stablePrefixRef = useRef('')

  const stripped = children

  // If new text isn't a continuation of stable prefix, reset
  if (!stripped.startsWith(stablePrefixRef.current)) {
    stablePrefixRef.current = ''
  }

  // Lex only from current boundary
  const boundary = stablePrefixRef.current.length
  const tokens = marked.lexer(stripped.substring(boundary))

  // All tokens except the last are stable (complete blocks)
  if (tokens.length > 1) {
    let advance = 0
    for (let i = 0; i < tokens.length - 1; i++) {
      advance += tokens[i]!.raw.length
    }
    stablePrefixRef.current = stripped.substring(0, boundary + advance)
  }

  const stablePrefix = stablePrefixRef.current
  const unstableSuffix = stripped.substring(stablePrefix.length)

  return (
    <Box flexDirection="column">
      {stablePrefix && <Markdown theme={theme}>{stablePrefix}</Markdown>}
      {unstableSuffix && (
        <Ansi>
          {marked
            .lexer(unstableSuffix)
            .map(t => formatToken(t, theme, 0, null, null, null))
            .join('')
            .trim()}
        </Ansi>
      )}
    </Box>
  )
}
