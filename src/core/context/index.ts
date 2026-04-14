export type {
  BudgetTracker,
  CollapseState,
  StagedCollapse,
  CompactionDeps,
  InstructionFile,
  InstructionDiscoveryFs,
} from "./types.js"

export {
  createBudgetTracker,
  updateBudgetTracker,
  BLOCKING_LIMIT_BUFFER,
  WARNING_BUFFER,
  AUTOCOMPACT_BUFFER,
  DIMINISHING_DELTA_THRESHOLD,
  DIMINISHING_CONSECUTIVE_THRESHOLD,
} from "./budgetTracker.js"

export { snipHistory } from "./snipHistory.js"
export type { SnipResult } from "./snipHistory.js"

export {
  createCollapseState,
  armCollapse,
  isArmed,
  stageCollapse,
  drainStagedCollapses,
} from "./collapse.js"
export type { DrainResult } from "./collapse.js"

export { discoverInstructionFiles } from "./discoverInstructions.js"
export type { DiscoverOptions } from "./discoverInstructions.js"
