import { describe, it, expect } from 'vitest'
import {
  createAssistantMsg,
  createUserMsg,
  createSystemInformational,
  createSystemApiError,
  createSystemApiMetrics,
  createSystemTurnDuration,
  createSystemCompactBoundary,
  createSystemMemorySaved,
  createSystemLocalCommand,
  createProgressMsg,
  type Message,
  type AssistantMessage,
  type UserMessage,
  type SystemMessage,
  type ProgressMessage,
} from './messageTypes.js'

describe('message factories', () => {
  it('creates AssistantMessage with content blocks', () => {
    const msg = createAssistantMsg([{ type: 'text', text: 'hello' }])
    expect(msg.type).toBe('assistant')
    expect(msg.message.role).toBe('assistant')
    expect(msg.message.content).toHaveLength(1)
    expect(msg.message.content[0]).toEqual({ type: 'text', text: 'hello' })
    expect(msg.uuid).toBeTruthy()
    expect(msg.timestamp).toBeTruthy()
  })

  it('creates UserMessage with tool_result', () => {
    const msg = createUserMsg([
      { type: 'tool_result', tool_use_id: 'tu1', content: 'result', is_error: false },
    ])
    expect(msg.type).toBe('user')
    expect(msg.message.role).toBe('user')
    expect(msg.message.content[0].type).toBe('tool_result')
  })

  it('creates SystemInformationalMessage', () => {
    const msg = createSystemInformational('info text')
    expect(msg.type).toBe('system')
    expect(msg.subtype).toBe('informational')
    expect(msg.content).toBe('info text')
  })

  it('creates SystemApiError', () => {
    const err = new Error('rate limited')
    const msg = createSystemApiError(err, 5000, 1, 3)
    expect(msg.type).toBe('system')
    expect(msg.subtype).toBe('api_error')
    expect(msg.error).toBe(err)
    expect(msg.retryInMs).toBe(5000)
  })

  it('creates SystemApiMetrics', () => {
    const msg = createSystemApiMetrics({ ttftMs: 200, otps: 50, turnDurationMs: 3000 })
    expect(msg.subtype).toBe('api_metrics')
    expect(msg.ttftMs).toBe(200)
  })

  it('creates SystemTurnDuration', () => {
    const msg = createSystemTurnDuration(5000)
    expect(msg.subtype).toBe('turn_duration')
    expect(msg.durationMs).toBe(5000)
  })

  it('creates SystemCompactBoundary', () => {
    const msg = createSystemCompactBoundary()
    expect(msg.subtype).toBe('compact_boundary')
  })

  it('creates SystemMemorySaved', () => {
    const msg = createSystemMemorySaved(['path/a.md'])
    expect(msg.subtype).toBe('memory_saved')
    expect(msg.writtenPaths).toEqual(['path/a.md'])
  })

  it('creates SystemLocalCommand', () => {
    const msg = createSystemLocalCommand('/help')
    expect(msg.subtype).toBe('local_command')
    expect(msg.content).toBe('/help')
  })

  it('creates ProgressMessage', () => {
    const msg = createProgressMsg('tu1', { percent: 50 })
    expect(msg.type).toBe('progress')
    expect(msg.toolUseID).toBe('tu1')
    expect(msg.data).toEqual({ percent: 50 })
  })
})
