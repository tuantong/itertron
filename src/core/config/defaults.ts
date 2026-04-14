// src/core/config/defaults.ts
import type { ItertronConfig } from "./types.js"

export const CONFIG_DEFAULTS: ItertronConfig = {
  cwd: "",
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
  mcpServers: {},
  hooks: {},
  features: {},
}
