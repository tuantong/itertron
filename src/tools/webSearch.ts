import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"
import { ensureSearxng, searchSearxng, searxngURL } from "./searxng.js"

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

  async execute(args: Input, ctx?: ToolContext): Promise<ToolResult> {
    const startMs = Date.now()
    const baseURL = searxngURL()
    try {
      await ensureSearxng(baseURL)
      const results = (await searchSearxng(baseURL, args.query, ctx?.abortController?.signal))
        .filter((r) => matchesDomains(r.url, args.allowed_domains, args.blocked_domains))
        .slice(0, 10)
      return {
        data: {
          query: args.query,
          results,
          durationSeconds: (Date.now() - startMs) / 1000,
        },
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { data: { query: args.query, error: message } }
    }
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("WebSearch", args.query, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "inline" { return "inline" },
}

export function matchesDomains(url: string, allowed?: string[], blocked?: string[]): boolean {
  let host: string
  try {
    host = new URL(url).hostname.toLowerCase()
  } catch {
    return false
  }
  const matches = (domain: string) => {
    const d = domain.toLowerCase().replace(/^\./, "")
    return host === d || host.endsWith(`.${d}`)
  }
  if (allowed?.length && !allowed.some(matches)) return false
  if (blocked?.some(matches)) return false
  return true
}
