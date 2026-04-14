import React from 'react'
import { Box, useStdout } from 'ink'
import { type Token, type Tokens } from 'marked'
import stripAnsi from 'strip-ansi'
import wrapAnsi from 'wrap-ansi'
import { formatToken } from '../utils/markdown.js'
import type { ThemeName } from '../../constants/themes/index.js'
import type { CliHighlight } from '../utils/cliHighlight.js'
import { Ansi } from './Ansi.js'

/** Margin to prevent overflow/flicker at terminal edge */
const SAFETY_MARGIN = 4

/** Minimum column width */
const MIN_COLUMN_WIDTH = 3

/** Max lines per row before switching to vertical (key-value) format */
const MAX_ROW_LINES = 4

const ANSI_BOLD_START = '\x1b[1m'
const ANSI_BOLD_END = '\x1b[22m'

function stringWidth(str: string): number {
  return stripAnsi(str).length
}

function padAligned(
  content: string,
  displayWidth: number,
  targetWidth: number,
  align: 'left' | 'center' | 'right' | null | undefined,
): string {
  const padding = Math.max(0, targetWidth - displayWidth)
  if (align === 'center') {
    const leftPad = Math.floor(padding / 2)
    return ' '.repeat(leftPad) + content + ' '.repeat(padding - leftPad)
  }
  if (align === 'right') {
    return ' '.repeat(padding) + content
  }
  return content + ' '.repeat(padding)
}

/**
 * Wrap text to fit width, ANSI-aware. Returns array of lines.
 */
function wrapText(text: string, width: number, options?: { hard?: boolean }): string[] {
  if (width <= 0) return [text]
  const trimmed = text.trimEnd()
  const wrapped = wrapAnsi(trimmed, width, {
    hard: options?.hard ?? false,
    trim: false,
    wordWrap: true,
  })
  const lines = wrapped.split('\n').filter(line => line.length > 0)
  return lines.length > 0 ? lines : ['']
}

interface MarkdownTableProps {
  token: Tokens.Table
  theme: ThemeName
  highlight: CliHighlight | null
}

export function MarkdownTable({ token, theme, highlight }: MarkdownTableProps) {
  const { stdout } = useStdout()
  const terminalWidth = stdout?.columns ?? 80

  function formatCell(tokens: Token[] | undefined): string {
    return tokens?.map(t => formatToken(t, theme, 0, null, null, highlight)).join('') ?? ''
  }

  function getPlainText(tokens: Token[] | undefined): string {
    return stripAnsi(formatCell(tokens))
  }

  function getMinWidth(tokens: Token[] | undefined): number {
    const text = getPlainText(tokens)
    const words = text.split(/\s+/).filter(w => w.length > 0)
    if (words.length === 0) return MIN_COLUMN_WIDTH
    return Math.max(...words.map(w => stringWidth(w)), MIN_COLUMN_WIDTH)
  }

  function getIdealWidth(tokens: Token[] | undefined): number {
    return Math.max(stringWidth(getPlainText(tokens)), MIN_COLUMN_WIDTH)
  }

  // Step 1: Calculate min and ideal widths per column
  const minWidths = token.header.map((header, colIndex) => {
    let maxMin = getMinWidth(header.tokens)
    for (const row of token.rows) {
      maxMin = Math.max(maxMin, getMinWidth(row[colIndex]?.tokens))
    }
    return maxMin
  })

  const idealWidths = token.header.map((header, colIndex) => {
    let maxIdeal = getIdealWidth(header.tokens)
    for (const row of token.rows) {
      maxIdeal = Math.max(maxIdeal, getIdealWidth(row[colIndex]?.tokens))
    }
    return maxIdeal
  })

  // Step 2: Available space
  const numCols = token.header.length
  const borderOverhead = 1 + numCols * 3 // │ + (2 padding + 1 border) per col
  const availableWidth = Math.max(
    terminalWidth - borderOverhead - SAFETY_MARGIN,
    numCols * MIN_COLUMN_WIDTH,
  )

  // Step 3: Distribute widths
  const totalMin = minWidths.reduce((sum, w) => sum + w, 0)
  const totalIdeal = idealWidths.reduce((sum, w) => sum + w, 0)

  let needsHardWrap = false
  let columnWidths: number[]

  if (totalIdeal <= availableWidth) {
    columnWidths = idealWidths
  } else if (totalMin <= availableWidth) {
    const extraSpace = availableWidth - totalMin
    const overflows = idealWidths.map((ideal, i) => ideal - minWidths[i]!)
    const totalOverflow = overflows.reduce((sum, o) => sum + o, 0)
    columnWidths = minWidths.map((min, i) => {
      if (totalOverflow === 0) return min
      return min + Math.floor((overflows[i]! / totalOverflow) * extraSpace)
    })
  } else {
    needsHardWrap = true
    const scaleFactor = availableWidth / totalMin
    columnWidths = minWidths.map(w =>
      Math.max(Math.floor(w * scaleFactor), MIN_COLUMN_WIDTH),
    )
  }

  // Step 4: Check if vertical format is needed
  function calculateMaxRowLines(): number {
    let maxLines = 1
    for (let i = 0; i < token.header.length; i++) {
      const content = formatCell(token.header[i]!.tokens)
      maxLines = Math.max(maxLines, wrapText(content, columnWidths[i]!, { hard: needsHardWrap }).length)
    }
    for (const row of token.rows) {
      for (let i = 0; i < row.length; i++) {
        const content = formatCell(row[i]?.tokens)
        maxLines = Math.max(maxLines, wrapText(content, columnWidths[i]!, { hard: needsHardWrap }).length)
      }
    }
    return maxLines
  }

  const useVerticalFormat = calculateMaxRowLines() > MAX_ROW_LINES

  // Render a row with multi-line cell support
  function renderRowLines(
    cells: Array<{ tokens?: Token[] }>,
    isHeader: boolean,
  ): string[] {
    const cellLines = cells.map((cell, colIndex) => {
      const formatted = formatCell(cell.tokens)
      return wrapText(formatted, columnWidths[colIndex]!, { hard: needsHardWrap })
    })

    const maxLines = Math.max(...cellLines.map(l => l.length), 1)
    const verticalOffsets = cellLines.map(l => Math.floor((maxLines - l.length) / 2))

    const result: string[] = []
    for (let lineIdx = 0; lineIdx < maxLines; lineIdx++) {
      let line = '│'
      for (let colIndex = 0; colIndex < cells.length; colIndex++) {
        const lines = cellLines[colIndex]!
        const offset = verticalOffsets[colIndex]!
        const contentLineIdx = lineIdx - offset
        const lineText =
          contentLineIdx >= 0 && contentLineIdx < lines.length
            ? lines[contentLineIdx]!
            : ''
        const width = columnWidths[colIndex]!
        const align = isHeader ? 'center' : (token.align?.[colIndex] ?? 'left')
        line += ' ' + padAligned(lineText, stringWidth(lineText), width, align) + ' │'
      }
      result.push(line)
    }
    return result
  }

  // Render horizontal border
  function renderBorderLine(type: 'top' | 'middle' | 'bottom'): string {
    const chars = {
      top: ['┌', '─', '┬', '┐'],
      middle: ['├', '─', '┼', '┤'],
      bottom: ['└', '─', '┴', '┘'],
    }[type] as [string, string, string, string]
    const [left, mid, cross, right] = chars
    let line = left
    columnWidths.forEach((width, i) => {
      line += mid.repeat(width + 2)
      line += i < columnWidths.length - 1 ? cross : right
    })
    return line
  }

  // Vertical format for narrow terminals
  function renderVerticalFormat(): string {
    const lines: string[] = []
    const headers = token.header.map(h => getPlainText(h.tokens))
    const separatorWidth = Math.min(terminalWidth - 1, 40)
    const separator = '─'.repeat(separatorWidth)
    const wrapIndent = '  '

    token.rows.forEach((row, rowIndex) => {
      if (rowIndex > 0) lines.push(separator)
      row.forEach((cell, colIndex) => {
        const label = headers[colIndex] || `Column ${colIndex + 1}`
        const rawValue = formatCell(cell.tokens).trimEnd()
        const value = rawValue.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim()

        const firstLineWidth = terminalWidth - stringWidth(label) - 3
        const subsequentLineWidth = terminalWidth - wrapIndent.length - 1

        const firstPassLines = wrapText(value, Math.max(firstLineWidth, 10))
        const firstLine = firstPassLines[0] || ''
        let wrappedValue: string[]

        if (firstPassLines.length <= 1 || subsequentLineWidth <= firstLineWidth) {
          wrappedValue = firstPassLines
        } else {
          const remainingText = firstPassLines.slice(1).map(l => l.trim()).join(' ')
          const rewrapped = wrapText(remainingText, subsequentLineWidth)
          wrappedValue = [firstLine, ...rewrapped]
        }

        lines.push(`${ANSI_BOLD_START}${label}:${ANSI_BOLD_END} ${wrappedValue[0] || ''}`)
        for (let i = 1; i < wrappedValue.length; i++) {
          const line = wrappedValue[i]!
          if (!line.trim()) continue
          lines.push(`${wrapIndent}${line}`)
        }
      })
    })
    return lines.join('\n')
  }

  // Helper: render an array of line strings as individual <Ansi> elements
  // in a vertical Box. This avoids Ink's single-<Text> width miscalculation
  // that inflates height when ANSI/box-drawing chars are present.
  function renderLines(lines: string[]): React.ReactNode {
    return (
      <Box flexDirection="column">
        {lines.map((line, i) => (
          <Ansi key={i}>{line}</Ansi>
        ))}
      </Box>
    )
  }

  // Vertical format fallback
  if (useVerticalFormat) {
    return renderLines(renderVerticalFormat().split('\n'))
  }

  // Build horizontal table
  const tableLines: string[] = []
  tableLines.push(renderBorderLine('top'))
  tableLines.push(...renderRowLines(token.header, true))
  tableLines.push(renderBorderLine('middle'))
  token.rows.forEach((row, rowIndex) => {
    tableLines.push(...renderRowLines(row, false))
    if (rowIndex < token.rows.length - 1) {
      tableLines.push(renderBorderLine('middle'))
    }
  })
  tableLines.push(renderBorderLine('bottom'))

  // Safety check: if table overflows, fall back to vertical
  const maxLineWidth = Math.max(...tableLines.map(l => stringWidth(stripAnsi(l))))
  if (maxLineWidth > terminalWidth - SAFETY_MARGIN) {
    return renderLines(renderVerticalFormat().split('\n'))
  }

  return renderLines(tableLines)
}
