import type { StreamMessage } from "../providers/types.js"
import { executeHooks } from "../core/hooks/executeHooks.js"
import type { HooksConfig } from "../core/state/AppState.js"
import type { HookContext, HookExecutorDeps, HookPayload } from "../core/hooks/types.js"

export interface StopHook {
  name: string
  execute(messages: StreamMessage[], lastAssistant: StreamMessage): Promise<StopHookResult>
}

export interface StopHookResult {
  preventContinuation?: boolean
  blockingErrors?: StreamMessage[]
}

interface StopHookAggregateResult {
  preventContinuation: boolean
  blockingErrors: StreamMessage[]
}

export async function executeStopHooks(
  hooks: StopHook[],
  messages: StreamMessage[],
  lastAssistant: StreamMessage,
): Promise<StopHookAggregateResult> {
  const result: StopHookAggregateResult = {
    preventContinuation: false,
    blockingErrors: [],
  }

  for (const hook of hooks) {
    try {
      const hookResult = await hook.execute(messages, lastAssistant)
      if (hookResult.preventContinuation) {
        result.preventContinuation = true
        return result
      }
      if (hookResult.blockingErrors?.length) {
        result.blockingErrors.push(...hookResult.blockingErrors)
      }
    } catch {
      // Stop hook failure — don't block completion
    }
  }

  return result
}

/**
 * Creates a StopHook that delegates to the general-purpose executeHooks()
 * engine for the "Stop" event. This bridges the query-loop StopHook interface
 * with the config-driven hook system.
 */
export function createConfigStopHook(
  config: HooksConfig,
  context: HookContext,
  deps: HookExecutorDeps,
): StopHook {
  return {
    name: "config-stop-hooks",
    async execute(
      messages: StreamMessage[],
      lastAssistant: StreamMessage,
    ): Promise<StopHookResult> {
      const payload: HookPayload = {
        event: "Stop",
        messages,
        lastAssistant,
      }

      const result = await executeHooks("Stop", config, payload, context, deps)

      return {
        preventContinuation: result.block === true ? true : undefined,
        blockingErrors: result.blockingErrors.length > 0 ? result.blockingErrors : undefined,
      }
    },
  }
}
