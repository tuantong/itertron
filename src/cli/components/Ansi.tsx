import React from 'react'
import { Text } from 'ink'

interface SpanStyle {
  bold?: boolean
  dim?: boolean
  italic?: boolean
  underline?: boolean
  strikethrough?: boolean
  inverse?: boolean
  color?: string
  bgColor?: string
}

interface Span {
  text: string
  style: SpanStyle
}

// ANSI SGR escape sequence regex
const ANSI_RE = /\x1b\[([0-9;]*)m/g

function parseAnsi(input: string): Span[] {
  const spans: Span[] = []
  const style: SpanStyle = {}
  let lastIndex = 0

  ANSI_RE.lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = ANSI_RE.exec(input)) !== null) {
    if (match.index > lastIndex) {
      spans.push({ text: input.slice(lastIndex, match.index), style: { ...style } })
    }
    lastIndex = match.index + match[0].length

    const params = match[1] ? match[1].split(';').map(Number) : [0]
    let i = 0
    while (i < params.length) {
      const code = params[i]!
      switch (code) {
        case 0:
          Object.keys(style).forEach(k => delete (style as Record<string, unknown>)[k])
          break
        case 1: style.bold = true; break
        case 2: style.dim = true; break
        case 3: style.italic = true; break
        case 4: style.underline = true; break
        case 7: style.inverse = true; break
        case 9: style.strikethrough = true; break
        case 22: style.bold = false; style.dim = false; break
        case 23: style.italic = false; break
        case 24: style.underline = false; break
        case 27: style.inverse = false; break
        case 29: style.strikethrough = false; break
        case 30: style.color = 'black'; break
        case 31: style.color = 'red'; break
        case 32: style.color = 'green'; break
        case 33: style.color = 'yellow'; break
        case 34: style.color = 'blue'; break
        case 35: style.color = 'magenta'; break
        case 36: style.color = 'cyan'; break
        case 37: style.color = 'white'; break
        case 38: {
          // Extended color: 38;2;r;g;b (24-bit) or 38;5;n (256-color)
          if (params[i + 1] === 2 && i + 4 < params.length) {
            style.color = `rgb(${params[i + 2]},${params[i + 3]},${params[i + 4]})`
            i += 4
          } else if (params[i + 1] === 5 && i + 2 < params.length) {
            // 256-color not directly supported by Ink — skip
            i += 2
          }
          break
        }
        case 39: delete style.color; break
        case 40: style.bgColor = 'black'; break
        case 41: style.bgColor = 'red'; break
        case 42: style.bgColor = 'green'; break
        case 43: style.bgColor = 'yellow'; break
        case 44: style.bgColor = 'blue'; break
        case 45: style.bgColor = 'magenta'; break
        case 46: style.bgColor = 'cyan'; break
        case 47: style.bgColor = 'white'; break
        case 48: {
          if (params[i + 1] === 2 && i + 4 < params.length) {
            style.bgColor = `rgb(${params[i + 2]},${params[i + 3]},${params[i + 4]})`
            i += 4
          } else if (params[i + 1] === 5 && i + 2 < params.length) {
            i += 2
          }
          break
        }
        case 49: delete style.bgColor; break
      }
      i++
    }
  }

  if (lastIndex < input.length) {
    spans.push({ text: input.slice(lastIndex), style: { ...style } })
  }

  return spans.filter(s => s.text.length > 0)
}

function hasStyle(style: SpanStyle): boolean {
  return !!(style.bold || style.dim || style.italic || style.underline ||
    style.strikethrough || style.inverse || style.color || style.bgColor)
}

type AnsiProps = {
  children: string
  dimColor?: boolean
}

export const Ansi = React.memo(function Ansi({ children, dimColor }: AnsiProps) {
  if (typeof children !== 'string' || children === '') {
    return children ? <Text>{String(children)}</Text> : null
  }

  // Fast path: no ANSI codes
  if (!children.includes('\x1b')) {
    return dimColor ? <Text dimColor>{children}</Text> : <Text>{children}</Text>
  }

  const spans = parseAnsi(children)
  if (spans.length === 0) return null

  if (spans.length === 1 && !hasStyle(spans[0]!.style)) {
    return dimColor
      ? <Text dimColor>{spans[0]!.text}</Text>
      : <Text>{spans[0]!.text}</Text>
  }

  return (
    <Text>
      {spans.map((span, i) => {
        const s = span.style
        if (!hasStyle(s) && !dimColor) {
          return <Text key={i}>{span.text}</Text>
        }
        return (
          <Text
            key={i}
            bold={s.bold}
            dimColor={dimColor || s.dim}
            italic={s.italic}
            underline={s.underline}
            strikethrough={s.strikethrough}
            inverse={s.inverse}
            color={s.color}
            backgroundColor={s.bgColor}
          >
            {span.text}
          </Text>
        )
      })}
    </Text>
  )
})
