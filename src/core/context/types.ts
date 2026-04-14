// src/core/context/types.ts
import type { StreamMessage } from "../../providers/types.js"

/** CC-aligned token budget tracker with delta history for diminishing returns. */
export interface BudgetTracker {
  contextWindow: number
  estimatedTokens: number
  isAtBlockingLimit: boolean       // tokens > contextWindow - 3K
  isAtWarningLimit: boolean        // tokens > contextWindow - 20K
  shouldAutoCompact: boolean       // tokens > contextWindow - 13K
  recentDeltas: number[]
  consecutiveLowDeltas: number
  shouldStopForDiminishingReturns: boolean  // 3+ consecutive < 500 deltas
}

/** A single staged collapse: an LLM-generated summary replacing N messages. */
export interface StagedCollapse {
  id: string
  summary: string
  replacedMessageCount: number
  estimatedTokensSaved: number
}

/** Tracks the armed trigger and pending staged collapses. */
export interface CollapseState {
  armedTrigger: boolean
  staged: StagedCollapse[]
  collapseIdCounter: number
}

/** Dependency injection for compaction operations (no direct I/O). */
export interface CompactionDeps {
  estimateTokens: (text: string) => number
  getContextWindow: (model: string) => number
  summarize: (messages: StreamMessage[]) => Promise<string>
}

/** A discovered instruction file (CLAUDE.md, IDENTITY.md, AGENTS.md). */
export interface InstructionFile {
  path: string
  content: string
  filename: string
  source: "global" | "project" | "parent"
}

/** DI for filesystem operations in instruction discovery. */
export interface InstructionDiscoveryFs {
  readFile: (path: string) => Promise<string>
  exists: (path: string) => Promise<boolean>
}
