import { z } from "zod/v4"
import { checkPermission } from "../permissions/engine.js"
import type { PermissionContext } from "../permissions/engine.js"
import type { PermissionResult } from "../permissions/types.js"
import type { Tool, ToolContext, ToolResult } from "./types.js"

const inputSchema = z.object({
  server_name: z.string().optional().describe("Filter by MCP server name"),
})

type Input = z.infer<typeof inputSchema>

export const ListMcpResourcesTool: Tool<Input> = {
  name: "ListMcpResources",
  description: "List available MCP resources from connected servers.",
  inputSchema,
  shouldDefer: true,
  searchHint: "mcp resources list server",
  maxResultSizeChars: 100_000,

  async execute(args: Input, ctx: ToolContext): Promise<ToolResult> {
    let servers = await ctx.db.listMcpServers()
    if (args.server_name) {
      servers = servers.filter(s => s.name === args.server_name)
    }
    return {
      data: {
        servers: servers.map(s => ({ id: s.id, name: s.name, scope: s.scope, status: s.status })),
        message: `Found ${servers.length} MCP server(s).`,
      },
    }
  },

  checkPermissions(_args: Input, ctx: PermissionContext): PermissionResult {
    return checkPermission("ListMcpResources", undefined, ctx)
  },

  isConcurrencySafe(): boolean { return true },
  isReadOnly(): boolean { return true },
  executionTarget(): "mcp" { return "mcp" },
}
