// src/core/commands/registry.ts
import type { Command, CommandSource } from "./types.js"

export class CommandRegistry {
  private commands = new Map<string, Command>()
  private aliases = new Map<string, string>() // alias -> command name

  register(cmd: Command): void {
    // Remove old aliases if overwriting
    const existing = this.commands.get(cmd.name)
    if (existing) {
      for (const alias of existing.aliases) {
        this.aliases.delete(alias)
      }
    }

    this.commands.set(cmd.name, cmd)

    for (const alias of cmd.aliases) {
      this.aliases.set(alias, cmd.name)
    }
  }

  registerAll(cmds: Command[]): void {
    for (const c of cmds) this.register(c)
  }

  get(name: string): Command | undefined {
    return this.commands.get(name)
  }

  getByAlias(alias: string): Command | undefined {
    const name = this.aliases.get(alias)
    return name ? this.commands.get(name) : undefined
  }

  /** Look up by name first, then alias. */
  resolve(nameOrAlias: string): Command | undefined {
    return this.get(nameOrAlias) ?? this.getByAlias(nameOrAlias)
  }

  list(): Command[] {
    return [...this.commands.values()]
  }

  listVisible(): Command[] {
    return this.list().filter(c => {
      if (c.isHidden) return false
      if (c.isEnabled && !c.isEnabled()) return false
      return true
    })
  }

  listBySource(source: CommandSource): Command[] {
    return this.list().filter(c => c.source === source)
  }

  clear(): void {
    this.commands.clear()
    this.aliases.clear()
  }
}
