import type { StreamMessage, ContentBlock } from "../../providers/types.js"
import type { CoreQueryParams, QueryEvent } from "./types.js"
import type { Terminal, QueryState } from "../../query/types.js"
import { calculateTokenState } from "../../query/tokenBudget.js"
import {
  isMaxOutputTokensStop,
  shouldEscalateMaxTokens,
  buildMaxTokensRecoveryMessage,
  MAX_OUTPUT_TOKENS_RECOVERY_LIMIT,
  ESCALATED_MAX_TOKENS,
} from "../../query/errorRecovery.js"
import { shouldAutoCompact } from "../../query/compaction.js"
import { executeStopHooks } from "../../query/stopHooks.js"
import { isArmed, drainStagedCollapses } from "../context/collapse.js"
import { WARNING_BUFFER } from "../context/budgetTracker.js"
import { StreamingToolExecutor } from "../../query/streamingToolExecutor.js"

const DEFAULT_MAX_TURNS = 50

export async function* query(
  params: CoreQueryParams,
): AsyncGenerator<QueryEvent, Terminal> {
  const maxTurns = params.maxTurns ?? DEFAULT_MAX_TURNS
  const { deps } = params

  const state: QueryState = {
    messages: [...params.messages],
    turnCount: 0,
    recoveryCount: 0,
    hasAttemptedReactiveCompact: false,
    autoCompactTracking: {
      compacted: false,
      turnCounter: 0,
      consecutiveFailures: 0,
    },
    maxOutputTokensOverride: params.maxOutputTokensOverride,
    stopHookActive: false,
    lastStopReason: undefined,
    collapseState: params.collapseState,
  }

  while (true) {
    // ─── 1. COMPACTION CHECK ────────────────────────────────────────

    // 1a. Microcompact (truncate large tool_results)
    state.messages = deps.microcompact(state.messages)

    // 1b. Snip history (drop oldest messages beyond token budget)
    if (params.compactionDeps) {
      const snipTokenState = calculateTokenState(state.messages, params.model)
      const snipBudget = snipTokenState.contextWindow - WARNING_BUFFER
      const snipResult = deps.snipHistory(state.messages, snipBudget, params.compactionDeps)
      if (snipResult.snipped) {
        state.messages = snipResult.messages
      }
    }

    // 1c. Drain staged collapses if armed
    if (state.collapseState && isArmed(state.collapseState)) {
      const drainResult = drainStagedCollapses(state.collapseState, state.messages)
      if (drainResult.drained) {
        state.messages = drainResult.messages
        state.collapseState = drainResult.state
      }
    }

    // 1d. Auto-compact / blocking limit check
    const tokenState = calculateTokenState(state.messages, params.model)

    if (tokenState.isAtBlockingLimit) {
      if (!state.hasAttemptedReactiveCompact) {
        try {
          state.messages = await deps.autocompact(state.messages, params.model)
          state.hasAttemptedReactiveCompact = true
          state.transition = "reactive_compact_retry"
          continue
        } catch {
          // Compaction failed — surface error
        }
      }

      yield {
        type: "error",
        error: new Error("Context window full. Use /compact or start a new session."),
        recoverable: false,
      }
      return { reason: "blocking_limit", turnCount: state.turnCount }
    }

    // Auto-compact
    if (
      shouldAutoCompact(
        state.messages,
        params.model,
        state.autoCompactTracking.consecutiveFailures,
      )
    ) {
      try {
        state.messages = await deps.autocompact(state.messages, params.model)
        state.autoCompactTracking.compacted = true
        state.autoCompactTracking.consecutiveFailures = 0
      } catch {
        state.autoCompactTracking.consecutiveFailures++
      }
    }

    // ─── 2. SIGNAL START ────────────────────────────────────────────
    yield { type: "stream_request_start", turnCount: state.turnCount }

    // ─── 3. API CALL ────────────────────────────────────────────────
    const toolDefs = params.tools.definitions()
    // Only pass maxTokens when explicitly overridden (e.g. error-recovery escalation).
    // Otherwise let each provider use its own default for the model.
    const maxTokens = state.maxOutputTokensOverride

    let assistantText = ""
    const toolCalls: Array<{ id: string; name: string; args: Record<string, unknown> }> = []
    let stopReason = "end_turn"

    try {
      const stream = deps.callModel({
        model: params.model,
        system: params.systemPrompt,
        messages: state.messages,
        tools: toolDefs,
        ...(maxTokens !== undefined ? { maxTokens } : {}),
        ...(params.signal ? { signal: params.signal } : {}),
      })

      for await (const event of stream) {
        switch (event.type) {
          case "text-delta":
            assistantText += event.text
            yield { type: "text-delta", text: event.text }
            break
          case "thinking-delta":
            yield { type: "thinking-delta", text: event.text }
            break
          case "tool-call":
            toolCalls.push({ id: event.id, name: event.name, args: event.args })
            yield { type: "tool-call", id: event.id, name: event.name, args: event.args }
            break
          case "status":
            yield { type: "status", message: event.message }
            break
          case "usage":
            yield {
              type: "usage",
              input: event.input,
              output: event.output,
              cacheRead: event.cacheRead,
              cacheWrite: event.cacheWrite,
              model: params.model,
            }
            break
          case "done":
            stopReason = event.stopReason
            yield { type: "done", stopReason: event.stopReason }
            break
        }
      }
    } catch (error) {
      yield { type: "stream_request_end" }
      yield {
        type: "error",
        error: error instanceof Error ? error : new Error(String(error)),
        recoverable: false,
      }
      return { reason: "model_error", turnCount: state.turnCount, error }
    }

    state.lastStopReason = stopReason

    // ─── 4. BUILD ASSISTANT MESSAGE ─────────────────────────────────
    const assistantContent: ContentBlock[] = []
    if (assistantText) {
      assistantContent.push({ type: "text", text: assistantText })
    }
    for (const tc of toolCalls) {
      assistantContent.push({
        type: "tool_use",
        id: tc.id,
        name: tc.name,
        input: tc.args,
      })
    }
    const assistantMessage: StreamMessage = {
      role: "assistant",
      content: assistantContent,
    }

    yield { type: "stream_request_end" }
    yield { type: "message", message: assistantMessage }

    // ─── 5. MAX OUTPUT TOKENS RECOVERY ──────────────────────────────
    if (isMaxOutputTokensStop(stopReason) && toolCalls.length === 0) {
      if (shouldEscalateMaxTokens(state.maxOutputTokensOverride)) {
        state.maxOutputTokensOverride = ESCALATED_MAX_TOKENS
        state.messages = [...state.messages, assistantMessage]
        state.transition = "max_output_tokens_escalate"
        continue
      }

      if (state.recoveryCount < MAX_OUTPUT_TOKENS_RECOVERY_LIMIT) {
        state.recoveryCount++
        const recoveryMsg = buildMaxTokensRecoveryMessage()
        state.messages = [...state.messages, assistantMessage, recoveryMsg]
        state.transition = "max_output_tokens_recovery"
        continue
      }

      return { reason: "completed", turnCount: state.turnCount }
    }

    // ─── 6. NO TOOLS → STOP HOOKS → COMPLETE ───────────────────────
    if (toolCalls.length === 0) {
      if (params.stopHooks?.length) {
        const hookResult = await executeStopHooks(
          params.stopHooks,
          state.messages,
          assistantMessage,
        )
        if (hookResult.preventContinuation) {
          return { reason: "stop_hook_prevented", turnCount: state.turnCount }
        }
        if (hookResult.blockingErrors.length > 0) {
          state.messages = [
            ...state.messages,
            assistantMessage,
            ...hookResult.blockingErrors,
          ]
          state.stopHookActive = true
          state.transition = "stop_hook_blocking"
          continue
        }
      }

      return { reason: "completed", turnCount: state.turnCount }
    }

    // ─── 7. TOOL EXECUTION ──────────────────────────────────────────
    yield {
      type: "tool_execution_start",
      tools: toolCalls.map((tc) => ({ id: tc.id, name: tc.name })),
    }

    const toolCtx = {
      ...params.toolContext,
      state: params.state ?? params.toolContext?.state ?? { getState: () => ({} as any), setState: () => {} },
      sessionId: params.toolContext?.sessionId ?? "query-loop",
      directory: params.toolContext?.directory ?? process.cwd(),
      abortController: params.toolContext?.abortController ?? new AbortController(),
      tools: {
        get: (n: string) => params.tools.get(n),
        definitions: () => params.tools.definitions(),
        deferredNames: () => params.tools.deferredNames(),
      },
      toolRegistry: params.tools,
      permissions: params.permissions,
      messages: state.messages,
      readFileState: params.toolContext?.readFileState ?? new Map(),
      bus: params.bus ?? params.toolContext?.bus,
      db: params.toolContext?.db,
      storage: params.toolContext?.storage,
      thinkingConfig: params.thinkingConfig ?? params.toolContext?.thinkingConfig ?? { enabled: false },
      mainLoopModel: params.mainLoopModel ?? params.model ?? "unknown",
      modelConfig: params.modelConfig ?? params.toolContext?.modelConfig,
    } as any

    const executor = new StreamingToolExecutor(
      params.tools,
      toolCtx,
      params.permissions,
      params.bus,
    )

    for (const tc of toolCalls) {
      executor.addTool(tc)
    }
    executor.finalize()

    const toolResults: Array<{ toolUseId: string; content: string; isError?: boolean }> = []
    const toolResultMessages: StreamMessage[] = []
    for await (const update of executor.results()) {
      toolResultMessages.push(update.message)
      const resultBlock = update.message.content.find((b) => b.type === "tool_result")
      if (resultBlock && resultBlock.type === "tool_result") {
        toolResults.push({
          toolUseId: update.toolUseId,
          content: resultBlock.content,
          isError: resultBlock.is_error,
        })
      }
      if (update.newMessages?.length) {
        toolResultMessages.push(...update.newMessages)
      }
    }

    yield { type: "tool_execution_end", results: toolResults }

    // Yield tool result messages so they appear in store.messages
    // (required for subsequent queries to have valid conversation history)
    for (const trMsg of toolResultMessages) {
      yield { type: "message", message: trMsg }
    }

    // ─── 8. MAX TURNS CHECK ─────────────────────────────────────────
    if (state.turnCount >= maxTurns) {
      return { reason: "max_turns", turnCount: state.turnCount }
    }

    // ─── 9. CONTINUE ────────────────────────────────────────────────
    state.messages = [...state.messages, assistantMessage, ...toolResultMessages]
    state.turnCount++
    state.transition = "next_turn"
    state.autoCompactTracking.turnCounter++
  }
}
