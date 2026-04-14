import type { Provider } from "./types.js"

function matchesModel(patterns: string[], modelId: string): boolean {
  for (const pattern of patterns) {
    if (pattern === modelId) return true
    if (pattern === "*") return true
    // Wildcard support: e.g. "claude-*" matches "claude-opus-4-6", "*/*" matches "deepseek/deepseek-r1:free"
    if (pattern.includes("*")) {
      const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&")
      const regex = new RegExp("^" + escaped.replace(/\*/g, ".*") + "$")
      if (regex.test(modelId)) return true
    }
  }
  return false
}

export class ProviderRegistry {
  private providers: Provider[] = []

  register(provider: Provider): void {
    this.providers.push(provider)
  }

  resolve(modelId: string): Provider | undefined {
    return this.providers.find((p) => matchesModel(p.models, modelId))
  }

  all(): Provider[] {
    return [...this.providers]
  }
}
