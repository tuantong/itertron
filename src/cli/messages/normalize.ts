import { randomUUID } from 'crypto'
import type { StreamMessage } from '../../providers/types.js'
import type { Message, AssistantMessage, UserMessage } from './messageTypes.js'
import { createSystemInformational } from './messageTypes.js'

/**
 * Converts StreamMessage[] (provider layer) to Message[] (CC-style rendering layer).
 * Content blocks are preserved nested — no flattening.
 */
export function normalizeMessages(msgs: StreamMessage[]): Message[] {
  const result: Message[] = []

  for (const msg of msgs) {
    switch (msg.role) {
      case 'assistant':
        result.push({
          type: 'assistant',
          uuid: randomUUID(),
          timestamp: new Date().toISOString(),
          message: { role: 'assistant', content: [...msg.content] },
        } satisfies AssistantMessage)
        break

      case 'user':
        result.push({
          type: 'user',
          uuid: randomUUID(),
          timestamp: new Date().toISOString(),
          message: { role: 'user', content: [...msg.content] },
        } satisfies UserMessage)
        break

      case 'system': {
        // Join text blocks into a single informational system message
        const text = msg.content
          .filter((b) => b.type === 'text')
          .map((b) => (b as { type: 'text'; text: string }).text)
          .join('\n')
        result.push(createSystemInformational(text))
        break
      }
    }
  }

  return result
}
