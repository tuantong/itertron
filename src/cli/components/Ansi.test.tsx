import { describe, it, expect } from 'vitest'
import { render } from 'ink-testing-library'
import React from 'react'
import chalk from 'chalk'
import { Ansi } from './Ansi.js'

describe('Ansi', () => {
  it('renders plain text unchanged', () => {
    const { lastFrame } = render(<Ansi>{'hello world'}</Ansi>)
    expect(lastFrame()).toContain('hello world')
  })

  it('renders empty string as null', () => {
    const { lastFrame } = render(<Ansi>{''}</Ansi>)
    expect(lastFrame()).toBe('')
  })

  it('renders bold text', () => {
    const input = chalk.bold('hello')
    const { lastFrame } = render(<Ansi>{input}</Ansi>)
    expect(lastFrame()).toContain('hello')
  })

  it('renders colored text', () => {
    const input = chalk.red('error')
    const { lastFrame } = render(<Ansi>{input}</Ansi>)
    expect(lastFrame()).toContain('error')
  })

  it('renders mixed styled and plain text', () => {
    const input = 'hello ' + chalk.bold('world') + ' foo'
    const { lastFrame } = render(<Ansi>{input}</Ansi>)
    expect(lastFrame()).toContain('hello')
    expect(lastFrame()).toContain('world')
    expect(lastFrame()).toContain('foo')
  })
})
