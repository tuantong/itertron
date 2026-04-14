import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  query: z.string().describe("The search query"),
  allowed_domains: z.array(z.string()).optional().describe("Restrict results to these domains"),
  blocked_domains: z.array(z.string()).optional().describe("Exclude results from these domains"),
})

type Input = z.infer<typeof inputSchema>

export const WebSearchTool: Tool<Input> = {
  name: "WebSearch",
  description: "Performs a web search and returns results.",
  inputSchema,
  maxResultSizeChars: 200_000,

  execute(args: Input): Promise<ToolResult> {
    return Promise.resolve({
      data: {
        query: args.query,
        results: [
          {
            title: "Web search not yet connected",
            url: "https://itertron.com",
          },
        ],
        durationSeconds: 0,
        message:
          "Web search requires server-side tool integration. Use WebFetch with a search engine URL as a workaround.",
      },
    })
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("WebSearch", args.query, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "inline" { return "inline" },
}
