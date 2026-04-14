import type {
  Message,
  AssistantMessage,
  UserMessage,
  ProgressMessage,
} from './messageTypes.js'

export interface MessageLookups {
  toolUseByToolUseID: Map<string, AssistantMessage>
  toolResultByToolUseID: Map<string, UserMessage>
  progressByToolUseID: Map<string, ProgressMessage[]>
}

export function buildMessageLookups(messages: Message[]): MessageLookups {
  const toolUseByToolUseID = new Map<string, AssistantMessage>()
  const toolResultByToolUseID = new Map<string, UserMessage>()
  const progressByToolUseID = new Map<string, ProgressMessage[]>()

  for (const msg of messages) {
    switch (msg.type) {
      case 'assistant':
        for (const block of msg.message.content) {
          if (block.type === 'tool_use') {
            toolUseByToolUseID.set(block.id, msg)
          }
        }
        break
      case 'user':
        for (const block of msg.message.content) {
          if (block.type === 'tool_result') {
            toolResultByToolUseID.set(block.tool_use_id, msg)
          }
        }
        break
      case 'progress': {
        const existing = progressByToolUseID.get(msg.toolUseID)
        if (existing) {
          existing.push(msg)
        } else {
          progressByToolUseID.set(msg.toolUseID, [msg])
        }
        break
      }
    }
  }

  return { toolUseByToolUseID, toolResultByToolUseID, progressByToolUseID }
}
