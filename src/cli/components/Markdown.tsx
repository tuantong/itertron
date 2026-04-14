import React, { Suspense, use, useMemo } from 'react'
import { Box } from 'ink'
import { marked, type Token, type Tokens } from 'marked'
import { configureMarked, formatToken } from '../utils/markdown.js'
import { getCliHighlightPromise, type CliHighlight } from '../utils/cliHighlight.js'
import { Ansi } from './Ansi.js'
import { MarkdownTable } from './MarkdownTable.js'
import type { ThemeName } from '../../constants/themes/index.js'

type Props = {
  children: string
  dimColor?: boolean
  theme?: ThemeName
}

// LRU token cache — avoids re-parsing on virtual-scroll remounts
const TOKEN_CACHE_MAX = 500
const tokenCache = new Map<string, Token[]>()

// Fast check: if no markdown syntax, skip the full parse
const MD_SYNTAX_RE = /[#*`|[>\-_~]|\n\n|^\d+\. |\n\d+\. /

function hasMarkdownSyntax(s: string): boolean {
  return MD_SYNTAX_RE.test(s.length > 500 ? s.slice(0, 500) : s)
}

function simpleHash(s: string): string {
  let hash = 0
  for (let i = 0; i < s.length; i++) {
    const chr = s.charCodeAt(i)
    hash = ((hash << 5) - hash) + chr
    hash |= 0
  }
  return hash.toString(36)
}

function cachedLexer(content: string): Token[] {
  if (!hasMarkdownSyntax(content)) {
    return [{
      type: 'paragraph',
      raw: content,
      text: content,
      tokens: [{ type: 'text', raw: content, text: content }],
    } as Token]
  }

  const key = simpleHash(content)
  const hit = tokenCache.get(key)
  if (hit) {
    tokenCache.delete(key)
    tokenCache.set(key, hit)
    return hit
  }

  const tokens = marked.lexer(content)
  if (tokenCache.size >= TOKEN_CACHE_MAX) {
    const first = tokenCache.keys().next().value
    if (first !== undefined) tokenCache.delete(first)
  }
  tokenCache.set(key, tokens)
  return tokens
}

function MarkdownBody({
  children,
  dimColor,
  highlight,
  theme = 'dark',
}: Props & { highlight: CliHighlight | null }) {
  configureMarked()

  const elements = useMemo(() => {
    const tokens = cachedLexer(children)
    const els: React.ReactNode[] = []
    let nonTableContent = ''

    const flushNonTableContent = () => {
      if (nonTableContent) {
        els.push(
          <Ansi key={els.length} dimColor={dimColor}>
            {nonTableContent.trim()}
          </Ansi>,
        )
        nonTableContent = ''
      }
    }

    for (const token of tokens) {
      if (token.type === 'table') {
        flushNonTableContent()
        els.push(
          <MarkdownTable
            key={els.length}
            token={token as Tokens.Table}
            theme={theme}
            highlight={highlight}
          />,
        )
      } else {
        nonTableContent += formatToken(token, theme, 0, null, null, highlight)
      }
    }
    flushNonTableContent()
    return els
  }, [children, dimColor, highlight, theme])

  return <Box flexDirection="column" gap={1}>{elements}</Box>
}

function MarkdownWithHighlight(props: Props) {
  const highlight = use(getCliHighlightPromise())
  return <MarkdownBody {...props} highlight={highlight} />
}

export function Markdown(props: Props) {
  return (
    <Suspense fallback={<MarkdownBody {...props} highlight={null} />}>
      <MarkdownWithHighlight {...props} />
    </Suspense>
  )
}
