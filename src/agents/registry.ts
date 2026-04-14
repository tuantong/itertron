import type { AgentDefinition } from "./types.js"
import { BUILTIN_AGENTS } from "./builtins.js"
import { loadAgentsFromDir } from "./loader.js"

export class AgentRegistry {
  private agents = new Map<string, AgentDefinition>()

  register(def: AgentDefinition): void {
    this.agents.set(def.name, def)
  }

  get(name: string): AgentDefinition | undefined {
    return this.agents.get(name)
  }

  list(): AgentDefinition[] {
    return Array.from(this.agents.values())
  }

  resolve(name: string | undefined): AgentDefinition {
    if (name) {
      const found = this.agents.get(name)
      if (found) return found
    }
    return this.agents.get("general-purpose") ?? BUILTIN_AGENTS[0]
  }

  registerBuiltins(): void {
    for (const def of BUILTIN_AGENTS) {
      this.register(def)
    }
  }

  async loadFromDisk(dirs: string[]): Promise<void> {
    for (const dir of dirs) {
      const agents = await loadAgentsFromDir(dir)
      for (const agent of agents) {
        this.register(agent)
      }
    }
  }
}
