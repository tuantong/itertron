// src/core/commands/skillBridge.ts
import type { SkillDefinition } from "../skills/types.js"
import type { Command } from "./types.js"
import { createCommand } from "./types.js"

/**
 * Map user-invocable skills to prompt commands.
 * Each skill becomes a "prompt" command whose getPrompt returns the skill content.
 */
export function skillsToCommands(skills: SkillDefinition[]): Command[] {
  return skills
    .filter(s => s.userInvocable && s.enabled)
    .map(s =>
      createCommand({
        name: s.name,
        description: s.description,
        type: "prompt",
        source: "skill",
        aliases: [...s.aliases],
        argumentHint: s.argumentHint,
        getPrompt: (_args: string) => s.content,
      }),
    )
}
