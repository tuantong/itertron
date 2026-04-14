// src/core/skills/registry.ts
import type { SkillDefinition } from "./types.js"

export class SkillRegistry {
  private skills = new Map<string, SkillDefinition>()
  private aliases = new Map<string, string>() // alias -> skill name

  register(skill: SkillDefinition): void {
    // Remove old aliases if overwriting
    const existing = this.skills.get(skill.name)
    if (existing) {
      for (const alias of existing.aliases) {
        this.aliases.delete(alias)
      }
    }

    this.skills.set(skill.name, skill)

    for (const alias of skill.aliases) {
      this.aliases.set(alias, skill.name)
    }
  }

  registerAll(skills: SkillDefinition[]): void {
    for (const s of skills) this.register(s)
  }

  get(name: string): SkillDefinition | undefined {
    return this.skills.get(name)
  }

  getByAlias(alias: string): SkillDefinition | undefined {
    const name = this.aliases.get(alias)
    return name ? this.skills.get(name) : undefined
  }

  /** Look up by name first, then alias. */
  resolve(nameOrAlias: string): SkillDefinition | undefined {
    return this.get(nameOrAlias) ?? this.getByAlias(nameOrAlias)
  }

  list(): SkillDefinition[] {
    return [...this.skills.values()]
  }

  listUserInvocable(): SkillDefinition[] {
    return this.list().filter(s => s.userInvocable && s.enabled)
  }

  listModelInvocable(): SkillDefinition[] {
    return this.list().filter(s => !s.disableModelInvocation && s.enabled)
  }

  clear(): void {
    this.skills.clear()
    this.aliases.clear()
  }
}
