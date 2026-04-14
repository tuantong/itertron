import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  server_name: z.string().describe("The MCP server name"),
  uri: z.string().describe("The resource URI to read"),
})

type Input = z.infer<typeof inputSchema>

export const ReadMcpResourceTool: Tool<Input> = {
  name: "ReadMcpResource",
  description: "Read a specific MCP resource by URI from a connected server.",
  inputSchema,
  shouldDefer: true,
  searchHint: "mcp resource read fetch uri",
  maxResultSizeChars: 200_000,

  execute(args: Input, _ctx: ToolContext): Promise<ToolResult> {
    return Promise.resolve({
      data: {
        server_name: args.server_name,
        uri: args.uri,
        content: "MCP resource reading requires active MCP server connection.",
        error: "not_connected",
      },
    })
  },

  checkPermissions(args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("ReadMcpResource", args.uri, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "mcp" { return "mcp" },
}
