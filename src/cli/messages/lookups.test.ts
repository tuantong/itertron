import { describe, it, expect } from 'vitest'
import { buildMessageLookups } from './lookups.js'
import { createAssistantMsg, createUserMsg, createProgressMsg } from './messageTypes.js'
import type { Message } from './messageTypes.js'

describe('buildMessageLookups', () => {
  it('maps tool_use id to parent AssistantMessage', () => {
    const assistant = createAssistantMsg([
      { type: 'tool_use', id: 'tu1', name: 'Bash', input: { command: 'ls' } },
    ])
    const lookups = buildMessageLookups([assistant])
    expect(lookups.toolUseByToolUseID.get('tu1')).toBe(assistant)
  })

  it('maps tool_result to parent UserMessage', () => {
    const user = createUserMsg([
      { type: 'tool_result', tool_use_id: 'tu1', content: 'output' },
    ])
    const lookups = buildMessageLookups([user])
    expect(lookups.toolResultByToolUseID.get('tu1')).toBe(user)
  })

  it('groups progress messages by toolUseID', () => {
    const p1 = createProgressMsg('tu1', { step: 1 })
    const p2 = createProgressMsg('tu1', { step: 2 })
    const p3 = createProgressMsg('tu2', { step: 1 })
    const lookups = buildMessageLookups([p1, p2, p3])
    expect(lookups.progressByToolUseID.get('tu1')).toEqual([p1, p2])
    expect(lookups.progressByToolUseID.get('tu2')).toEqual([p3])
  })

  it('returns empty maps for empty array', () => {
    const lookups = buildMessageLookups([])
    expect(lookups.toolUseByToolUseID.size).toBe(0)
    expect(lookups.toolResultByToolUseID.size).toBe(0)
    expect(lookups.progressByToolUseID.size).toBe(0)
  })

  it('handles multiple tool_use blocks in one message', () => {
    const assistant = createAssistantMsg([
      { type: 'tool_use', id: 'tu1', name: 'Bash', input: {} },
      { type: 'tool_use', id: 'tu2', name: 'Read', input: {} },
    ])
    const lookups = buildMessageLookups([assistant])
    expect(lookups.toolUseByToolUseID.get('tu1')).toBe(assistant)
    expect(lookups.toolUseByToolUseID.get('tu2')).toBe(assistant)
  })

  it('returns undefined for missing tool results', () => {
    const assistant = createAssistantMsg([
      { type: 'tool_use', id: 'tu1', name: 'Bash', input: {} },
    ])
    const lookups = buildMessageLookups([assistant])
    expect(lookups.toolResultByToolUseID.get('tu1')).toBeUndefined()
  })
})
