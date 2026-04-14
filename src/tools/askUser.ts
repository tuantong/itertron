import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  question: z.string().describe("The question to ask the user"),
})

type Input = z.infer<typeof inputSchema>

export const AskUserQuestionTool: Tool<Input> = {
  name: "AskUserQuestion",
  description: "Ask the user a question and wait for their response.",
  inputSchema,
  maxResultSizeChars: 50_000,

  execute(args: Input, _ctx: ToolContext): Promise<ToolResult> {
    return Promise.resolve({
      data: {
        question: args.question,
        answer: "[Waiting for user response — interactive mode required]",
      },
    })
  },

  checkPermissions(_args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("AskUserQuestion", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "inline" { return "inline" },
}
