import type { StreamMessage } from "../../providers/types.js"
import type { CollapseState, StagedCollapse, CompactionDeps } from "./types.js"

export function createCollapseState(): CollapseState {
  return { armedTrigger: false, staged: [], collapseIdCounter: 0 }
}

export function armCollapse(state: CollapseState): CollapseState {
  if (state.armedTrigger) return state
  return { ...state, armedTrigger: true }
}

export function isArmed(state: CollapseState): boolean {
  return state.armedTrigger
}

export async function stageCollapse(
  state: CollapseState,
  messages: StreamMessage[],
  startIdx: number,
  endIdx: number,
  deps: CompactionDeps,
): Promise<{ state: CollapseState }> {
  const slice = messages.slice(startIdx, endIdx)
  const summary = await deps.summarize(slice)

  const tokensInOriginal = slice.reduce((sum, m) => {
    const text = m.content
      .map((b) => {
        if (b.type === "text") return b.text
        if (b.type === "tool_use") return JSON.stringify(b.input)
        if (b.type === "tool_result") return b.content
        return ""
      })
      .join("\n")
    return sum + deps.estimateTokens(text)
  }, 0)

  const summaryTokens = deps.estimateTokens(summary)
  const nextId = state.collapseIdCounter + 1

  const collapse: StagedCollapse = {
    id: `collapse-${nextId}`,
    summary,
    replacedMessageCount: endIdx - startIdx,
    estimatedTokensSaved: Math.max(0, tokensInOriginal - summaryTokens),
  }

  return {
    state: {
      ...state,
      staged: [...state.staged, collapse],
      collapseIdCounter: nextId,
    },
  }
}

export interface DrainResult {
  messages: StreamMessage[]
  state: CollapseState
  drained: boolean
}

export function drainStagedCollapses(
  state: CollapseState,
  messages: StreamMessage[],
): DrainResult {
  if (state.staged.length === 0) {
    return { messages, state: { ...state, armedTrigger: false }, drained: false }
  }

  const totalReplaced = state.staged.reduce(
    (sum, c) => sum + c.replacedMessageCount, 0,
  )

  const summaryMessages: StreamMessage[] = state.staged.map((collapse) => ({
    role: "user" as const,
    content: [{
      type: "text" as const,
      text: `[Context collapsed (${collapse.id}): ${collapse.summary}]`,
    }],
  }))

  const tail = messages.slice(totalReplaced)

  return {
    messages: [...summaryMessages, ...tail],
    state: { ...state, armedTrigger: false, staged: [] },
    drained: true,
  }
}
