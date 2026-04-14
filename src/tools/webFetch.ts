import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  url: z.string().describe("The URL to fetch"),
  prompt: z.string().describe("A prompt to guide content extraction"),
})

type Input = z.infer<typeof inputSchema>

export const WebFetchTool: Tool<Input> = {
  name: "WebFetch",
  description: "Fetches content from a URL and extracts relevant information.",
  inputSchema,
  maxResultSizeChars: 200_000,

  async execute(args: Input): Promise<ToolResult> {
    // Validate URL
    let parsedUrl: URL
    try {
      parsedUrl = new URL(args.url)
    } catch {
      return { data: { error: `Invalid URL: ${args.url}`, url: args.url } }
    }

    const startMs = Date.now()
    try {
      const response = await fetch(parsedUrl.toString())
      const raw = await response.text()
      const stripped = raw.replace(/<[^>]*>/g, "")
      const truncated = stripped.slice(0, 50_000)
      const durationMs = Date.now() - startMs
      return {
        data: {
          url: args.url,
          code: response.status,
          codeText: response.statusText,
          result: truncated,
          bytes: truncated.length,
          durationMs,
        },
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return { data: { error: message, url: args.url } }
    }
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("WebFetch", args.url, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "inline" { return "inline" },
}
