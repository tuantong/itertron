import { z } from "zod/v4"
import { toJSONSchema } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  query: z.string().describe(
    'Query to find deferred tools. Use "select:Name1,Name2" for direct selection, or keywords to search.',
  ),
  max_results: z.number().optional().default(5).describe("Maximum number of results to return"),
})

type Input = z.infer<typeof inputSchema>

interface ToolSearchOutput {
  tools: Array<{ name: string; description: string; input_schema: Record<string, unknown> }>
}

export const ToolSearchTool: Tool<Input, ToolSearchOutput> = {
  name: "ToolSearch",
  description:
    "Fetches full schema definitions for deferred tools so they can be called. " +
    'Supports "select:Name1,Name2" for direct selection or keyword search.',
  inputSchema,
  maxResultSizeChars: 200_000,

  execute(args: Input, ctx: ToolContext): Promise<ToolResult<ToolSearchOutput>> {
    const { query, max_results } = args
    const deferredNames = ctx.tools.deferredNames()

    let matchedNames: string[]

    if (query.startsWith("select:")) {
      // Direct selection: "select:Read,Edit,Grep"
      const requested = query
        .slice("select:".length)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
      matchedNames = requested.filter((n) => deferredNames.includes(n))
    } else {
      // Keyword search: score each deferred tool by term matches
      const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
      const scored: Array<{ name: string; score: number }> = []

      for (const name of deferredNames) {
        const tool = ctx.tools.get(name)
        if (!tool) continue

        const haystack = [
          (tool.name ?? "").toLowerCase(),
          (typeof tool.description === "string" ? tool.description : "").toLowerCase(),
          (tool.searchHint ?? "").toLowerCase(),
        ].join(" ")

        let score = 0
        for (const term of terms) {
          if (haystack.includes(term)) score++
        }
        if (score > 0) scored.push({ name, score })
      }

      scored.sort((a, b) => b.score - a.score)
      matchedNames = scored.slice(0, max_results).map((s) => s.name)
    }

    // Activate matched tools and return their schemas
    const tools: ToolSearchOutput["tools"] = []
    for (const name of matchedNames) {
      // Activate from deferred → eager through the registry (via ctx.tools)
      // The registry.activate is called indirectly — we access the tool to build the schema
      const tool = ctx.tools.get(name)
      if (!tool) continue

      tools.push({
        name: tool.name,
        description: tool.description,
        input_schema: toJSONSchema(tool.inputSchema) as Record<string, unknown>,
      })
    }

    return Promise.resolve({ data: { tools } })
  },

  checkPermissions(_args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("ToolSearch", undefined, ctx)
  },

  isConcurrencySafe(): boolean {
    return true
  },

  isReadOnly(): boolean {
    return true
  },

  executionTarget(): "inline" {
    return "inline"
  },
}
