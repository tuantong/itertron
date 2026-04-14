import type React from 'react'

export interface ToolUIRenderer {
  userFacingName: string
  userFacingNameBgColor?: string
  getUserFacingName?(input?: Record<string, unknown>): string
  renderToolUse(input: Record<string, unknown>, options: { verbose: boolean }): React.ReactNode
  renderToolResult(content: string, options: { verbose: boolean }): React.ReactNode
}

import { bashToolUI } from './BashToolUI.js'
import { fileEditToolUI } from './FileEditToolUI.js'
import { fileWriteToolUI } from './FileWriteToolUI.js'
import { searchToolUI } from './SearchToolUI.js'
import { agentToolUI } from './AgentToolUI.js'

const toolUIRegistry: Record<string, ToolUIRenderer> = {
  Bash: bashToolUI,
  Edit: fileEditToolUI,
  Write: fileWriteToolUI,
  Glob: searchToolUI,
  Grep: searchToolUI,
  Agent: agentToolUI,
}

export function getToolUI(toolName: string): ToolUIRenderer | undefined {
  return toolUIRegistry[toolName]
}

export function getUserFacingToolName(name: string): string {
  const ui = toolUIRegistry[name]
  if (ui) return ui.userFacingName
  switch (name) {
    case 'Read': return 'Read'
    case 'Skill': return 'Skill'
    case 'TaskCreate': return 'Task'
    case 'TaskUpdate': return 'Task'
    case 'WebFetch': return 'Fetch'
    case 'WebSearch': return 'Search'
    default: return name
  }
}
