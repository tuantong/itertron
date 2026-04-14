// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SettingSource = "jsonc" | "state" | "env" | "display"

export type SettingType = "boolean" | "string" | "number" | "enum" | "action"

export interface SettingDef {
  id: string
  label: string
  description: string
  type: SettingType
  source: SettingSource
  /** JSONC path for source === "jsonc" */
  jsoncPath?: string[]
  /** AppState key for source === "state" */
  stateKey?: string
  /** Env var key for source === "env". String or function of (state) for dynamic keys. */
  envKey?: string | ((state: any) => string)
  /** Enum options */
  options?: readonly string[]
  /** Format value for display */
  format?: (value: unknown) => string
  /** Whether this is read-only in the TUI (display-only) */
  readOnly?: boolean
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

const VENDORS: readonly string[] = ["anthropic", "openai", "openrouter", "gemini", "local"]

export const SETTINGS: SettingDef[] = [
  // ── Vendor & Model ────────────────────────────────────────────────────────
  {
    id: "vendor",
    label: "LLM Vendor",
    description: "Active LLM vendor",
    type: "enum",
    source: "env",
    stateKey: "vendor",
    envKey: "LLM_VENDOR",
    options: VENDORS,
  },
  {
    id: "model.default",
    label: "Default Model",
    description: "Default model for the main loop",
    type: "string",
    source: "env",
    stateKey: "mainLoopModel",
    envKey: (state: any) => `ITERTRON_${String(state?.vendor ?? "anthropic").toUpperCase()}_MODEL_DEFAULT`,
  },
  {
    id: "model.large",
    label: "Large Model",
    description: "Model for large/complex tasks",
    type: "string",
    source: "env",
    stateKey: "modelConfig.large",
    envKey: (state: any) => `ITERTRON_${String(state?.vendor ?? "anthropic").toUpperCase()}_MODEL_LARGE`,
  },
  {
    id: "model.medium",
    label: "Medium Model",
    description: "Model for side-queries (memory, relevance)",
    type: "string",
    source: "env",
    stateKey: "modelConfig.medium",
    envKey: (state: any) => `ITERTRON_${String(state?.vendor ?? "anthropic").toUpperCase()}_MODEL_MEDIUM`,
  },
  {
    id: "model.small",
    label: "Small Model",
    description: "Model for lightweight tasks",
    type: "string",
    source: "env",
    stateKey: "modelConfig.small",
    envKey: (state: any) => `ITERTRON_${String(state?.vendor ?? "anthropic").toUpperCase()}_MODEL_SMALL`,
  },

  // ── Local Model Download ──────────────────────────────────────────────────
  {
    id: "local.download",
    label: "Download Local Model",
    description: "Download a new local model (MLX/GGUF)",
    type: "action",
    source: "display",
    format: () => "Press Enter to download →",
  },

  // ── API Keys ──────────────────────────────────────────────────────────────
  {
    id: "keys.anthropic",
    label: "Anthropic API Key",
    description: "API key for Anthropic/Claude",
    type: "string",
    source: "env",
    envKey: "ANTHROPIC_API_KEY",
    format: (v) => maskKey(v),
  },
  {
    id: "keys.openai",
    label: "OpenAI API Key",
    description: "API key for OpenAI",
    type: "string",
    source: "env",
    envKey: "OPENAI_API_KEY",
    format: (v) => maskKey(v),
  },
  {
    id: "keys.openrouter",
    label: "OpenRouter API Key",
    description: "API key for OpenRouter",
    type: "string",
    source: "env",
    envKey: "OPENROUTER_API_KEY",
    format: (v) => maskKey(v),
  },
  {
    id: "keys.gemini",
    label: "Gemini API Key",
    description: "API key for Google Gemini",
    type: "string",
    source: "env",
    envKey: "GEMINI_API_KEY",
    format: (v) => maskKey(v),
  },

  // ── Memory ────────────────────────────────────────────────────────────────
  {
    id: "autoMemoryEnabled",
    label: "Auto Memory",
    description: "Extract memories automatically after each turn",
    type: "boolean",
    source: "jsonc",
    jsoncPath: ["autoMemoryEnabled"],
  },
  {
    id: "autoDreamEnabled",
    label: "Auto Dream",
    description: "Background memory consolidation between sessions",
    type: "boolean",
    source: "jsonc",
    jsoncPath: ["autoDreamEnabled"],
  },
  {
    id: "dreamMinHours",
    label: "Dream Min Hours",
    description: "Minimum hours between dream consolidation runs",
    type: "number",
    source: "jsonc",
    jsoncPath: ["dreamMinHours"],
  },
  {
    id: "dreamMinSessions",
    label: "Dream Min Sessions",
    description: "Minimum sessions before dream triggers",
    type: "number",
    source: "jsonc",
    jsoncPath: ["dreamMinSessions"],
  },

  // ── General ───────────────────────────────────────────────────────────────
  {
    id: "compaction.threshold",
    label: "Compaction Threshold",
    description: "Token count threshold for auto-compaction",
    type: "number",
    source: "jsonc",
    jsoncPath: ["compaction", "threshold"],
  },
]

export function getSetting(id: string): SettingDef | undefined {
  return SETTINGS.find((s) => s.id === id)
}

export function getSettingIds(): string[] {
  return SETTINGS.map((s) => s.id)
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function maskKey(value: unknown): string {
  if (typeof value !== "string" || !value) return "(not set)"
  if (value.length <= 12) return "***"
  return `${value.slice(0, 8)}...${value.slice(-4)}`
}
