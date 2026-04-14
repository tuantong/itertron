import { describe, it, expect } from 'vitest'
import { render } from 'ink-testing-library'
import React from 'react'
import { MessageRow } from './MessageRow.js'
import { createAssistantMsg, createUserMsg, createSystemInformational } from '../messages/messageTypes.js'
import { buildMessageLookups } from '../messages/lookups.js'

const emptyLookups = buildMessageLookups([])

describe('MessageRow', () => {
  it('renders assistant text', () => {
    const msg = createAssistantMsg([{ type: 'text', text: 'hello world' }])
    const { lastFrame } = render(
      <MessageRow message={msg} lookups={emptyLookups} isStreaming={false} />,
    )
    expect(lastFrame()).toContain('hello world')
  })

  it('renders user text with prefix', () => {
    const msg = createUserMsg([{ type: 'text', text: 'my question' }])
    const { lastFrame } = render(
      <MessageRow message={msg} lookups={emptyLookups} isStreaming={false} />,
    )
    expect(lastFrame()).toContain('my question')
  })

  it('renders system informational', () => {
    const msg = createSystemInformational('system info')
    const { lastFrame } = render(
      <MessageRow message={msg} lookups={emptyLookups} isStreaming={false} />,
    )
    expect(lastFrame()).toContain('system info')
  })

  it('renders assistant with tool_use block', () => {
    const msg = createAssistantMsg([
      { type: 'tool_use', id: 'tu1', name: 'Bash', input: { command: 'ls' } },
    ])
    const { lastFrame } = render(
      <MessageRow message={msg} lookups={emptyLookups} isStreaming={false} />,
    )
    expect(lastFrame()).toContain('Bash')
  })

  it('renders multiple content blocks in one message', () => {
    const msg = createAssistantMsg([
      { type: 'text', text: 'before tool' },
      { type: 'tool_use', id: 'tu1', name: 'Read', input: { file_path: 'a.ts' } },
    ])
    const { lastFrame } = render(
      <MessageRow message={msg} lookups={emptyLookups} isStreaming={false} />,
    )
    expect(lastFrame()).toContain('before tool')
    expect(lastFrame()).toContain('Read')
  })

  it('renders tool_result inline under tool_use via lookups', () => {
    const assistant = createAssistantMsg([
      { type: 'tool_use', id: 'tu1', name: 'Bash', input: { command: 'echo hi' } },
    ])
    const user = createUserMsg([
      { type: 'tool_result', tool_use_id: 'tu1', content: 'hi' },
    ])
    const lookups = buildMessageLookups([assistant, user])
    const { lastFrame } = render(
      <MessageRow message={assistant} lookups={lookups} isStreaming={false} />,
    )
    // Result should be shown inline
    expect(lastFrame()).toContain('hi')
  })

  it('does not render UserMessage with only tool_result blocks', () => {
    const user = createUserMsg([
      { type: 'tool_result', tool_use_id: 'tu1', content: 'output' },
    ])
    const { lastFrame } = render(
      <MessageRow message={user} lookups={emptyLookups} isStreaming={false} />,
    )
    // Should be empty — results render under their tool_use
    expect(lastFrame()).toBe('')
  })
})
