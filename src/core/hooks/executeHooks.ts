import type { HooksConfig, HookDefinition } from "../state/AppState.js"
import type {
  HookEvent,
  HookPayload,
  HookContext,
  HookExecutorDeps,
  HookResult,
  HookExecutorResult,
} from "./types.js"
import { matchesRule } from "./matchers.js"
import { executeCommand, executeHttp, executePrompt, executeAgent } from "./executors.js"

/**
 * Dispatches a single hook definition to the appropriate executor.
 */
async function dispatchHook(
  def: HookDefinition,
  payload: HookPayload,
  context: HookContext,
  deps: HookExecutorDeps,
): Promise<HookExecutorResult> {
  switch (def.type) {
    case "command":
      return executeCommand(def as HookDefinition & { type: "command" }, payload, context, deps)
    case "http":
      return executeHttp(def as HookDefinition & { type: "http" }, payload, context, deps)
    case "prompt":
      return executePrompt(def as HookDefinition & { type: "prompt" }, payload, context, deps)
    case "agent":
      return executeAgent(def as HookDefinition & { type: "agent" }, payload, context, deps)
  }
}

/**
 * Merges a single executor result into the aggregate HookResult.
 * Scalar fields use last-write-wins. `blockingErrors` are appended.
 */
function mergeResult(aggregate: HookResult, single: HookExecutorResult): void {
  if (single.block !== undefined) aggregate.block = single.block
  if (single.modifiedInput !== undefined) aggregate.modifiedInput = single.modifiedInput
  if (single.modifiedOutput !== undefined) aggregate.modifiedOutput = single.modifiedOutput
  if (single.message !== undefined) aggregate.message = single.message
}

/**
 * Executes all matching hooks for a given event.
 *
 * 1. Finds rules matching the event + payload (via matcher and if condition)
 * 2. Runs each hook definition through the appropriate executor
 * 3. Aggregates results (short-circuits on block=true)
 * 4. Logs each execution to the hook_log table
 */
export async function executeHooks(
  event: HookEvent,
  config: HooksConfig,
  payload: HookPayload,
  context: HookContext,
  deps: HookExecutorDeps,
): Promise<HookResult> {
  const result: HookResult = {
    block: undefined,
    modifiedInput: undefined,
    modifiedOutput: undefined,
    preventContinuation: undefined,
    message: undefined,
    blockingErrors: [],
  }

  const rules = config[event]
  if (!rules || rules.length === 0) return result

  for (const rule of rules) {
    if (!matchesRule(rule, payload)) continue

    for (const hookDef of rule.hooks) {
      const execResult = await dispatchHook(hookDef, payload, context, deps)

      // Log every execution
      await deps.log({
        sessionId: context.sessionId,
        event,
        hookType: hookDef.type,
        matcher: rule.matcher,
        resultJson: JSON.stringify(execResult),
        durationMs: execResult.durationMs,
      }).catch(() => {
        // Logging failure should not break hook execution
      })

      // Skip errored hooks (continue to next)
      if (execResult.error) continue

      mergeResult(result, execResult)

      // Short-circuit on block
      if (result.block === true) return result
    }
  }

  return result
}
