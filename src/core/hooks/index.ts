// src/core/hooks/index.ts
export { executeHooks } from "./executeHooks.js"
export { matchesRule, evaluateCondition } from "./matchers.js"
export { executeCommand, executeHttp, executePrompt, executeAgent } from "./executors.js"
export { createEmptyHookResult } from "./types.js"
export type {
  HookEvent,
  HookPayload,
  HookContext,
  HookResult,
  HookExecutorResult,
  HookExecutorDeps,
  SpawnResult,
  FetchResult,
} from "./types.js"
