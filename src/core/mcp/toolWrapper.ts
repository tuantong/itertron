// src/core/mcp/toolWrapper.ts
import { z } from "zod/v4"
import type { Tool, ToolResult, ToolUseContext } from "../tools/types.js"
import type { MCPClient } from "./client.js"
import type { MCPToolSpec, MCPToolResult, MCPToolResultContent } from "./types.js"
import { buildMcpToolName } from "./stringUtils.js"

const MAX_DESCRIPTION_LENGTH = 2048

function extractText(content: MCPToolResultContent[]): string {
  return content
    .map((block) => {
      if (block.type === "text") {
        return block.text ?? ""
      }
      if (block.type === "image") {
        const chars = block.data?.length ?? 0
        return `[image: ${block.mimeType ?? "unknown"}, ${chars} chars base64]`
      }
      if (block.type === "resource") {
        const r = block as any
        if (r.text != null) {
          return r.text as string
        }
        const uri = r.uri ?? r.resource?.uri
        return `[resource: ${uri ?? "unknown"}]`
      }
      return ""
    })
    .join("\n")
}

export function createMcpToolFromSpec(
  serverName: string,
  spec: MCPToolSpec,
  client: { callTool(name: string, args: unknown): Promise<MCPToolResult> }
): Tool {
  const toolName = buildMcpToolName(serverName, spec.name)
  const description = spec.description.length > MAX_DESCRIPTION_LENGTH
    ? spec.description.slice(0, MAX_DESCRIPTION_LENGTH)
    : spec.description

  return {
    // Identity
    name: toolName,

    // Schema
    inputSchema: z.record(z.string(), z.any()),

    // Configuration
    maxResultSizeChars: 200_000,
    shouldDefer: true,

    // Lifecycle
    async call(input: unknown, _context: ToolUseContext): Promise<ToolResult<string>> {
      const result = await client.callTool(spec.name, input)
      return { data: extractText(result.content) }
    },

    description: () => description,
    prompt: () => "",
    checkPermissions: () => ({ behavior: "allow" as const }),

    // Security Classification
    isConcurrencySafe: () => false,
    isReadOnly: () => false,
    isDestructive: () => false,
    isOpenWorld: () => true,
    toAutoClassifierInput: (input: unknown) => JSON.stringify(input),
    executionTarget: () => "mcp" as const,

    // Rendering
    renderToolUseMessage: (input: unknown) => ({
      text: `[${toolName}] ${JSON.stringify(input).slice(0, 200)}`,
    }),
    renderToolResultMessage: (output: unknown) => ({
      text: `[${toolName}] ${String(output).slice(0, 200)}`,
    }),
    renderToolUseProgressMessage: (_input: unknown, _progress: unknown) => ({
      text: `[${toolName}] in progress...`,
    }),
    renderToolUseRejectedMessage: (_input: unknown) => ({
      text: `[${toolName}] rejected`,
    }),
    renderToolUseErrorMessage: (_input: unknown, error: Error) => ({
      text: `[${toolName}] error: ${error.message}`,
    }),

    // Activity
    getActivityDescription: () => toolName,
    getToolUseSummary: () => "completed",
  }
}
