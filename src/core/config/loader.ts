// src/core/config/loader.ts
import * as fs from "node:fs"
import * as path from "node:path"
import * as os from "node:os"
import { parse as parseJsonc } from "jsonc-parser"
import { CONFIG_DEFAULTS } from "./defaults.js"
import { collectSettingsFiles, mergeMcpServers, mergeHooks, mergePermissions, mergeFeatures } from "./ccCompat.js"
import type { ItertronConfig, ResolveConfigOptions } from "./types.js"

// ── JSONC helpers ───────────────────────────────────────────────────────────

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

// ── Deep merge ──────────────────────────────────────────────────────────────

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

// ── API key extraction ──────────────────────────────────────────────────────

function extractApiKeys(
  config: ItertronConfig,
  env: Record<string, string | undefined>,
): ItertronConfig {
  return {
    ...config,
    provider: {
      anthropic: {
        apiKey: env["ANTHROPIC_API_KEY"] ?? env["CLAUDE_API_KEY"] ?? config.provider.anthropic.apiKey,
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


// ── Main resolver ───────────────────────────────────────────────────────────

export function resolveConfig(options: ResolveConfigOptions = {}): ItertronConfig {
  const cwd = options.cwd ?? process.cwd()
  const homedir = os.homedir()

  // 1. Start from defaults
  let config: ItertronConfig = { ...CONFIG_DEFAULTS, cwd }

  // 2. ~/.itertron/config.jsonc (itertron global)
  const globalConfigPath = path.join(homedir, ".itertron", "config.jsonc")
  const globalConfig = loadJsoncFile(globalConfigPath)
  delete (globalConfig as Record<string, unknown>).provider
  config = deepMerge(config, globalConfig)

  // 3. Legacy path: ~/.config/itertron/itertron.jsonc
  const legacyConfigPath = path.join(homedir, ".config", "itertron", "itertron.jsonc")
  const legacyConfig = loadJsoncFile(legacyConfigPath)
  delete (legacyConfig as Record<string, unknown>).provider
  config = deepMerge(config, legacyConfig)

  // 4. ./itertron.jsonc (project-local)
  const localConfigPath = path.join(cwd, "itertron.jsonc")
  const localConfig = loadJsoncFile(localConfigPath)
  delete (localConfig as Record<string, unknown>).provider
  config = deepMerge(config, localConfig)

  // 5. CC + itertron settings.json files → MCP servers, hooks, permissions
  const settingsList = collectSettingsFiles(cwd, homedir)
  config.mcpServers = mergeMcpServers(settingsList) as typeof config.mcpServers
  config.hooks = mergeHooks(settingsList)
  config.permission = { ...config.permission, ...mergePermissions(settingsList) }
  config.features = { ...config.features, ...mergeFeatures(settingsList) }

  // 6. Process env vars (highest priority for API keys and vendor)
  const env = process.env as Record<string, string | undefined>
  const envVendor = env["LLM_VENDOR"] ?? env["ITERTRON_VENDOR"]
  if (envVendor) {
    config = { ...config, vendor: envVendor as ItertronConfig["vendor"] }
  }
  config = extractApiKeys(config, env)


  return config
}
