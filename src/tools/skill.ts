import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  skill: z.string().describe("The skill name to invoke"),
  args: z.string().optional().describe("Optional arguments for the skill"),
})

type Input = z.infer<typeof inputSchema>

export const SkillTool: Tool<Input> = {
  name: "Skill",
  description: "Execute a skill within the main conversation.",
  inputSchema,
  maxResultSizeChars: 200_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult> {
    // Try core registry first (file-loaded, bundled, plugin skills)
    if (ctx.skillRegistry) {
      const coreSkill = ctx.skillRegistry.resolve(args.skill)
      if (coreSkill && coreSkill.enabled && coreSkill.userInvocable) {
        return { data: { skill: coreSkill.name, content: coreSkill.content, args: args.args } }
      }
    }

    // Fallback to DB skills
    const allSkills = await ctx.db.listSkills()
    const skill = allSkills.find(s => s.name === args.skill && s.userInvocable)
    if (!skill) {
      return { data: { error: `Skill '${args.skill}' not found or not user-invocable.` } }
    }
    return { data: { skill: skill.name, content: skill.content, args: args.args } }
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("Skill", args.skill, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return false },
  executionTarget(): "inline" { return "inline" },
}
