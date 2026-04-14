import * as fs from "node:fs"
import * as path from "node:path"
import * as os from "node:os"
import { parse as parseJsonc } from "jsonc-parser"
import { resolveEnv } from "./utils/env.js"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ItertronConfig {
  cwd: string
  vendor: "anthropic" | "openai" | "openrouter" | "gemini" | "local"
  provider: {
    anthropic: { apiKey: string }
    openai: { apiKey: string }
    openrouter: { apiKey: string }
    gemini: { apiKey: string }
    local: { baseURL: string }
  }
  model: {
    default: string
    large: string
    medium: string
    small: string
  }
  permission: Record<string, string>
  visibility: Record<string, "full" | "compact" | "hidden">
  compaction: { threshold: number }
  tools: { eager: string[]; deferred: string[] }
  server: { port: number; hostname: string }
  instructions: string[]
  // Memory
  autoMemoryEnabled: boolean
  autoDreamEnabled: boolean
  dreamMinHours: number
  dreamMinSessions: number
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULTS: ItertronConfig = {
  cwd: process.cwd(),
  vendor: "anthropic",
  provider: {
    anthropic: { apiKey: "" },
    openai: { apiKey: "" },
    openrouter: { apiKey: "" },
    gemini: { apiKey: "" },
    local: { baseURL: "" },
  },
  model: {
    default: "",
    large: "",
    medium: "",
    small: "",
  },
  permission: {},
  visibility: {},
  compaction: { threshold: 187_000 },
  tools: { eager: [], deferred: [] },
  server: { port: 3000, hostname: "localhost" },
  instructions: [],
  autoMemoryEnabled: true,
  autoDreamEnabled: false,
  dreamMinHours: 24,
  dreamMinSessions: 5,
}

// ---------------------------------------------------------------------------
// JSONC helpers
// ---------------------------------------------------------------------------

function loadJsoncFile(filePath: string): Partial<ItertronConfig> {
  try {
    const raw = fs.readFileSync(filePath, "utf8")
    const errors: import("jsonc-parser").ParseError[] = []
    const parsed = parseJsonc(raw, errors) as Partial<ItertronConfig>
    if (errors.length > 0) {
      console.warn(`[itertron] JSONC parse warnings in ${filePath}`)
    }
    return parsed ?? {}
  } catch {
    return {}
  }
}

// ---------------------------------------------------------------------------
// Deep merge (plain objects only, arrays replaced not merged)
// ---------------------------------------------------------------------------

function deepMerge<T>(base: T, override: Partial<T>): T {
  const result = { ...base } as Record<string, unknown>
  for (const [key, val] of Object.entries(override as Record<string, unknown>)) {
    if (
      val !== null &&
      typeof val === "object" &&
      !Array.isArray(val) &&
      typeof result[key] === "object" &&
      result[key] !== null &&
      !Array.isArray(result[key])
    ) {
      result[key] = deepMerge(
        result[key] as Record<string, unknown>,
        val as Record<string, unknown>,
      )
    } else if (val !== undefined) {
      result[key] = val
    }
  }
  return result as T
}

// ---------------------------------------------------------------------------
// API key extraction from env vars — never from JSONC
// ---------------------------------------------------------------------------

function extractApiKeys(
  config: ItertronConfig,
  env: Record<string, string | undefined>,
): ItertronConfig {
  return {
    ...config,
    provider: {
      anthropic: {
        apiKey:
          env["ANTHROPIC_API_KEY"] ??
          env["CLAUDE_API_KEY"] ??
          config.provider.anthropic.apiKey,
      },
      openai: {
        apiKey: env["OPENAI_API_KEY"] ?? config.provider.openai.apiKey,
      },
      openrouter: {
        apiKey: env["OPENROUTER_API_KEY"] ?? config.provider.openrouter.apiKey,
      },
      gemini: {
        apiKey: env["GEMINI_API_KEY"] ?? env["GOOGLE_API_KEY"] ?? config.provider.gemini.apiKey,
      },
      local: {
        baseURL: env["LOCAL_BASE_URL"] ?? config.provider.local.baseURL,
      },
    },
  }
}

// ---------------------------------------------------------------------------
// Main resolver
// ---------------------------------------------------------------------------

export interface ResolveConfigOptions {
  /** "dev" | "prod" — used to resolve .env mode keys. Default: "dev" */
  mode?: "dev" | "prod"
  /** Override path to .env */
  envFilePath?: string
  /** Override working directory */
  cwd?: string
}

export function resolveConfig(options: ResolveConfigOptions = {}): ItertronConfig {
  const mode = options.mode ?? "dev"
  const cwd = options.cwd ?? process.cwd()

  // 1. Start from defaults
  let config: ItertronConfig = { ...DEFAULTS, cwd }

  // 2. ~/.config/itertron/itertron.jsonc
  const globalConfigPath = path.join(
    os.homedir(),
    ".config",
    "itertron",
    "itertron.jsonc",
  )
  const globalConfig = loadJsoncFile(globalConfigPath)
  // Strip API keys from JSONC — they are ignored
  delete (globalConfig as Record<string, unknown>).provider
  config = deepMerge(config, globalConfig)

  // 3. ./itertron.jsonc (relative to cwd)
  const localConfigPath = path.join(cwd, "itertron.jsonc")
  const localConfig = loadJsoncFile(localConfigPath)
  delete (localConfig as Record<string, unknown>).provider
  config = deepMerge(config, localConfig)

  // 4. .env
  const envUnified = resolveEnv(mode, options.envFilePath)

  // Map well-known .env keys into config shape
  // Resolve vendor first — models are read from ITERTRON_{VENDOR}_MODEL_{TIER}
  const vendor = (envUnified["LLM_VENDOR"] ?? envUnified["ITERTRON_VENDOR"] ?? config.vendor) as ItertronConfig["vendor"]
  config = { ...config, vendor }

  // Read models from env: ITERTRON_{VENDOR}_MODEL_{TIER}
  // Platform-aware defaults are now handled in env.ts
  const vUpper = vendor.toUpperCase()
  for (const tier of ["DEFAULT", "LARGE", "MEDIUM", "SMALL"] as const) {
    const key = tier.toLowerCase() as keyof ItertronConfig["model"]
    const val = envUnified[`ITERTRON_${vUpper}_MODEL_${tier}`]
    if (val) {
      config = { ...config, model: { ...config.model, [key]: val } }
    }
  }

  if (envUnified["ITERTRON_PORT"]) {
    const port = parseInt(envUnified["ITERTRON_PORT"], 10)
    if (!isNaN(port)) config = { ...config, server: { ...config.server, port } }
  }
  if (envUnified["ITERTRON_HOSTNAME"]) {
    config = { ...config, server: { ...config.server, hostname: envUnified["ITERTRON_HOSTNAME"] } }
  }

  // 5. Process env vars (highest priority for API keys + overrides)
  const processEnv = { ...envUnified, ...process.env }
  config = extractApiKeys(config, processEnv)

  return config
}

// ── Bridge: re-export from core/config for gradual migration ────────────
// New code should import from "core/config/loader.js" directly.
// This re-export keeps existing imports working.
export { resolveConfig as resolveConfigV2 } from "./core/config/loader.js"
