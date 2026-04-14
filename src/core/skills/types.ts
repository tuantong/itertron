// src/core/skills/types.ts
import type { HooksConfig } from "../state/AppState.js"

// ── Skill Source ─────────────────────────────────────────────────────────────

export type SkillSource = "bundled" | "user" | "project" | "plugin" | "mcp" | "db"

// ── Skill Definition (CC-aligned) ────────────────────────────────────────────

export interface SkillDefinition {
  name: string
  description: string
  aliases: string[]
  whenToUse: string
  argumentHint?: string
  allowedTools?: string[]
  deniedTools?: string[]
  model?: string
  disableModelInvocation: boolean
  userInvocable: boolean
  enabled: boolean
  hooks?: HooksConfig
  context?: Record<string, unknown>
  source: SkillSource
  content: string
}

// ── Skill Context (passed to getPrompt) ──────────────────────────────────────

export interface SkillContext {
  cwd: string
  args: string
  sessionId: string
}

// ── Factory ──────────────────────────────────────────────────────────────────

export type CreateSkillDefinitionInput = Pick<SkillDefinition, "name" | "description" | "content" | "source"> &
  Partial<Omit<SkillDefinition, "name" | "description" | "content" | "source">>

export function createSkillDefinition(input: CreateSkillDefinitionInput): SkillDefinition {
  return {
    aliases: [],
    whenToUse: "",
    disableModelInvocation: false,
    userInvocable: false,
    enabled: true,
    ...input,
  }
}
