import { describe, it, expect } from 'vitest'
import stripAnsi from 'strip-ansi'
import { applyMarkdown, configureMarked, formatToken } from './markdown.js'
import { marked, type Token } from 'marked'

// Helper: get plain text from markdown rendering
function renderPlain(md: string): string {
  return stripAnsi(applyMarkdown(md, 'dark'))
}

describe('configureMarked', () => {
  it('disables strikethrough', () => {
    configureMarked()
    const tokens = marked.lexer('~hello~')
    const hasDel = tokens.some(t => t.type === 'del')
    expect(hasDel).toBe(false)
  })
})

describe('applyMarkdown', () => {
  it('renders plain text', () => {
    expect(renderPlain('hello world')).toBe('hello world')
  })

  it('renders headings', () => {
    const result = renderPlain('# Big Title')
    expect(result).toContain('Big Title')
  })

  it('renders bold text', () => {
    const result = renderPlain('hello **world**')
    expect(result).toContain('hello')
    expect(result).toContain('world')
  })

  it('renders inline code', () => {
    const result = renderPlain('run `npm test` now')
    expect(result).toContain('npm test')
  })

  it('renders code blocks', () => {
    const result = renderPlain('```\nconst x = 1\n```')
    expect(result).toContain('const x = 1')
  })

  it('renders unordered lists', () => {
    const result = renderPlain('- first\n- second')
    expect(result).toContain('- first')
    expect(result).toContain('- second')
  })

  it('renders ordered lists', () => {
    const result = renderPlain('1. first\n2. second')
    expect(result).toContain('1.')
    expect(result).toContain('first')
  })

  it('renders blockquotes', () => {
    const result = renderPlain('> hello world')
    expect(result).toContain('hello world')
  })

  it('renders horizontal rules', () => {
    const result = renderPlain('---')
    expect(result).toContain('---')
  })

  it('does not render strikethrough', () => {
    const result = renderPlain('approx ~100 items')
    expect(result).toContain('~100')
  })

  it('renders links as text', () => {
    const result = renderPlain('[click here](https://example.com)')
    expect(result).toContain('click here')
  })

  it('renders markdown tables as empty string', () => {
    const result = renderPlain('| A | B |\n|---|---|\n| 1 | 2 |')
    expect(result).toBe('')
  })
})

describe('formatToken', () => {
  it('renders escape tokens', () => {
    configureMarked()
    const token: Token = { type: 'escape', raw: '\\)', text: ')' } as Token
    const result = formatToken(token, 'dark')
    expect(result).toBe(')')
  })
})
