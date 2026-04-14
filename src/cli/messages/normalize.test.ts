import { describe, it, expect } from 'vitest'
import { normalizeMessages } from './normalize.js'
import type { StreamMessage } from '../../providers/types.js'
import type { AssistantMessage, UserMessage, SystemMessage } from './messageTypes.js'

describe('normalizeMessages', () => {
  it('returns empty array for empty input', () => {
    expect(normalizeMessages([])).toEqual([])
  })

  it('converts assistant StreamMessage to AssistantMessage', () => {
    const msgs: StreamMessage[] = [{
      role: 'assistant',
      content: [{ type: 'text', text: 'hello' }],
    }]
    const result = normalizeMessages(msgs)
    expect(result).toHaveLength(1)
    expect(result[0].type).toBe('assistant')
    const am = result[0] as AssistantMessage
    expect(am.message.role).toBe('assistant')
    expect(am.message.content).toEqual([{ type: 'text', text: 'hello' }])
  })

  it('converts user StreamMessage to UserMessage', () => {
    const msgs: StreamMessage[] = [{
      role: 'user',
      content: [{ type: 'text', text: 'hi' }],
    }]
    const result = normalizeMessages(msgs)
    expect(result).toHaveLength(1)
    expect(result[0].type).toBe('user')
  })

  it('converts system StreamMessage to SystemMessage informational', () => {
    const msgs: StreamMessage[] = [{
      role: 'system',
      content: [{ type: 'text', text: 'system info' }],
    }]
    const result = normalizeMessages(msgs)
    expect(result).toHaveLength(1)
    expect(result[0].type).toBe('system')
    const sm = result[0] as SystemMessage
    expect(sm.subtype).toBe('informational')
  })

  it('preserves all content blocks nested in AssistantMessage', () => {
    const msgs: StreamMessage[] = [{
      role: 'assistant',
      content: [
        { type: 'text', text: 'thinking...' },
        { type: 'tool_use', id: 'tu1', name: 'Bash', input: { command: 'ls' } },
        { type: 'text', text: 'done' },
      ],
    }]
    const result = normalizeMessages(msgs)
    expect(result).toHaveLength(1)
    const am = result[0] as AssistantMessage
    expect(am.message.content).toHaveLength(3)
    expect(am.message.content[0].type).toBe('text')
    expect(am.message.content[1].type).toBe('tool_use')
    expect(am.message.content[2].type).toBe('text')
  })

  it('preserves tool_result blocks in UserMessage', () => {
    const msgs: StreamMessage[] = [{
      role: 'user',
      content: [
        { type: 'tool_result', tool_use_id: 'tu1', content: 'output', is_error: false },
      ],
    }]
    const result = normalizeMessages(msgs)
    expect(result).toHaveLength(1)
    const um = result[0] as UserMessage
    expect(um.message.content[0].type).toBe('tool_result')
  })

  it('converts multiple StreamMessages in sequence', () => {
    const msgs: StreamMessage[] = [
      { role: 'user', content: [{ type: 'text', text: 'question' }] },
      { role: 'assistant', content: [{ type: 'text', text: 'answer' }] },
    ]
    const result = normalizeMessages(msgs)
    expect(result).toHaveLength(2)
    expect(result[0].type).toBe('user')
    expect(result[1].type).toBe('assistant')
  })

  it('handles empty content arrays', () => {
    const msgs: StreamMessage[] = [{ role: 'assistant', content: [] }]
    const result = normalizeMessages(msgs)
    expect(result).toHaveLength(1)
    const am = result[0] as AssistantMessage
    expect(am.message.content).toEqual([])
  })
})
