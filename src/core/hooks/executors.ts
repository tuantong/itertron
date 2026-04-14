import type { HookDefinition } from "../state/AppState.js"
import type { HookPayload, HookContext, HookExecutorDeps, HookExecutorResult } from "./types.js"

/**
 * Interpolates `{{key}}` placeholders in a template string using payload values.
 */
function interpolate(template: string, payload: HookPayload): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const val = payload[key]
    if (val === undefined || val === null) return ""
    if (typeof val === "string") return val
    return JSON.stringify(val)
  })
}

/**
 * Attempts to parse a JSON string into HookExecutorResult fields.
 * Returns empty fields if parsing fails (non-JSON is not an error).
 */
function parseJsonResponse(raw: string): Partial<HookExecutorResult> {
  try {
    const parsed = JSON.parse(raw)
    if (typeof parsed !== "object" || parsed === null) return {}
    return {
      block: typeof parsed.block === "boolean" ? parsed.block : undefined,
      modifiedInput: parsed.modifiedInput,
      modifiedOutput: parsed.modifiedOutput,
      message: typeof parsed.message === "string" ? parsed.message : undefined,
    }
  } catch {
    return {}
  }
}

export async function executeCommand(
  def: HookDefinition & { type: "command" },
  payload: HookPayload,
  context: HookContext,
  deps: HookExecutorDeps,
): Promise<HookExecutorResult> {
  const start = Date.now()

  if (context.runtime === "worker") {
    return {
      error: "command hooks not supported in worker runtime",
      durationMs: Date.now() - start,
    }
  }

  try {
    const result = await deps.spawn(def.command, def.timeout)
    const durationMs = Date.now() - start

    if (result.exitCode !== 0) {
      return {
        error: `Command failed with exit code ${result.exitCode}: ${result.stderr}`,
        durationMs,
      }
    }

    return {
      ...parseJsonResponse(result.stdout.trim()),
      durationMs,
    }
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - start,
    }
  }
}

export async function executeHttp(
  def: HookDefinition & { type: "http" },
  payload: HookPayload,
  _context: HookContext,
  deps: HookExecutorDeps,
): Promise<HookExecutorResult> {
  const start = Date.now()

  try {
    const response = await deps.fetch(def.url, {
      method: def.method ?? "POST",
      headers: {
        "Content-Type": "application/json",
        ...(def.headers ?? {}),
      },
      body: JSON.stringify(payload),
    })
    const durationMs = Date.now() - start

    if (!response.ok) {
      return {
        error: `HTTP hook returned status ${response.status}`,
        durationMs,
      }
    }

    const json = await response.json()
    const jsonStr = JSON.stringify(json)
    return {
      ...parseJsonResponse(jsonStr),
      durationMs,
    }
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - start,
    }
  }
}

export async function executePrompt(
  def: HookDefinition & { type: "prompt" },
  payload: HookPayload,
  _context: HookContext,
  deps: HookExecutorDeps,
): Promise<HookExecutorResult> {
  const start = Date.now()

  try {
    const prompt = interpolate(def.prompt, payload)
    const response = await deps.callModel(prompt, def.model)
    const durationMs = Date.now() - start

    return {
      ...parseJsonResponse(response.trim()),
      durationMs,
    }
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - start,
    }
  }
}

export async function executeAgent(
  def: HookDefinition & { type: "agent" },
  payload: HookPayload,
  _context: HookContext,
  deps: HookExecutorDeps,
): Promise<HookExecutorResult> {
  const start = Date.now()

  try {
    const prompt = interpolate(def.prompt, payload)
    const response = await deps.runAgent(def.agent, prompt)
    const durationMs = Date.now() - start

    return {
      ...parseJsonResponse(response.result.trim()),
      durationMs,
    }
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - start,
    }
  }
}
