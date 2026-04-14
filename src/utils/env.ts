import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

/**
 * Parse a .env file and resolve keys for the given mode.
 *
 * Format rules:
 *   KEY=value            — used in all modes
 *   KEY.dev=value        — used only in "dev" mode
 *   KEY.prod=value       — used only in "prod" mode
 *
 * Resolution order (later wins):
 *   1. Base KEY (if present)
 *   2. KEY.<mode> (if present)
 *
 * File search order (first found wins):
 *   1. Explicit envFilePath (if provided)
 *   2. .env in cwd
 *   3. ~/.itertron/.env
 */
export function resolveEnv(
  mode: "dev" | "prod",
  envFilePath?: string,
): Record<string, string> {
  const candidates = envFilePath
    ? [envFilePath]
    : [
        path.resolve(process.cwd(), ".env"),
        path.join(os.homedir(), ".itertron", ".env"),
      ]

  let raw: string | undefined
  for (const candidate of candidates) {
    try {
      raw = fs.readFileSync(candidate, "utf8")
      break
    } catch {
      // Try next candidate
    }
  }

  if (!raw) {
    return {}
  }

  // First pass: collect all raw key=value pairs (including dotted ones)
  const rawEntries = new Map<string, string>()

  for (const line of raw.split("\n")) {
    const trimmed = line.trim()

    // Skip blank lines and comments
    if (!trimmed || trimmed.startsWith("#")) continue

    const eqIdx = trimmed.indexOf("=")
    if (eqIdx === -1) continue

    const rawKey = trimmed.slice(0, eqIdx).trim()
    const rawValue = trimmed.slice(eqIdx + 1).trim()

    rawEntries.set(rawKey, unquote(rawValue))
  }

  // Second pass: resolve base and mode-specific keys
  const result: Record<string, string> = {}

  for (const [rawKey, value] of rawEntries) {
    const dotIdx = rawKey.lastIndexOf(".")
    if (dotIdx === -1) {
      // Base key — only set if not already overridden by a mode key
      if (!(rawKey in result)) {
        result[rawKey] = value
      }
    } else {
      const suffix = rawKey.slice(dotIdx + 1)
      const baseKey = rawKey.slice(0, dotIdx)

      if (suffix === mode) {
        // Mode-specific key — always wins over base
        result[baseKey] = value
      }
      // Keys for the other mode are ignored
    }
  }

  // Third pass: re-apply base keys that weren't overridden by mode keys
  // (needed because map iteration order may put base before mode keys)
  for (const [rawKey, value] of rawEntries) {
    if (rawKey.lastIndexOf(".") === -1 && !(rawKey in result)) {
      result[rawKey] = value
    }
  }

  // Fourth pass: apply model defaults for the active vendor
  applyModelDefaults(result)

  return result
}

function unquote(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1)
  }
  return value
}

// ---------------------------------------------------------------------------
// Per-vendor default models
// ---------------------------------------------------------------------------

type ModelTierDefaults = { DEFAULT: string; LARGE: string; MEDIUM: string; SMALL: string }

const VENDOR_MODEL_DEFAULTS: Record<string, ModelTierDefaults> = {
  anthropic: {
    DEFAULT: "claude-opus-4-6",
    LARGE:   "claude-opus-4-6",
    MEDIUM:  "claude-sonnet-4-6",
    SMALL:   "claude-haiku-4-5",
  },
  openai: {
    DEFAULT: "gpt-5.4",
    LARGE:   "gpt-5.4",
    MEDIUM:  "gpt-5.4-mini",
    SMALL:   "gpt-5.4-nano",
  },
  openrouter: {
    DEFAULT: "qwen/qwen3-coder:free",
    LARGE:   "nousresearch/hermes-3-llama-3.1-405b:free",
    MEDIUM:  "meta-llama/llama-3.3-70b-instruct:free",
    SMALL:   "google/gemma-4-31b-it:free",
  },
  gemini: {
    DEFAULT: "gemini-3.1-pro-preview",
    LARGE:   "gemini-3.1-pro-preview",
    MEDIUM:  "gemini-3-flash-preview",
    SMALL:   "gemini-3.1-flash-lite-preview",
  },
}

// Local model defaults depend on platform
function getLocalModelDefaults(): ModelTierDefaults & { BASE_URL: string } {
  const isMac = process.platform === "darwin"
  if (isMac) {
    return {
      DEFAULT: "local:mlx-community/Qwen3.5-4B-4bit",
      LARGE:   "local:mlx-community/Qwen3.5-4B-4bit",
      MEDIUM:  "local:mlx-community/Qwen3.5-4B-4bit",
      SMALL:   "local:mlx-community/Qwen3.5-4B-4bit",
      BASE_URL: "http://localhost:8080/v1",
    }
  }
  return {
    DEFAULT: "local:Qwen3.5-4B-Q4_0",
    LARGE:   "local:Qwen3.5-4B-Q4_0",
    MEDIUM:  "local:Qwen3.5-4B-Q4_0",
    SMALL:   "local:Qwen3.5-4B-Q4_0",
    BASE_URL: "http://localhost:8080/v1",
  }
}

/**
 * Apply default model env vars for the current vendor.
 * For local vendor, also sets LOCAL_BASE_URL and platform-aware model names.
 * For cloud vendors, fills in ITERTRON_{VENDOR}_MODEL_* when not explicitly set.
 */
export function applyModelDefaults(env: Record<string, string>): void {
  const vendor = env["LLM_VENDOR"]

  // Local vendor: platform-specific defaults + BASE_URL
  if (!vendor || vendor === "local") {
    const localDefaults = getLocalModelDefaults()

    if (!env["LOCAL_BASE_URL"]) {
      env["LOCAL_BASE_URL"] = localDefaults.BASE_URL
    }
    for (const tier of ["DEFAULT", "LARGE", "MEDIUM", "SMALL"] as const) {
      const key = `ITERTRON_LOCAL_MODEL_${tier}`
      if (!env[key]) env[key] = localDefaults[tier]
    }
    if (!env["LLM_VENDOR"]) {
      env["LLM_VENDOR"] = "local"
    }
    return
  }

  // Cloud vendors
  const defaults = VENDOR_MODEL_DEFAULTS[vendor]
  if (!defaults) return

  const vUpper = vendor.toUpperCase()
  for (const tier of ["DEFAULT", "LARGE", "MEDIUM", "SMALL"] as const) {
    const key = `ITERTRON_${vUpper}_MODEL_${tier}`
    if (!env[key]) env[key] = defaults[tier]
  }
}

/** @deprecated Use applyModelDefaults instead */
export const applyLocalModelDefaults = applyModelDefaults
