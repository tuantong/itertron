// src/core/config/types.ts

export interface ProviderConfig {
  anthropic: { apiKey: string }
  openai: { apiKey: string }
  openrouter: { apiKey: string }
  gemini: { apiKey: string }
  local: { baseURL: string }
}

export interface ModelConfig {
  default: string
  large: string
  medium: string
  small: string
}

export interface ItertronConfig {
  cwd: string
  vendor: "anthropic" | "openai" | "openrouter" | "gemini" | "local"
  provider: ProviderConfig
  model: ModelConfig
  permission: Record<string, string>
  visibility: Record<string, "full" | "compact" | "hidden">
  compaction: { threshold: number }
  tools: { eager: string[]; deferred: string[] }
  server: { port: number; hostname: string }
  instructions: string[]
  // CC-compatible fields (loaded from settings.json)
  mcpServers: Record<string, McpServerConfig>
  hooks: Record<string, unknown[]>
  features: Record<string, boolean>
}

export interface McpServerConfig {
  command?: string
  args?: string[]
  url?: string
  transport?: string
  env?: Record<string, string>
  headers?: Record<string, string>
}

export interface ResolveConfigOptions {
  mode?: "dev" | "prod"
  envFilePath?: string
  cwd?: string
}
